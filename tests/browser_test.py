"""Run isolated headless browser tests against the self-contained local HTML only."""
from __future__ import annotations

import csv
import io
import json
import os
from pathlib import Path
import tempfile
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
APP=(ROOT/"index.html").as_uri()
SCREENSHOT_DIR=Path(os.environ.get("SCREENSHOT_DIR",str(ROOT/"test-output")))
SCREENSHOT_DIR.mkdir(parents=True,exist_ok=True)

def assert_text(page, needle, selector="#status"):
    expect(page.locator(selector)).to_contain_text(needle)

def downloaded(page, selector, encoding="utf-8"):
    with page.expect_download(timeout=5000) as value:
        page.locator(selector).click()
    url=value.value
    assert url.failure() is None, url.failure()
    return url.suggested_filename,url.path().read_text(encoding=encoding)

def go(page,tab): page.locator("#tab-"+tab).click()

def check_overflow(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),page.evaluate("({w:innerWidth,scroll:document.documentElement.scrollWidth})")

def verify_storage_empty(page):
    assert page.evaluate("""() => {
      function n(obj){try{return window[obj].length}catch(_){return 0}}
      return n('localStorage')===0&&n('sessionStorage')===0
    }""")

def create_record(page,alias,facts,family=False,context="",reflection="",support=""):
    go(page,"observe")
    page.locator("#alias").fill(alias)
    page.locator("#category").select_option("自主游戏")
    page.locator("#context").fill(context)
    page.locator("#facts").fill(facts)
    page.locator("#reflection").fill(reflection)
    page.locator("#support").fill(support)
    page.locator("#family").set_checked(family)
    page.locator("#reviewed").check()
    page.locator("#save-record").click()
    assert_text(page,"已保存")

