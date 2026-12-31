(function(){
    "use strict";
    const C=globalThis.NotebookCore,E=globalThis.NotebookEncryptedBackup;
    const el=id=>document.getElementById(id);
    let state=C.blankState(),currentId=null,purpose="observation",hasDraft=false;
    let revision=0, pendingEncrypted=null, operation=0, backupBusy=false;
    let downloadSequence=0;
    const exportSessionTag=(()=>{
        // Ephemeral filename suffix to prevent repeated export names. Not an identity, not a cryptographic key.
        if(globalThis.crypto&&typeof crypto.getRandomValues==="function"){
            try{return Array.from(crypto.getRandomValues(new Uint8Array(8)),x=>x.toString(16).padStart(2,"0")).join("")}catch(_error){}
        }
        return Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);
    })();
    const form=el("record-form"),draft=el("draft");
    const observationFields=["date","alias","category","context","facts","reflection","support"];
    let formBaseline="";
    function observationInputSnapshot(){return JSON.stringify([...observationFields.map(k=>el(k).value),el("reviewed").checked,el("family").checked])}
    function formDirty(){return formBaseline!==""&&observationInputSnapshot()!==formBaseline}
    function markFormClean(){formBaseline=observationInputSnapshot()}
    function mappingDirty(){return Object.keys(C.fields).some(k=>el("map-"+k)&&el("map-"+k).value!==state.mapping[k])}
    function settingsChanged(){return mappingDirty()||Object.entries(C.fields).some(([k,v])=>state.mapping[k]!==v)}
    function hasUnsavedWork(){return Boolean(formDirty()||settingsChanged()||draft.value.trim()||state.records.length||currentId)}
    function confirmFormReplacement(){return !formDirty()||confirm("当前观察有未保存的输入。放弃这些输入并打开另一条记录吗？取消可继续编辑。")}

    const notify=(text,kind="ok")=>{const e=el("status");e.textContent=text;e.dataset.kind=kind};
    const fail=e=>notify(e instanceof Error?e.message:String(e),"error");
    const guarded=fn=>()=>{try{fn()}catch(e){fail(e)}};
    const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
    function id(){
        if(globalThis.crypto && typeof crypto.randomUUID==="function")return "r-"+crypto.randomUUID();
        return "r-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+state.records.length;
    }
    function clearDraft(){
        hasDraft=false;draft.value="";draft.disabled=true;el("print-text-content").textContent="";document.body.classList.remove("print-ready");el("draft-reviewed").checked=false;el("draft-reviewed").disabled=true;updateExportButtons();
    }
    function updateExportButtons(){
        const enabled=hasDraft&&draft.value.trim().length>0&&el("draft-reviewed").checked;
        for(const k of ["download-text","copy-text","print-text"])el(k).disabled=!enabled;
    }
    function switchTab(key,scroll=false){
        const priorPanel=document.activeElement?.closest(".tab-pane");
        const crossed=Boolean(priorPanel&&priorPanel.id!==key);
        document.querySelectorAll("[data-tab]").forEach(b=>{const is=b.dataset.tab===key;b.setAttribute("aria-selected",String(is));b.tabIndex=is?0:-1});
        document.querySelectorAll(".tab-pane").forEach(p=>p.hidden=p.id!==key);
        // App actions can open a new section without clicking the tab. Do not leave keyboard focus in a hidden panel.
        if(crossed)el("tab-"+key).focus({preventScroll:true});
        if(scroll)el("status").textContent="";
        if(scroll||crossed){
            if(matchMedia("(max-width: 760px)").matches)document.querySelector(".tabs").scrollIntoView({block:"start",behavior:"auto"});
            else if(crossed)el("tab-"+key).scrollIntoView({block:"nearest",behavior:"auto"});
        }
    }
    const tabs=[...document.querySelectorAll("[data-tab]")];
    tabs.forEach((b,i)=>{
        b.addEventListener("click",()=>switchTab(b.dataset.tab,true));
        b.addEventListener("keydown",e=>{
            let index;
            if(e.key==="ArrowRight")index=(i+1)%tabs.length;else if(e.key==="ArrowLeft")index=(i+tabs.length-1)%tabs.length;
            else if(e.key==="Home")index=0;else if(e.key==="End")index=tabs.length-1;else return;
            e.preventDefault();switchTab(tabs[index].dataset.tab);tabs[index].focus();
        })
    });
    switchTab("observe");
    function setSelect(select, options, placeholder){
        const old=select.value;
        select.replaceChildren();
        const first=make("option",placeholder);first.value="";select.append(first);
        options.forEach(([value,label])=>{const op=make("option",label);op.value=value;select.append(op)});
        if(options.some(([value])=>value===old))select.value=old;
        else if(options.length===1)select.value=options[0][0];
        else select.value="";
    }
    setSelect(el("category"),C.categories.map(x=>[x,x]),"请选择活动类型");
    for(const k of ["filter-category","packet-category"])setSelect(el(k),C.categories.map(x=>[x,x]),"全部活动");
    function resetForm(){
        currentId=null;form.reset();el("date").value=C.localDate();el("category").value="";el("form-title").textContent="新建观察";el("save-record").textContent="保存到本次会话";el("cancel-edit").hidden=true;markFormClean();
    }
    function redrawForm(r){
        if(!confirmFormReplacement())return;
        currentId=r.id;
        for(const key of ["date","alias","category","context","facts","reflection","support"])el(key).value=r[key];
        // An edited record must be reviewed again before saving.
        el("reviewed").checked=false;el("family").checked=r.family;
        el("form-title").textContent="编辑观察（请重新复核）";el("save-record").textContent="保存修改";el("cancel-edit").hidden=false;markFormClean();
        switchTab("observe");el("date").focus();
    }
    function renderList(){
        const filters={alias:el("filter-alias").value,from:el("filter-from").value,to:el("filter-to").value,category:el("filter-category").value};
        const list=el("record-list");list.replaceChildren();
        let rows;
        try{rows=C.filteredRecords(state,filters).reverse()}
        catch(error){el("list-count").textContent="筛选无效";list.append(make("p",error.message,"empty"));return}
        el("list-count").textContent=rows.length+" / "+state.records.length+" 条";
        if(!rows.length){list.append(make("p",state.records.length?"当前筛选没有匹配记录。请调整或清除筛选。":"还没有观察记录。先写事实，或载入合成演示。","empty"));return}
        rows.forEach(r=>{
            const card=make("div",undefined,"record-card");
            card.append(make("h4",r.alias+"｜"+r.category));
            const meta=make("div",undefined,"meta");
            meta.append(make("span",r.date),make("span",r.family?"可生成家园草稿":"仅内部使用","pill"));
            card.append(meta);
            if(r.context)card.append(make("p","情境："+r.context,"smallprint"));
            card.append(make("p",r.facts,"card-facts"));
            const buttons=make("div",undefined,"small-actions");
            const cardLabel=r.date+" "+r.alias+" "+r.category;
            const edit=make("button","编辑");edit.type="button";edit.setAttribute("aria-label","编辑 "+cardLabel);edit.addEventListener("click",()=>redrawForm(r));
            const reuse=make("button","复用");reuse.type="button";reuse.setAttribute("aria-label","复用 "+cardLabel);reuse.addEventListener("click",()=>{
                switchTab("reuse");document.querySelector('input[name=purpose][value=observation]').checked=true;setPurpose("observation");el("pick-record").value=r.id;generateDraft();
            });
            const remove=make("button","删除","remove-button");remove.type="button";remove.setAttribute("aria-label","删除 "+cardLabel);remove.addEventListener("click",guarded(()=>{
                if(!confirm("删除这一条当前会话记录？已导出文件不会删除。"))return;
                state=C.remove(state,r.id);
                if(currentId===r.id)resetForm();
                changed();notify("已删除该记录（已导出文件不受影响）。");
            }));
            buttons.append(edit,reuse,remove);card.append(buttons);list.append(card);
        });
    }
    function renderChoices(){
        const rows=state.records.slice().sort((a,b)=>b.date.localeCompare(a.date));
        setSelect(el("pick-record"),rows.map(r=>[r.id,r.date+"｜"+r.alias+"｜"+r.category]),"请选择已复核记录");
        const aliases=[...new Set(rows.filter(r=>r.family).map(r=>r.alias))].sort();
        setSelect(el("pick-child"),aliases.map(a=>[a,a]),"请选择单一代号");
    }
    function packetChecked(){return [...el("packet-list").querySelectorAll("input[type=checkbox]:checked")].map(x=>x.value)}
    function renderPacket(){
        const list=el("packet-list");list.replaceChildren();el("packet-count").textContent="已选 0 条";
        if(purpose!=="packet")return;
        let rows;
        try{rows=C.packetCandidates(state,el("from-date").value,el("to-date").value,el("packet-category").value)}
        catch(error){list.append(make("p",error.message,"empty"));return}
        if(!rows.length){list.append(make("p","日期/活动范围无已复核记录。无需新增记录凑数。","empty"));return}
        rows.forEach(r=>{
            const label=make("label",undefined,"check"),input=make("input"),span=make("span");
            input.type="checkbox";input.value=r.id;
            span.append(make("strong",r.date+"｜"+r.alias+"｜"+r.category));
            span.append(make("small",r.facts.length>80?r.facts.slice(0,80)+"…":r.facts,"packet-preview"));
            input.addEventListener("change",()=>{
                let ids=packetChecked();
                if(ids.length>C.maxPacketRecords){input.checked=false;ids=packetChecked();notify("一次最多 20 条，请仅选择本次需要复盘的记录。","error")}
                el("packet-count").textContent="已选 "+ids.length+" / "+rows.length+" 条（非指标）";
                clearDraft();
            });
            label.append(input,span);list.append(label);
        });
        el("packet-count").textContent="已选 0 / "+rows.length+" 条（非指标）";
    }
    function clearListFilters(){for(const k of ["filter-alias","filter-from","filter-to","filter-category"])el(k).value=""}
    function render(){
        el("total-count").textContent=String(state.records.length);
        el("record-mode").textContent=state.mode==="demo"?"全部为合成演示记录":"未自动保存 • 请手动备份";
        el("demo-banner").hidden=state.mode!=="demo";
        el("to-reuse").disabled=!state.records.length;
        el("export-csv").disabled=!state.records.length;
        renderList();renderChoices();renderPacket();
    }
    function changed(){revision++;clearDraft();render()}
    function setupMapping(){
        el("mapping-fields").replaceChildren();
        for(const [key,label] of Object.entries(C.fields)){
            const l=make("label",label);l.htmlFor="map-"+key;
            const input=make("input");input.id=l.htmlFor;input.type="text";input.required=true;input.maxLength=24;input.value=state.mapping[key];
            l.append(input);el("mapping-fields").append(l);
        }
    }
    function resetRange(){const week=C.currentWeek();el("from-date").value=week.from;el("to-date").value=week.to}
    function resetState(newState){
        operation++;clearEncryptedForms();state=newState;clearListFilters();el("packet-category").value="";resetForm();resetRange();setupMapping();changed();
    }
    form.addEventListener("submit",e=>{
        e.preventDefault();
        try{
            const raw={id:currentId||id()};
            for(const key of ["date","alias","category","context","facts","reflection","support"])raw[key]=el(key).value.trim();
            raw.family=el("family").checked;raw.reviewed=el("reviewed").checked;
            const wasEditing=Boolean(currentId);
            state=C.upsert(state,raw);
            resetForm();changed();notify(wasEditing?"已保存修改。":"已保存一条观察；可在右侧复用，请记得备份。");
        }catch(error){fail(error)}
    });
    el("cancel-edit").addEventListener("click",()=>{if(formDirty()&&!confirm("放弃当前未保存的观察输入？取消可继续编辑。"))return;resetForm();notify("已取消编辑。")});
    el("filter-alias").addEventListener("input",renderList);
    for(const k of ["filter-from","filter-to","filter-category"])el(k).addEventListener("change",renderList);
    el("clear-filters").addEventListener("click",()=>{clearListFilters();renderList()});
    el("to-reuse").addEventListener("click",()=>switchTab("reuse"));
    el("load-demo").addEventListener("click",guarded(()=>{
        if(hasUnsavedWork()&&!confirm("载入合成演示将替换当前会话、未保存输入及表头。你已保存必要备份吗？取消可保留当前工作。"))return;
        resetState(C.exampleState());switchTab("observe");notify("已载入 3 条虚构观察。不要将演示材料用于真实记录。");
    }));
    function setPurpose(value){
        purpose=value;
        el("observation-options").hidden=purpose!=="observation";
        el("family-options").hidden=purpose!=="family";
        el("packet-options").hidden=purpose!=="packet";
        el("range-options").hidden=purpose==="observation";
        clearDraft();renderPacket();
    }
    document.querySelectorAll('input[name="purpose"]').forEach(input=>input.addEventListener("change",()=>setPurpose(input.value)));
    for(const k of ["pick-record","pick-child"])el(k).addEventListener("change",clearDraft);
    for(const k of ["from-date","to-date","packet-category"])el(k).addEventListener("change",()=>{clearDraft();renderPacket()});
    function generateDraft(){
        try{
            const from=el("from-date").value,to=el("to-date").value;
            if(purpose==="observation")draft.value=C.observationText(state,el("pick-record").value);
            else if(purpose==="weekly")draft.value=C.weeklyText(state,from,to);
            else if(purpose==="packet")draft.value=C.reviewPacketText(state,from,to,el("packet-category").value,packetChecked());
            else draft.value=C.familyText(state,el("pick-child").value,from,to);
            hasDraft=true;draft.disabled=false;el("draft-reviewed").disabled=false;el("draft-reviewed").checked=false;updateExportButtons();
            notify("草稿已生成。请阅读、编辑并勾选复核，之后才能导出或复制。");
        }catch(error){clearDraft();fail(error)}
    }
    el("generate").addEventListener("click",generateDraft);
    draft.addEventListener("input",()=>{el("draft-reviewed").checked=false;updateExportButtons()});
    el("draft-reviewed").addEventListener("change",updateExportButtons);
    function download(text,name,type){
        const uniqueName=C.uniqueExportName(name,exportSessionTag,++downloadSequence);
        const url=URL.createObjectURL(new Blob([text],{type}));
        const a=document.createElement("a");a.href=url;a.download=uniqueName;a.hidden=true;document.body.append(a);a.click();a.remove();
        // Safari may schedule download asynchronously.
        setTimeout(()=>URL.revokeObjectURL(url),10000);
    }
    function assertDraft(){if(!hasDraft||!draft.value.trim()||!el("draft-reviewed").checked)throw new Error("请先生成并复核草稿。")}
    function safeDraftText(){
        assertDraft();
        // Keep an immutable demo indicator even if the teacher edits the prefix out.
        let text=draft.value;
        const marker="【内部教研 · 勿作为家园沟通稿】";
        if(purpose==="packet"&&!text.includes(marker))text=marker+"\n\n"+text;
        if(state.mode==="demo"&&!text.startsWith("【合成演示"))text="【合成演示 · 勿用于真实材料】\n\n"+text;
        return text;
    }
    function filePrefix(){return state.mode==="demo"?"合成演示-":"内部-"}
    el("download-text").addEventListener("click",guarded(()=>{
        const text=safeDraftText();
        const type={observation:"观察记录",weekly:"班级周汇总",packet:"内部教研回顾",family:"家园沟通草稿"}[purpose];
        download(text,filePrefix()+type+"-"+C.localDate()+".txt","text/plain;charset=utf-8");
        notify("已发起文本下载，请确认文件保存成功。");
    }));
    el("copy-text").addEventListener("click",async()=>{
        try{
            const text=safeDraftText();
            if(navigator.clipboard&&navigator.clipboard.writeText){
                try{await navigator.clipboard.writeText(text);notify("已复制草稿；粘贴前再核对收件人。");return}catch(_err){}
            }
            // Avoid deprecated scripted clipboard commands; select text for manual copying.
            draft.focus();draft.value=text;draft.select();notify("当前浏览器未授权自动复制，已选中文本，请用系统复制。");
        }catch(e){fail(e)}
    });
    el("print-text").addEventListener("click",guarded(()=>{
        el("print-text-content").textContent=safeDraftText();document.body.classList.add("print-ready");
        try{window.print()}finally{document.body.classList.remove("print-ready");el("print-text-content").textContent=""}
        notify("打印操作已交给浏览器；请确认是否成功保存。");
    }));
    function resetWithConfirmation(){
        if(hasUnsavedWork()&&!confirm("清空当前会话、未保存输入及表头设置？已导出文件不会被删除。请确认必要备份已保存。"))return;
        resetState(C.blankState());switchTab("observe");notify("当前会话已清空，已导出文件没有改变。");
    }
    el("leave-demo").addEventListener("click",resetWithConfirmation);
    el("clear-all").addEventListener("click",resetWithConfirmation);
    el("export-backup").addEventListener("click",guarded(()=>{
        if(!confirm("备份是明文 JSON，可能仍有可关联的观察内容。是否确认保存到园所授权的安全位置？"))return;
        const json=JSON.stringify(C.validateBackup(state),null,2);
        // File size guard avoids creating backups that the application cannot restore.
        if(new Blob([json]).size>C.maxBackupBytes)throw new Error("备份超过6 MiB，请先减少记录数量。");
        download(json,filePrefix()+"观察备份-"+C.localDate()+".json","application/json;charset=utf-8");
        notify("已发起 JSON 备份下载。请检查下载目录；本页仍不会自动保存。");
    }));
    el("export-csv").addEventListener("click",guarded(()=>{
        if(!confirm("CSV 含临时代号与老师填写的原文，是明文内部文件。是否确认仅在园所许可范围内保存？"))return;
        download(C.makeCsv(state),filePrefix()+"观察明细-"+C.localDate()+".csv","text/csv;charset=utf-8");
        notify("已发起 CSV 下载（UTF-8 BOM）。只作内部用途。");
    }));
    function setBusy(busy){
        backupBusy=busy;
        for(const k of ["export-encrypted","show-encrypt","choose-backup","verify-encrypted","restore-encrypted"])el(k).disabled=busy||((k==="show-encrypt"||k==="export-encrypted")&&!E.available());
    }
    function clearEncrypt(){el("encrypt-pass").value="";el("encrypt-confirm").value="";el("encrypt-form").hidden=true}
    function clearDecrypt(){pendingEncrypted=null;el("decrypt-pass").value="";el("decrypt-form").hidden=true}
    function clearEncryptedForms(){clearEncrypt();clearDecrypt()}
    el("crypto-unavailable").hidden=E.available();
    setBusy(false);
    el("show-encrypt").addEventListener("click",guarded(()=>{
        if(!E.available())throw new Error("本地加密不可用；不会自动降级为明文。");
        clearDecrypt();el("encrypt-form").hidden=false;el("encrypt-pass").focus();
    }));
    el("cancel-encrypt").addEventListener("click",()=>{operation++;clearEncrypt();notify("已取消加密备份。")});
    el("cancel-decrypt").addEventListener("click",()=>{operation++;clearDecrypt();notify("已取消加密文件检查/恢复，当前记录不变。")});
    el("encrypt-form").addEventListener("submit",async e=>{
        e.preventDefault();if(backupBusy)return;
        let passphrase=el("encrypt-pass").value,matching=el("encrypt-confirm").value;
        // Clear immediately, including errors; JavaScript cannot guarantee secure memory erasure.
        el("encrypt-pass").value="";el("encrypt-confirm").value="";
        const ticket=++operation,startRevision=revision;
        try{
            const snapshot=C.validateBackup(state);
            E.validPassphrase(passphrase);
            if(passphrase!==matching)throw new Error("两次口令不一致，请重新输入。");
            matching="";
            setBusy(true);notify("正在本地加密；不上传。");
            const encrypted=await E.sealBackup(snapshot,passphrase);
            if(ticket!==operation)return;
            if(startRevision!==revision)throw new Error("加密期间记录或设置已改变。请重新备份；不会下载过期记录。");
            const json=JSON.stringify(encrypted);
            if(new Blob([json]).size>E.maxEnvelopeBytes)throw new Error("加密备份超过文件大小限制。");
            // Generic filename, no mode/date/code or record count disclosed in the encrypted filename.
            download(json,"一页幼记-加密备份.yyjenc","application/octet-stream");
            clearEncrypt();notify("已发起加密文件下载。请确认保存成功；建议用“检查文件（不恢复）”验证可解密。忘记口令无法找回。");
        }catch(error){if(ticket===operation)fail(error)}
        finally{passphrase="";matching="";setBusy(false)}
    });
    function confirmRestore(imported){
        if(!confirm("将用 "+imported.records.length+" 条"+(imported.mode==="demo"?"合成演示":"工作")+"记录替换当前会话、未保存输入和表头。不上传。是否继续？"))return false;
        resetState(imported);switchTab("observe");notify("已恢复 "+imported.records.length+" 条记录。仍需手动备份。");return true;
    }
    el("choose-backup").addEventListener("click",()=>{if(!backupBusy)el("import-file").click()});
    el("import-file").addEventListener("change",async()=>{
        const input=el("import-file"),file=input.files[0];
        if(!file||backupBusy){input.value="";return}
        const ticket=++operation,startRevision=revision;
        clearEncryptedForms();
        try{
            if(file.size>E.maxEnvelopeBytes)throw new Error("备份文件太大。");
            setBusy(true);
            let obj;
            try{const utf8=new TextDecoder("utf-8",{fatal:true});obj=JSON.parse(utf8.decode(await file.arrayBuffer()).replace(/^\ufeff/,""))}
            catch(_e){throw new Error("无法读取备份：请选择合法 UTF-8 备份文件。")}
            if(ticket!==operation)return;
            if(startRevision!==revision)throw new Error("读取文件期间当前记录已改变。请先确认备份再重试。");
            if(E.isEncryptedBackup(obj)){
                if(!E.available())throw new Error("此浏览器不支持本地解密；当前记录不变。");
                E.validateEnvelope(obj);
                pendingEncrypted=obj;el("decrypt-form").hidden=false;el("decrypt-pass").focus();
                notify("已读取加密文件。请输入原口令，可先检查文件而不恢复。");return;
            }
            if(file.size>C.maxBackupBytes)throw new Error("明文备份太大，最多 6 MiB。");
            confirmRestore(C.validateBackup(obj));
        }catch(e){if(ticket===operation)fail(e)}finally{input.value="";setBusy(false)}
    });
    async function decryptAction(restore){
        if(backupBusy||!pendingEncrypted)return;
        const target=pendingEncrypted,ticket=++operation,startRevision=revision;
        let passphrase=el("decrypt-pass").value;
        el("decrypt-pass").value="";
        try{
            E.validPassphrase(passphrase);setBusy(true);notify("正在本地解密校验，不上传。");
            const imported=await E.openBackup(target,passphrase);
            if(ticket!==operation||pendingEncrypted!==target)return;
            if(startRevision!==revision)throw new Error("解密期间记录或设置已改变，请重新检查或恢复。");
            if(restore){
                if(confirmRestore(imported))return;
                notify("已取消恢复，当前记录不变。");
            }else notify("加密备份验证通过："+imported.records.length+" 条记录；当前会话未替换。请妥善保管原口令。");
        }catch(error){if(ticket===operation)fail(error)}
        finally{passphrase="";setBusy(false)}
    }
    el("verify-encrypted").addEventListener("click",()=>decryptAction(false));
    el("decrypt-form").addEventListener("submit",e=>{e.preventDefault();decryptAction(true)});
    el("mapping-form").addEventListener("submit",e=>{
        e.preventDefault();try{
            const mapping={};
            for(const key of Object.keys(C.fields))mapping[key]=el("map-"+key).value;
            state={...state,mapping:C.normalizeMapping(mapping)};revision++;setupMapping();clearDraft();notify("表头设置已更新；以后新建观察草稿和 CSV 使用新表头。");
        }catch(error){fail(error)}
    });
    el("reset-mapping").addEventListener("click",()=>{state={...state,mapping:{...C.fields}};revision++;setupMapping();clearDraft();notify("已恢复默认表头。")});
    // Session-only data; browsers may not show an unload alert on all mobile platforms.
    // Leave it on when records exist, even after export: only the user can verify a saved download.
    window.addEventListener("afterprint",()=>{document.body.classList.remove("print-ready");el("print-text-content").textContent=""});
    window.addEventListener("beforeunload",e=>{if(hasUnsavedWork()){e.preventDefault();e.returnValue=""}});
    resetForm();resetRange();setupMapping();render();setPurpose("observation");
})();
