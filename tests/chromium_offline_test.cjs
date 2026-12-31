
"use strict";
const fs=require("node:fs");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {spawn}=require("node:child_process");
const assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const base=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"yiye-youji-qa-"));
const chrome=process.env.CHROME_PATH || (process.platform==="win32" ? path.join(process.env.ProgramFiles || "C:\\Program Files","Google","Chrome","Application","chrome.exe") : "chromium");
const profile=fs.mkdtempSync(path.join(base,"test-profile-"));
const downloads=fs.mkdtempSync(path.join(base,"synthetic-downloads-"));
const out=path.join(base,"screenshots");
fs.mkdirSync(out,{recursive:false});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn, label, ms=12000){
  const end=Date.now()+ms;
  while(Date.now()<end){let v;try{v=await fn()}catch(e){if(e?.fatal)throw e;}if(v)return v;await delay(80)}
  throw Error("timed out: "+label)
}
class CDP {
 constructor(url){this.ws=new WebSocket(url);this.id=0;this.pending=new Map();this.events=new Map();this.ready=new Promise((res,rej)=>{this.ws.addEventListener("open",res,{once:true});this.ws.addEventListener("error",rej,{once:true})});
 this.ws.addEventListener("message",e=>{const data=JSON.parse(e.data);
   if(data.id){const cb=this.pending.get(data.id);if(cb){this.pending.delete(data.id);clearTimeout(cb.t);data.error?cb.rej(Error(data.error.message)):cb.res(data.result)}}
   else if(data.method)for(const f of this.events.get(data.method)||[])f(data.params);
 });
 this.ws.addEventListener("close",()=>{for(const p of this.pending.values()){clearTimeout(p.t);p.rej(Error("CDP closed"))}this.pending.clear()})
 }
 on(method,fn){if(!this.events.has(method))this.events.set(method,[]);this.events.get(method).push(fn)}
 async send(method,params={}){await this.ready;const id=++this.id;return new Promise((res,rej)=>{const t=setTimeout(()=>{this.pending.delete(id);rej(Error("CDP timeout: "+method))},15000);this.pending.set(id,{res,rej,t});this.ws.send(JSON.stringify({id,method,params}))})}
 close(){try{this.ws.close()}catch{}}
}
const argv=["--headless=new","--disable-gpu","--no-first-run","--no-default-browser-check","--disable-background-networking","--disable-component-update","--disable-extensions","--disable-sync","--remote-debugging-address=127.0.0.1","--remote-debugging-port=0","--user-data-dir="+profile,"--window-size=1280,900","about:blank"];
const proc=spawn(chrome,argv,{windowsHide:true,stdio:["ignore","ignore","pipe"],shell:false});
let launchError=null, launchStderr="";
proc.on("error",e=>{launchError=e});
proc.stderr.on("data",chunk=>{launchStderr=(launchStderr+String(chunk)).slice(-8192)});
function checkLaunch(){
  if(launchError||proc.exitCode!==null||proc.signalCode!==null){
    const e=Error("Isolated Chromium launch failed: "+(launchError?.message||("exit="+proc.exitCode+" signal="+proc.signalCode))+"\n"+launchStderr);
    e.fatal=true;throw e;
  }
}
let c, browserSocket;
const network=[],exceptions=[],dialogs=[],decisions=[];
const q=JSON.stringify;
(async()=>{
 try{
  const port=await until(()=>{checkLaunch();const s=fs.readFileSync(path.join(profile,"DevToolsActivePort"),"utf8").split(/\r?\n/);return Number(s[0])||false},"new isolated devtools port",20000);
  const origin="http://127.0.0.1:"+port;
  const meta=await (await fetch(origin+"/json/version")).json();
  console.log("Isolated browser:",meta.Browser,"fresh profile:",path.basename(profile));
  browserSocket=new CDP(meta.webSocketDebuggerUrl);
  const page=await until(async()=>{const v=await (await fetch(origin+"/json/list")).json();return v.find(x=>x.type==="page")},"new blank page");
  c=new CDP(page.webSocketDebuggerUrl);
  c.on("Runtime.exceptionThrown",e=>exceptions.push(e.exceptionDetails.text));
  c.on("Network.requestWillBeSent",e=>{if(/^https?:|^wss?:/.test(e.request.url))network.push(e.request.url)});
  c.on("Page.javascriptDialogOpening",e=>{dialogs.push(e.type);const accept=decisions.length?decisions.shift():true;c.send("Page.handleJavaScriptDialog",{accept}).catch(()=>{})});
  await c.send("Page.enable");await c.send("Runtime.enable");await c.send("Network.enable");await c.send("DOM.enable");
  await c.send("Network.setBlockedURLs",{urls:["http://*","https://*","ws://*","wss://*"]});
  await c.send("Network.emulateNetworkConditions",{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
  await browserSocket.send("Browser.setDownloadBehavior",{behavior:"allow",downloadPath:downloads});
  const evaluate=async(expression)=>{const result=await c.send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);return result.result.value};
  const click=s=>evaluate("(function(){const el=document.querySelector("+q(s)+");if(!el||el.disabled)throw Error('disabled/missing '+ "+q(s)+");el.click();return true})()");
  const val=(s,v)=>evaluate("(function(){const el=document.querySelector("+q(s)+");el.value="+q(v)+";el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));return el.value})()");
  const check=(s,v=true)=>evaluate("(function(){const el=document.querySelector("+q(s)+");if(el.checked!=="+q(v)+")el.click();return el.checked})()");
  const get=(s,which="textContent")=>evaluate("document.querySelector("+q(s)+")."+which);
  const status=needle=>until(async()=>(await get("#status")).includes(needle),"status "+needle);
  const count=n=>until(async()=>(await get("#total-count"))===String(n),"record count "+n);
  const go=tab=>click("#tab-"+tab);
  const storage=async()=>assert.equal(await evaluate("(()=>{let n=0;for(const k of ['localStorage','sessionStorage'])try{n+=window[k].length}catch{}return n})()"),0);
  const noOverflow=async()=>assert.equal(await evaluate("document.documentElement.scrollWidth<=innerWidth+1"),true);
  const screenshot=async(name)=>{const r=await c.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});fs.writeFileSync(path.join(out,name),Buffer.from(r.data,"base64"))};
  const navigate=async()=>{await c.send("Page.navigate",{url:pathToFileURL(path.join(root,"index.html")).href});await until(()=>evaluate("document.readyState==='complete'&&!!window.NotebookCore"),"app bootstrap");};
  const download=async(selector)=>{
    const before=new Set(fs.readdirSync(downloads));
    await click(selector);
    const file=await until(()=>fs.readdirSync(downloads).find(x=>!before.has(x)&&!x.endsWith(".crdownload")),"actual local download",15000);
    return {path:path.join(downloads,file),name:file,text:fs.readFileSync(path.join(downloads,file),"utf8")};
  };
  const importBackup=async(file)=>{
    const {root:doc}=await c.send("DOM.getDocument");
    const {nodeId}=await c.send("DOM.querySelector",{nodeId:doc.nodeId,selector:"#import-file"});
    await c.send("DOM.setFileInputFiles",{nodeId,files:[file]});
  };
  const createRecord=async(alias,facts,{family=false,context="",reflection="",support=""}={})=>{
    await go("observe");
    await val("#alias",alias);await val("#category","自主游戏");await val("#context",context);
    await val("#facts",facts);await val("#reflection",reflection);await val("#support",support);
    await check("#family",family);await check("#reviewed",true);await click("#save-record");await status("已保存");
  };
  await c.send("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await navigate();await count(0);await storage();await noOverflow();
  const unloadWarns=()=>evaluate("(()=>{const e=new Event('beforeunload',{cancelable:true});window.dispatchEvent(e);return e.defaultPrevented})()");
  assert.equal(await unloadWarns(),false);
  // v0.3.1: do not silently discard partial form or uncommitted mapping input.
  for(const [field,value] of [["context","SYNTHETIC-PARTIAL-CONTEXT"],["reflection","SYNTHETIC-PARTIAL-REFLECTION"],["alias","C-19"]]){
    await val("#"+field,value);assert.equal(await unloadWarns(),true);await val("#"+field,"");
  }
  assert.equal(await unloadWarns(),false);
  await go("backup");await val("#map-facts","SYNTHETIC-UNSAVED-MAP");assert.equal(await unloadWarns(),true);
  await val("#map-facts","客观观察");assert.equal(await unloadWarns(),false);await go("observe");
  await val("#context","SYNTHETIC-PARTIAL-CONTEXT");
  decisions.push(false);await click("#load-demo");await until(()=>decisions.length===0,"declined demo overwrite");await count(0);
  assert.equal(await get("#context","value"),"SYNTHETIC-PARTIAL-CONTEXT");
  decisions.push(true);await click("#load-demo");await count(3);assert.equal(await get("#demo-banner","hidden"),false);assert.equal(await get("#context","value"),"");
  await val("#facts","SYNTHETIC-UNSAVED-FACT");decisions.push(false);
  await evaluate("document.querySelector('.record-card .small-actions button').focus();document.querySelector('.record-card .small-actions button').click()");
  await until(()=>decisions.length===0,"declined opening existing");assert.equal(await get("#facts","value"),"SYNTHETIC-UNSAVED-FACT");
  decisions.push(true);await evaluate("document.querySelector('.record-card .small-actions button').click()");
  await until(()=>decisions.length===0,"accepted opening existing");assert(!(await get("#facts","value")).includes("SYNTHETIC-UNSAVED-FACT"));
  assert.equal(await evaluate("document.activeElement.id"),"date");
  await val("#context","SYNTHETIC-EDIT-NOT-SAVED");decisions.push(false);await click("#cancel-edit");
  await until(()=>decisions.length===0,"declined cancellation");assert.equal(await get("#context","value"),"SYNTHETIC-EDIT-NOT-SAVED");
  decisions.push(true);await click("#cancel-edit");await until(()=>decisions.length===0,"accepted cancellation");assert.equal(await get("#context","value"),"");
  // Ensure cross-panel navigation restores visible keyboard focus, and card actions have unique names.
  assert.equal(await evaluate("new Set([...document.querySelectorAll('.record-card .small-actions button')].map(e=>e.getAttribute('aria-label'))).size"),9);
  await evaluate("document.getElementById('to-reuse').focus();document.getElementById('to-reuse').click()");
  assert.equal(await evaluate("document.activeElement.id"),"tab-reuse");
  await go("observe");await evaluate("document.querySelector('.record-card .small-actions button:nth-child(2)').focus();document.querySelector('.record-card .small-actions button:nth-child(2)').click()");
  assert.equal(await evaluate("document.activeElement.id"),"tab-reuse");
  assert.equal(await get("input[name=purpose][value=observation]","checked"),true);
  await go("observe");
  await evaluate("document.getElementById('tab-observe').focus()");
  await c.send("Input.dispatchKeyEvent",{type:"keyDown",key:"ArrowRight",code:"ArrowRight",windowsVirtualKeyCode:39});await c.send("Input.dispatchKeyEvent",{type:"keyUp",key:"ArrowRight",code:"ArrowRight",windowsVirtualKeyCode:39});
  assert.equal(await evaluate("document.activeElement.id"),"tab-reuse");assert.equal(await evaluate("document.querySelector('[role=tab][aria-selected=true]').id"),"tab-reuse");
  await go("observe");await screenshot("desktop-demo.png");
  const week=await evaluate("NotebookCore.currentWeek()");
  // Derived retrieval: filter only visible list, no persisted state mutation.
  await evaluate("document.querySelector('.record-filters').open=true");
  await val("#filter-from",week.from);await val("#filter-to",week.from);
  await val("#filter-category","自主游戏");assert.equal(await get("#list-count"),"1 / 3 条");
  assert.equal(await evaluate("document.querySelectorAll('.record-card').length"),1);
  await val("#filter-from",week.to);assert.equal(await get("#list-count"),"筛选无效");
  await click("#clear-filters");assert.equal(await get("#list-count"),"3 / 3 条");await count(3);
  await go("reuse");await val("#pick-record","demo-01");await click("#generate");
  const observation=await get("#draft","value");assert(observation.includes("横梁滑落")&&observation.includes("合成演示")&&observation.includes("demo-01"));
  assert.equal(await get("#download-text","disabled"),true);
  await check("#draft-reviewed");const text=await download("#download-text");assert.equal(text.text,observation);
  // Distinct same-day internal observations produce separate named files and traceable IDs.
  await val("#pick-record","demo-02");await click("#generate");
  const secondObservation=await get("#draft","value");
  assert(secondObservation.includes("demo-02")&&!secondObservation.includes("demo-01")&&secondObservation.includes("纸条"));
  await check("#draft-reviewed");const secondFile=await download("#download-text");
  assert.equal(secondFile.text,secondObservation);assert.notEqual(secondFile.name,text.name);assert.equal(fs.readFileSync(text.path,"utf8"),observation);
  await val("#pick-record","demo-01");await click("#generate");assert.equal(await get("#draft","value"),observation);
  await val("#draft",observation+"\n（复核编辑）");assert.equal(await get("#download-text","disabled"),true);
  await check("#draft-reviewed");await screenshot("desktop-reuse.png");
  // Do not open a system printer or change clipboard. Intercept actual call and inspect print CSS.
  await c.send("Emulation.setEmulatedMedia",{media:"print"});
  await evaluate("window.print=()=>{window.printCapture={text:document.querySelector('#print-text-content').textContent,display:getComputedStyle(document.querySelector('#print-area')).display}}");
  await click("#print-text");const print=await evaluate("window.printCapture");
  assert(print.text.includes("复核编辑"));assert.equal(print.display,"block");assert.equal(await get("#print-text-content"),"");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#print-area')).display"),"none");
  await c.send("Emulation.setEmulatedMedia",{media:"screen"});
  await click('input[name=purpose][value=weekly]');await click("#generate");
  const weekly=await get("#draft","value");assert(weekly.includes("3 条")&&!weekly.includes("C-01")&&!weekly.includes("横梁滑落")&&!weekly.includes("demo-01")&&!weekly.includes("demo-02")&&!weekly.includes("demo-03"));
  // New v0.2 report: selection is explicit, review gate and text scope are enforced.
  await click('input[name=purpose][value=packet]');
  await click("#generate");await status("请选择 1–20 条");assert.equal(await get("#download-text","disabled"),true);
  await check('#packet-list input[value=demo-01]');await check('#packet-list input[value=demo-03]');
  await click("#generate");const packet=await get("#draft","value");
  assert(packet.includes("内部教研 · 勿作为家园沟通稿")&&packet.includes("横梁滑落")&&packet.includes("内部反思")&&!packet.includes("纸条")&&!packet.includes("C-02"));
  assert.equal(await get("#download-text","disabled"),true);await check("#draft-reviewed");
  const batch=await download("#download-text");assert.equal(batch.text,packet);assert(batch.name.includes("内部教研回顾"));
  await evaluate("document.querySelector('#packet-list').scrollIntoView({block:'center'})");await screenshot("desktop-packet.png");
  // Keep the first test-owned file: repeated exports must never reuse its desired basename.
  await val("#packet-category","艺术探索");assert.equal(await get("#draft","value"),"");assert.equal(await get("#download-text","disabled"),true);
  assert.equal(await evaluate("document.querySelectorAll('#packet-list input:checked').length"),0);
  await check('#packet-list input[value=demo-02]');await click("#generate");
  assert((await get("#draft","value")).includes("纸条"));assert(!(await get("#draft","value")).includes("横梁滑落"));
  await check("#draft-reviewed");await val("#draft","仅供老师自行编辑的合成文字");assert.equal(await get("#download-text","disabled"),true);
  await check("#draft-reviewed");const tagged=await download("#download-text");assert(tagged.text.startsWith("【合成演示")&&tagged.text.includes("内部教研 · 勿作为家园沟通稿"));
  assert.notEqual(tagged.name,batch.name);assert.equal(fs.readFileSync(batch.path,"utf8"),batch.text);
  await click('input[name=purpose][value=family]');assert.equal(await get("#draft","value"),"");await val("#pick-child","C-01");await click("#generate");
  const family=await get("#draft","value");assert(family.includes("横梁滑落")&&!family.includes("纸条")&&!family.includes("散落")&&!family.includes("内部反思")&&!family.includes("demo-01")&&!family.includes("demo-02")&&!family.includes("demo-03"));
  await go("backup");const dBackup=await download("#export-backup");assert.equal(JSON.parse(dBackup.text).mode,"demo");
  // 0.3: actual downloaded authenticated backup and local verification, no system clipboard or network.
  const syntheticPass="synthetic-test only river cloud fox";
  assert.equal(await evaluate("NotebookEncryptedBackup.available()"),true);
  await click("#show-encrypt");
  await val("#encrypt-pass",syntheticPass);await val("#encrypt-confirm",syntheticPass+" mismatch");await click("#export-encrypted");
  await status("两次口令不一致");assert.equal(await get("#encrypt-pass","value"),"");
  // Deterministically pause the test-owned WebCrypto call while the source changes.
  await evaluate("window._qaDeriveKey=crypto.subtle.deriveKey.bind(crypto.subtle);crypto.subtle.deriveKey=async(...args)=>{await new Promise(r=>setTimeout(r,750));return window._qaDeriveKey(...args)}");
  const beforeRaceFiles=fs.readdirSync(downloads).length;
  await val("#encrypt-pass",syntheticPass);await val("#encrypt-confirm",syntheticPass);await click("#export-encrypted");
  await val("#map-facts","合成竞态测试");await click('#mapping-form button[type=submit]');
  await status("加密期间记录或设置已改变");assert.equal(fs.readdirSync(downloads).length,beforeRaceFiles);
  await click("#reset-mapping");
  await evaluate("crypto.subtle.deriveKey=window._qaDeriveKey;delete window._qaDeriveKey");
  await val("#encrypt-pass",syntheticPass);await val("#encrypt-confirm",syntheticPass);
  const encryptedFile=await download("#export-encrypted");await status("已发起加密文件下载");
  assert(encryptedFile.name.endsWith(".yyjenc")&&!encryptedFile.name.includes("合成演示"));
  const envelope=JSON.parse(encryptedFile.text);assert.equal(envelope.format,"yiye-youji-encrypted-backup");
  assert(!encryptedFile.text.includes("横梁滑落")&&!encryptedFile.text.includes(syntheticPass)&&!encryptedFile.text.includes("C-01"));
  assert.equal(await get("#encrypt-pass","value"),"");assert.equal(await get("#encrypt-confirm","value"),"");
  await importBackup(encryptedFile.path);await status("已读取加密文件");await count(3);
  await val("#decrypt-pass",syntheticPass+" wrong");await click("#verify-encrypted");await status("口令错误");await count(3);
  assert.equal(await get("#decrypt-pass","value"),"");
  await val("#decrypt-pass",syntheticPass);await click("#verify-encrypted");await status("加密备份验证通过");await count(3);
  await screenshot("desktop-encrypted-verify.png");
  // Cancel an in-flight decrypt; after it settles there must be no restore or stale success notification.
  await evaluate("window._qaDeriveKey=crypto.subtle.deriveKey.bind(crypto.subtle);crypto.subtle.deriveKey=async(...args)=>{await new Promise(r=>setTimeout(r,750));return window._qaDeriveKey(...args)}");
  await val("#decrypt-pass",syntheticPass);await click("#restore-encrypted");await click("#cancel-decrypt");
  await until(async()=>!(await get("#choose-backup","disabled")),"cancelled decryption settles");
  assert((await get("#status")).includes("已取消"));await count(3);
  await evaluate("crypto.subtle.deriveKey=window._qaDeriveKey;delete window._qaDeriveKey");
  await importBackup(encryptedFile.path);await status("已读取加密文件");
  decisions.push(false);await val("#decrypt-pass",syntheticPass);await click("#restore-encrypted");await status("已取消恢复");await count(3);
  await click("#cancel-decrypt");assert.equal(await get("#decrypt-form","hidden"),true);
  const corrupted=JSON.parse(encryptedFile.text),bytes=Buffer.from(corrupted.ciphertext,"base64");bytes[3]^=1;corrupted.ciphertext=bytes.toString("base64");
  const tampered=path.join(base,"synthetic-tampered.yyjenc");fs.writeFileSync(tampered,JSON.stringify(corrupted));
  await importBackup(tampered);await status("已读取加密文件");await val("#decrypt-pass",syntheticPass);await click("#restore-encrypted");await status("口令错误");await count(3);await click("#cancel-decrypt");
  const absurd={...envelope,iterations:2147483647};const malformedEnvelope=path.join(base,"synthetic-malformed.yyjenc");fs.writeFileSync(malformedEnvelope,JSON.stringify(absurd));
  await importBackup(malformedEnvelope);await status("不支持的加密备份格式或参数");await count(3);
  await click("#clear-all");await count(0);await go("backup");await importBackup(encryptedFile.path);await status("已读取加密文件");
  await val("#decrypt-pass",syntheticPass);await click("#restore-encrypted");await count(3);await status("已恢复");await go("backup");
  const restoredFile=await download("#export-backup");const restoredPlain=JSON.parse(restoredFile.text);
  assert.deepEqual(restoredPlain,JSON.parse(dBackup.text));assert.notEqual(restoredFile.name,dBackup.name);assert.equal(fs.readFileSync(dBackup.path,"utf8"),dBackup.text);

  await click("#clear-all");await count(0);
  const injection='<img src="https://example.invalid/pixel" onerror="globalThis.pwned=1">';
  await createRecord("C-17",injection,{family:true,context:"=1+1",reflection:"内部测试反思",support:"准备再观察"});
  await createRecord("C-18","虚构测试：把纸条放在桌上。",{family:true});await count(2);
  assert.equal(await evaluate("document.querySelectorAll('#record-list img').length"),0);
  assert.equal(await evaluate("typeof globalThis.pwned"),"undefined");
  assert((await get("#record-list")).includes(injection));
  await go("reuse");await click('input[name=purpose][value=packet]');await val("#packet-category","");
  assert.equal(await evaluate("document.querySelectorAll('#packet-list img').length"),0);
  assert.equal(await evaluate("typeof globalThis.pwned"),"undefined");
  assert((await get("#packet-list")).includes("<img src="));
  await evaluate("([...document.querySelectorAll('#packet-list label')].find(e=>e.textContent.includes('C-17')).querySelector('input')).click()");
  await click("#generate");assert((await get("#draft","value")).includes(injection));
  await go("observe");
  await evaluate("([...document.querySelectorAll('.record-card')].find(e=>e.textContent.includes('C-17')).querySelector('button')).click()");
  assert.equal(await get("#reviewed","checked"),false);
  await val("#support","下次提供不同长度的纸条");await check("#reviewed");await click("#save-record");await status("已保存修改");await count(2);
  await go("backup");await val("#map-facts","过程记录");await click('#mapping-form button[type=submit]');await status("表头设置已更新");
  const csv=await download("#export-csv");assert.equal(csv.text.charCodeAt(0),65279);assert(csv.text.includes('"过程记录"'));assert(csv.text.includes('"\'=1+1"'));assert(csv.text.includes('onerror=""globalThis.pwned=1""'));
  const saved=await download("#export-backup");const restored=JSON.parse(saved.text);assert.equal(restored.records.length,2);assert.equal(restored.mapping.facts,"过程记录");
  const bad=path.join(base,"synthetic-invalid.json");fs.writeFileSync(bad,'{"schema_version":999}');
  await importBackup(bad);await status("不支持的备份格式");await count(2);
  // Abnormal UTF-8 bytes, escaped lone UTF-16 surrogates and both byte caps.
  const invalidUtf8=path.join(base,"synthetic-invalid-utf8.json");
  fs.writeFileSync(invalidUtf8,Buffer.from([0x7b,0xff,0x7d]));
  await importBackup(invalidUtf8);await status("合法 UTF-8");await count(2);
  const badUnicode=path.join(base,"synthetic-invalid-unicode.json"),malformed=JSON.parse(saved.text);
  malformed.records[0].facts="Synthetic \uD800";
  fs.writeFileSync(badUnicode,JSON.stringify(malformed));
  await importBackup(badUnicode);await status("无效 Unicode");await count(2);
  const maxPlain=6*1024*1024,raw=Buffer.from(saved.text,"utf8"),largePlain=path.join(base,"synthetic-large-plain.json");
  fs.writeFileSync(largePlain,Buffer.concat([raw,Buffer.alloc(maxPlain+1-raw.length,0x20)]));
  await importBackup(largePlain);await status("明文备份太大");await count(2);
  const maxOuter=Math.ceil((maxPlain+16)/3)*4+2048,largeOuter=path.join(base,"synthetic-large-outer.json");
  fs.writeFileSync(largeOuter,Buffer.alloc(maxOuter+1,0x20));
  await importBackup(largeOuter);await status("备份文件太大");await count(2);
  const afterReject=await download("#export-backup");assert.deepEqual(JSON.parse(afterReject.text),restored);
  decisions.push(false);await importBackup(dBackup.path);await until(()=>decisions.length===0,"declined restore");await count(2);
  await go("observe");await evaluate("([...document.querySelectorAll('.record-card')].find(e=>e.textContent.includes('C-17')).querySelector('.remove-button')).click()");
  await count(1);await go("backup");await importBackup(saved.path);await count(2);await status("已恢复");
  await go("backup");assert.equal(await get("#map-facts","value"),"过程记录");
  await importBackup(dBackup.path);await count(3);await status("已恢复");await storage();
  // Reload with not-persisted state must start empty.
  await c.send("Page.reload");await until(()=>evaluate("document.readyState==='complete'&&!!window.NotebookCore"),"reload");await count(0);await storage();
  await c.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true,screenWidth:390,screenHeight:844});
  await navigate();await count(0);await click("#load-demo");await count(3);await noOverflow();
  await screenshot("mobile-demo.png");
  await go("reuse");await noOverflow();await val("#pick-record","demo-01");await click("#generate");
  await evaluate("document.querySelector('#draft').scrollIntoView({block:'center'})");await noOverflow();await screenshot("mobile-draft.png");
  await click('input[name=purpose][value=packet]');await val("#packet-category","");await noOverflow();
  await check('#packet-list input[value=demo-01]');await click("#generate");await noOverflow();
  await evaluate("document.querySelector('#packet-list').scrollIntoView({block:'center'})");await screenshot("mobile-packet.png");
  await go("backup");await noOverflow();assert.equal(await evaluate("getComputedStyle(document.getElementById('import-file')).display"),"none");await screenshot("mobile-backup.png");
  await click("#show-encrypt");await noOverflow();await evaluate("document.querySelector('#encrypt-form').scrollIntoView({block:'center'})");await screenshot("mobile-encrypt-form.png");await click("#cancel-encrypt");
  await c.send("Emulation.setDeviceMetricsOverride",{width:320,height:800,deviceScaleFactor:1,mobile:true,screenWidth:320,screenHeight:800});
  for(const tab of ["observe","reuse","backup"]){
    await go(tab);await noOverflow();
    assert.equal(await evaluate("[...document.querySelectorAll('button')].filter(e=>e.getClientRects().length&&!e.disabled).every(e=>e.getBoundingClientRect().width>=24&&e.getBoundingClientRect().height>=24)"),true);
  }
  await go("observe");const ax=await c.send("Accessibility.getFullAXTree");
  const controls=ax.nodes.filter(n=>!n.ignored&&["button","textbox","combobox","tab","checkbox"].includes(n.role?.value));
  assert(controls.length>10&&controls.every(n=>Boolean(n.name?.value)));
  // Simulate a browser lacking Web Crypto only inside the synthetic CDP page; no fallback to plaintext.
  const missing=await c.send("Page.addScriptToEvaluateOnNewDocument",{source:"Object.defineProperty(window,'crypto',{value:undefined,configurable:true})"});
  await navigate();await count(0);await go("backup");
  assert.equal(await evaluate("NotebookEncryptedBackup.available()"),false);
  assert.equal(await get("#show-encrypt","disabled"),true);assert.equal(await get("#crypto-unavailable","hidden"),false);
  await importBackup(encryptedFile.path);await status("此浏览器不支持本地解密");
  await count(0);assert.equal(await get("#decrypt-form","hidden"),true);
  await c.send("Page.removeScriptToEvaluateOnNewDocument",{identifier:missing.identifier});
  assert.deepEqual(network,[]);assert.deepEqual(exceptions,[]);assert.deepEqual(decisions,[]);
  console.log("PASS: actual local Chrome UI desktop/mobile, no horizontal overflow, create/edit/delete, valid & malformed & declined imports, real TXT/CSV/JSON downloads including distinct same-purpose filenames with unchanged first contents, internal record-ID traceability with family/weekly ID exclusion, review invalidation, print handoff and cleanup, draft scope including selected internal packet and immutable export marker, date/category filters, partial unsaved field protection and cancelled replacement, visible keyboard focus, 320px reflow and named controls in Chromium accessibility tree, native authenticated backup round-trip/wrong password/tamper/verify-only/declined restore/async cancellation/race/no-WebCrypto no-downgrade and exact restoration, custom headings, XSS literal rendering, reload-empty & no storage, 0 HTTP(S)/WS target page requests, 0 uncaught page exceptions.");
  console.log("No native print dialogs or system clipboard accessed; print call intercepted with actual print CSS. Synthetic data only.");
  console.log("SYNTHETIC_TEST_OUTPUT="+out);
 }catch(e){
  if(!browserSocket&&launchStderr)console.error("Chromium startup stderr:\n"+launchStderr);
  throw e;
 }finally{
  if(browserSocket){try{await browserSocket.send("Browser.close")}catch{}browserSocket.close()}
  if(c)c.close();
  if(proc.exitCode===null){await delay(500);if(proc.exitCode===null)proc.kill()}
 }
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});