def main():
    with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
        chromium_binary=os.environ.get("CHROMIUM_PATH")
        browser=pw.chromium.launch(headless=True,**({"executable_path":chromium_binary} if chromium_binary else {}),args=["--disable-dev-shm-usage"])
        network=[];errors=[];dialogs=[];decisions=[]
        context=browser.new_context(viewport={"width":1280,"height":900},accept_downloads=True,offline=True)
        page=context.new_page()
        page.on("request",lambda req:network.append(req.url) if req.url.startswith(("http://","https://","ws://","wss://")) else None)
        page.on("pageerror",lambda err:errors.append(str(err)))
        def dialog(d):
            dialogs.append((d.type,d.message))
            choice=decisions.pop(0) if decisions else True
            d.accept() if choice else d.dismiss()
        page.on("dialog",dialog)
        page.goto(APP,wait_until="load")
        expect(page.locator("#total-count")).to_have_text("0")
        verify_storage_empty(page)
        check_overflow(page)
        page.locator("#load-demo").click()
        expect(page.locator("#total-count")).to_have_text("3")
        assert not page.locator("#demo-banner").is_hidden()
        page.screenshot(path=str(SCREENSHOT_DIR/"desktop-demo.png"),full_page=False)
        # Actual record reuse, review, download, and print handoff.
        go(page,"reuse")
        page.locator("#pick-record").select_option("demo-01")
        page.locator("#generate").click()
        observed=page.locator("#draft").input_value()
        assert "横梁滑落" in observed and "合成演示" in observed
        assert page.locator("#download-text").is_disabled()
        page.locator("#draft-reviewed").check()
        _,contents=downloaded(page,"#download-text")
        assert contents==observed
        page.locator("#draft").fill(observed+"\n（复核编辑）")
        assert page.locator("#download-text").is_disabled()  # review invalidated by edit
        page.locator("#draft-reviewed").check()
        page.screenshot(path=str(SCREENSHOT_DIR/"desktop-reuse.png"),full_page=False)
        page.emulate_media(media="print")
        page.evaluate("""() => {window.print = () => {window.printCapture={
          text:document.getElementById('print-text-content').textContent,
          display:getComputedStyle(document.getElementById('print-area')).display
        }}}""")
        page.locator("#print-text").click()
        capture=page.evaluate("window.printCapture")
        assert "复核编辑" in capture["text"] and capture["display"]=="block",capture
        assert page.locator("#print-text-content").text_content()==""
        assert page.locator("#print-area").is_hidden()
        page.emulate_media(media="screen")
        # Weekly mode excludes alias and all original free-text.
        page.locator('input[name="purpose"][value="weekly"]').check()
        page.locator("#generate").click()
        weekly=page.locator("#draft").input_value()
        assert "3 条" in weekly and "C-01" not in weekly and "横梁滑落" not in weekly,weekly
        # Family mode selects only approved records of one code.
        page.locator('input[name="purpose"][value="family"]').check()
        page.locator("#pick-child").select_option("C-01")
        page.locator("#generate").click()
        family=page.locator("#draft").input_value()
        assert "横梁滑落" in family and "纸条" not in family and "散落" not in family and "内部反思" not in family,family
        # Save a demo backup, switch to blank licensed use mode, create synthetic test records.
        go(page,"backup")
        _,backup=downloaded(page,"#export-backup")
        backup_file=Path(temp)/"demo.json";backup_file.write_text(backup,encoding="utf-8")
        assert json.loads(backup)["mode"]=="demo"
        page.locator("#clear-all").click()
        expect(page.locator("#total-count")).to_have_text("0")
        assert page.locator("#demo-banner").is_hidden()
        payload='<img src="https://example.invalid/pixel" onerror="globalThis.pwned=1">'
        create_record(page,"C-17",payload,True,"=1+1","内部试验反思","再观察")
        create_record(page,"C-18","虚构测试：把纸条放在桌上。",True)
        expect(page.locator("#total-count")).to_have_text("2")
        assert page.locator("#record-list img").count()==0
        assert page.evaluate("globalThis.pwned===undefined")
        assert payload in page.locator("#record-list").inner_text()
        # Edit, require fresh review, and verify edit doesn't append record.
        first=page.locator(".record-card").filter(has_text="C-17")
        first.get_by_role("button",name="编辑").click()
        assert not page.locator("#reviewed").is_checked()
        page.locator("#support").fill("下次提供不同长度的纸条")
        page.locator("#reviewed").check()
        page.locator("#save-record").click()
        expect(page.locator("#total-count")).to_have_text("2")
        # Rename exported heading; CSV protects spreadsheet formula and literal text.
        go(page,"backup")
        page.locator("#map-facts").fill("过程记录")
        page.locator("#mapping-form button[type=submit]").click()
        assert_text(page,"表头设置已更新")
        filename,csv_data=downloaded(page,"#export-csv")
        assert filename.endswith(".csv") and csv_data[0]=="\ufeff"
        parsed=list(csv.DictReader(io.StringIO(csv_data.lstrip("\ufeff"))))
        assert len(parsed)==2 and "过程记录" in parsed[0]
        target=next(r for r in parsed if r["幼儿代号"]=="C-17")
        assert target["活动情境"]=="'=1+1",target
        assert target["过程记录"]==payload
        _,data=downloaded(page,"#export-backup")
        real_backup=Path(temp)/"test-only.json";real_backup.write_text(data,encoding="utf-8")
        assert len(json.loads(data)["records"])==2 and json.loads(data)["mapping"]["facts"]=="过程记录"
        # Invalid import does not mutate records; cancel confirmation does not replace.
        bad=Path(temp)/"bad.json";bad.write_text('{"schema_version":999}',encoding="utf-8")
        page.locator("#import-file").set_input_files(str(bad))
        assert_text(page,"不支持的备份格式")
        expect(page.locator("#total-count")).to_have_text("2")
        decisions.append(False)
        page.locator("#import-file").set_input_files(str(backup_file))
        expect(page.locator("#total-count")).to_have_text("2")
        assert page.locator("#demo-banner").is_hidden()
        # Delete one, restore full valid backup, then restore demo separately.
        go(page,"observe")
        page.locator(".record-card").filter(has_text="C-17").get_by_role("button",name="删除").click()
        expect(page.locator("#total-count")).to_have_text("1")
        go(page,"backup")
        page.locator("#import-file").set_input_files(str(real_backup))
        expect(page.locator("#total-count")).to_have_text("2")
        go(page,"backup")
        assert page.locator("#map-facts").input_value()=="过程记录"
        page.locator("#import-file").set_input_files(str(backup_file))
        expect(page.locator("#total-count")).to_have_text("3")
        assert not page.locator("#demo-banner").is_hidden()
        verify_storage_empty(page)
        page.reload(wait_until="load")
        expect(page.locator("#total-count")).to_have_text("0")  # no session storage on reload
        verify_storage_empty(page)
        assert network==[],network
        assert errors==[],errors
        assert decisions==[],decisions
        context.close()
        # A separate mobile-sized, offline browser context.
        mobile=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,offline=True,device_scale_factor=1)
        page2=mobile.new_page();page2.on("request",lambda req:network.append(req.url) if req.url.startswith(("http://","https://","ws://","wss://")) else None)
        page2.on("pageerror",lambda err:errors.append(str(err)))
        page2.goto(APP,wait_until="load")
        page2.locator("#load-demo").click()
        check_overflow(page2)
        page2.screenshot(path=str(SCREENSHOT_DIR/"mobile-demo.png"),full_page=False)
        go(page2,"reuse")
        check_overflow(page2)
        page2.locator("#pick-record").select_option("demo-01")
        page2.locator("#generate").click()
        page2.locator("#draft").scroll_into_view_if_needed()
        check_overflow(page2)
        page2.screenshot(path=str(SCREENSHOT_DIR/"mobile-draft.png"),full_page=False)
        go(page2,"backup")
        check_overflow(page2)
        assert network==[],network
        assert errors==[],errors
        mobile.close();browser.close()
        print("PASS: actual self-contained HTML in offline headless Chromium; desktop 1280×900 and mobile 390×844.")
        print("PASS: create/edit/delete, actual TXT/CSV/JSON downloads, valid/invalid/cancel restore, no auto persistence, mapping, family isolation, XSS literal rendering, print handoff and cleanup.")
        print("PASS: 0 HTTP(S)/WS document requests, 0 uncaught page errors, no horizontal overflow.")

if __name__=="__main__": main()
