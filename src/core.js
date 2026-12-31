/* Copyright (c) 2026 dongxuc456-create — MIT. Pure offline data functions. */
(function (host) {
    "use strict";
    const version = 1;
    const maxRecords = 500;
    const maxBackupBytes = 6 * 1024 * 1024;
    const categories = Object.freeze(["自主游戏", "户外活动", "小组合作", "生活环节", "阅读表达", "艺术探索", "其他"]);
    const fields = Object.freeze({
        date: "观察日期",
        alias: "幼儿代号",
        category: "活动类型",
        context: "活动情境",
        facts: "客观观察",
        reflection: "教师反思",
        support: "下一步支持"
    });
    const mappingKeys = Object.keys(fields);
    const keys = ["id", ...mappingKeys, "family", "reviewed"];
    const limits = {context: 160, facts: 1000, reflection: 500, support: 500};
    const idPattern = /^[A-Za-z0-9_-]{1,80}$/;
    const aliasPattern = /^[A-Za-z0-9_-]{1,20}$/;
    const entries = Object.entries;
    const exactKeys = (obj, expected) => obj && typeof obj === "object" && !Array.isArray(obj)
        && Object.keys(obj).length === expected.length
        && expected.every(key => Object.hasOwn(obj,key));
    function fail(message) { throw new Error(message); }
    function clean(value, label, max, required = false, singleLine = false) {
        if (typeof value !== "string") fail(label + "必须是文字。");
        // UTF-8 export replaces lone UTF-16 surrogates with U+FFFD. Reject malformed
        // JSON escapes rather than accept records whose downloaded text silently changes.
        // Unicode-mode regex matches only unpaired surrogates, not valid astral code points.
        if (/[\uD800-\uDFFF]/u.test(value)) fail(label + "含无效 Unicode 字符，请更正原文。");
        const t = value.replace(/\r\n?/g,"\n").trim();
        if (required && !t) fail("请填写" + label + "。");
        if (t.length > max) fail(label + "最多 " + max + " 字符。");
        if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(t)
            || (singleLine && /[\n\t]/.test(t))) fail(label + "含不允许的控制字符。");
        return t;
    }
    function validDate(input) {
        if (typeof input !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return false;
        const day = new Date(input + "T00:00:00Z");
        return !Number.isNaN(day.valueOf()) && day.toISOString().slice(0,10) === input
            && input >= "1900-01-01" && input <= "9999-12-31";
    }
    function normalizeRecord(record) {
        if (!exactKeys(record, keys) || typeof record.id !== "string" || !idPattern.test(record.id))
            fail("记录格式或编号错误。");
        if (!validDate(record.date)) fail("观察日期无效。");
        if (typeof record.alias !== "string" || !aliasPattern.test(record.alias))
            fail("请使用 1–20 位英文字母、数字、短横线或下划线作为代号，例如 C-03，不要使用姓名或拼音。");
        if (!categories.includes(record.category)) fail("请选择活动类型。");
        if (record.reviewed !== true) fail("请确认客观事实已复核且不含可识别信息。");
        if (typeof record.family !== "boolean") fail("家园沟通授权选项无效。");
        return {
            id: record.id, date: record.date, alias: record.alias, category: record.category,
            context: clean(record.context, fields.context, limits.context),
            facts: clean(record.facts, fields.facts, limits.facts, true),
            reflection: clean(record.reflection, fields.reflection, limits.reflection),
            support: clean(record.support, fields.support, limits.support),
            family: record.family, reviewed: true
        };
    }
    function normalizeMapping(mapping) {
        if (!exactKeys(mapping,mappingKeys)) fail("表头字段不完整或存在未知字段。");
        const output = {};
        const seen = new Set(["记录编号","可生成家园草稿","教师已复核","数据类型"].map(x => x.normalize("NFKC").toLowerCase()));
        for (const key of mappingKeys) {
            const val = clean(mapping[key],"表头",24,true,true);
            const dedup = val.normalize("NFKC").toLowerCase();
            if (seen.has(dedup)) fail("表头不能重复（包括系统保留字段）。");
            seen.add(dedup); output[key] = val;
        }
        return output;
    }
    function blankState(mode = "teacher") {
        if (!["teacher","demo"].includes(mode)) fail("数据模式无效。");
        return {schema_version:version, mode, mapping:{...fields}, records:[]};
    }
    function validateBackup(input) {
        if (!exactKeys(input, ["schema_version","mode","mapping","records"]) || input.schema_version !== version)
            fail("不支持的备份格式，仅接受本工具第 1 版 JSON 备份。");
        if (!["teacher","demo"].includes(input.mode) || !Array.isArray(input.records) || input.records.length > maxRecords)
            fail("数据模式无效或超过 500 条记录上限。");
        const mapping = normalizeMapping(input.mapping);
        const records = input.records.map(normalizeRecord);
        if (new Set(records.map(r=>r.id)).size !== records.length) fail("备份含重复记录编号。");
        return {schema_version:version,mode:input.mode,mapping,records};
    }
    function upsert(state, raw) {
        const r = normalizeRecord(raw);
        const index = state.records.findIndex(x=>x.id === r.id);
        if (index < 0 && state.records.length >= maxRecords) fail("已满 500 条，请先备份后开启新工作记录。");
        const records = state.records.slice();
        if (index < 0) records.push(r); else records[index]=r;
        return {...state,records};
    }
    function remove(state,id) {
        if (!state.records.some(r => r.id === id)) fail("记录不存在。");
        return {...state,records:state.records.filter(r=>r.id!==id)};
    }
    function localDate(day = new Date()) {
        return [day.getFullYear(), String(day.getMonth()+1).padStart(2,"0"), String(day.getDate()).padStart(2,"0")].join("-");
    }
    function currentWeek(now = new Date()) {
        const monday = new Date(now.getFullYear(),now.getMonth(),now.getDate());
        monday.setDate(monday.getDate() - (monday.getDay()+6)%7);
        const sunday = new Date(monday);
        sunday.setDate(sunday.getDate()+6);
        return {from:localDate(monday),to:localDate(sunday)};
    }
    function checkRange(from,to) {
        if (!validDate(from) || !validDate(to) || from > to) fail("请选择有效的起止日期。");
        const days = (new Date(to+"T00:00:00Z") - new Date(from+"T00:00:00Z"))/86400000+1;
        if (days>31) fail("每次汇总最多 31 天，请缩短日期范围。");
    }
    function inRange(records,from,to) {
        checkRange(from,to);
        return records.filter(r=>r.reviewed && r.date>=from && r.date<=to)
            .sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
    }
    // UI filters are derived views; they never modify or persist records.
    function filteredRecords(state,{alias="",from="",to="",category=""}={}) {
        if (typeof alias!=="string" || alias.length>20) fail("代号筛选最多 20 字符。");
        if (from!==""&&!validDate(from)||to!==""&&!validDate(to)||from&&to&&from>to) fail("请选择有效的筛选日期。");
        if (category!==""&&!categories.includes(category)) fail("活动类型筛选无效。");
        const needle=alias.trim().toLowerCase();
        return state.records.filter(r=>r.reviewed&&r.alias.toLowerCase().includes(needle)
            &&(!from||r.date>=from)&&(!to||r.date<=to)&&(!category||r.category===category))
            .sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
    }
    const maxPacketRecords=20;
    function packetCandidates(state,from,to,category="") {
        checkRange(from,to);
        return filteredRecords(state,{from,to,category});
    }
    function reviewPacketText(state,from,to,category,selectedIds) {
        const candidates=packetCandidates(state,from,to,category);
        if (!Array.isArray(selectedIds)||!selectedIds.length||selectedIds.length>maxPacketRecords)
            fail("请选择 1–20 条观察用于内部教研；不必凑数量。");
        if (selectedIds.some(x=>typeof x!=="string")||new Set(selectedIds).size!==selectedIds.length)
            fail("选择项无效或重复。");
        const ids=new Set(selectedIds), rows=candidates.filter(r=>ids.has(r.id));
        if(rows.length!==ids.size) fail("选择中有不在本日期/活动范围的记录，请重新选择。");
        const lines=["【内部教研 · 勿作为家园沟通稿】","内部教研回顾（教师复核稿）","日期范围："+from+" 至 "+to,
            "活动范围："+(category||"全部活动"),"本次人工选择："+rows.length+" 条；不是班级覆盖率、幼儿评估或记录任务指标。",
            "仅限授权内部使用。以下为老师已写内容；空栏不表示问题，不需补齐。",""];
        for (const [index,r] of rows.entries()) {
            lines.push("观察 "+(index+1)+"｜"+r.date+"｜"+r.category,
                "记录编号："+r.id+"｜临时代号："+r.alias,"",
                "情境（老师原文）：",r.context,"",
                "观察事实（老师原文）：",r.facts,"",
                "反思（老师原文）：",r.reflection,"",
                "下一步支持（老师原文）：",r.support,"",
                "────────",""); 
        }
        lines.push("教师回看：哪些事实值得继续观察？（可留空）","","后续支持或调整（老师自行填写）：","","仅作内部真实工作复盘；不自动评价、推断或生成事实。");
        return demoPrefix(state)+lines.join("\n");
    }
    function demoPrefix(state) {
        return state.mode === "demo" ? "【合成演示 · 勿用于真实材料】\n\n" : "";
    }
    function observationText(state,id) {
        const record = state.records.find(r=>r.id===id && r.reviewed);
        if (!record) fail("请选择一条已复核记录。");
        const labels = state.mapping;
        const lines = ["幼儿活动观察记录（教师复核稿）","记录编号（内部追溯）：",record.id,""];
        for (const field of mappingKeys) {
            lines.push(labels[field]+"：", record[field], "");
        }
        lines.push("教师签字：________    复核日期：________");
        return demoPrefix(state)+lines.join("\n");
    }
    function weeklyText(state,from,to) {
        const rows = inRange(state.records,from,to);
        if (!rows.length) fail("这个日期范围暂无复核记录。");
        const counts = new Map(categories.map(c=>[c,0]));
        for (const r of rows) counts.set(r.category,counts.get(r.category)+1);
        // Do NOT disclose aliases, free text or per-child counts in the aggregate.
        const lines = ["班级观察周汇总（教师填写稿）", "日期："+from+" 至 "+to,
            "本期记录："+rows.length+" 条（仅记录数量，不是幼儿能力或覆盖率）", "", "活动类型分布：",
            ...Array.from(counts).filter(([,n])=>n>0).map(([name,n])=>"• "+name+"："+n+" 条"),
            "", "教师已填写反思："+rows.filter(x=>x.reflection).length+" 条；已填写后续支持："+rows.filter(x=>x.support).length+" 条。",
            "", "本期观察与反思（由教师归纳填写）：", "", "下周调整与支持（由教师填写）：", "",
            "注：此汇总不包含代号、情境或观察原文，不进行评分、排名、诊断或发展评价。"];
        return demoPrefix(state)+lines.join("\n");
    }
    function familyText(state,alias,from,to) {
        if (typeof alias !== "string" || !aliasPattern.test(alias)) fail("请选择一个获准生成草稿的代号。");
        const rows = inRange(state.records,from,to).filter(r=>r.alias===alias && r.family);
        if (!rows.length) fail("该代号在日期范围内没有勾选家园沟通的记录。");
        const parts = ["家园沟通草稿（请教师核对收件人及文字）", "您好！与您分享以下由老师记录的活动观察。", ""];
        for (const r of rows) {
            parts.push(r.date+"｜"+r.category);
            if (r.context) parts.push("情境："+r.context);
            parts.push("老师记录到的事实："+r.facts);
            if (r.support) parts.push("下一步支持（老师填写）："+r.support);
            parts.push("");
        }
        // Internal reflection and other children's records are deliberately excluded.
        parts.push("想和您交流的问题（老师可填写）：","", "谢谢您的交流与支持。");
        return demoPrefix(state)+parts.join("\n");
    }
    // Filename uniqueness only; the suffix is unrelated to identity or encryption.
    // Basenames remain generic, with no record ID or child code in the filename.
    function uniqueExportName(name,sessionTag,sequence) {
        if(typeof name!=="string"||/[\\/\u0000-\u001f\u007f]/.test(name))fail("导出文件名无效。");
        const dot=name.lastIndexOf("."),ext=name.slice(dot);
        if(dot<1||![".txt",".csv",".json",".yyjenc"].includes(ext))fail("导出文件类型无效。");
        if(typeof sessionTag!=="string"||!(/^[A-Za-z0-9_-]{6,40}$/).test(sessionTag)
            ||!Number.isSafeInteger(sequence)||sequence<1)fail("导出编号无效。");
        return name.slice(0,dot)+"-"+sessionTag+"-"+sequence+ext;
    }
    function csvCell(value) {
        let s = String(value ?? "");
        // Spreadsheet formula injection defense: quote everything, prefix formula-like input.
        // Text CSV contains literal apostrophe in these cells; this is intentional.
        const lead=s.normalize("NFKC").replace(/^[\s\uFEFF\u200B-\u200F\u202A-\u202E\u2060-\u206F]+/u,"");
        if (/^[=+\-@]/.test(lead) || /^[\t\r\n]/.test(s)) s = "'"+s;
        return '"'+s.replace(/"/g,'""')+'"';
    }
    function makeCsv(state) {
        if (!state.records.length) fail("暂无记录可以导出。");
        const header = ["记录编号",...mappingKeys.map(key=>state.mapping[key]),"可生成家园草稿","教师已复核"];
        const lines = [header,...state.records.map(r=>[r.id,...mappingKeys.map(key=>r[key]),r.family?"是":"否","是"])];
        if (state.mode==="demo") {
            for (const line of lines) line.unshift(line===header?"数据类型":"合成演示");
        }
        return "\ufeff"+lines.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";
    }
    function exampleState(now = new Date()) {
        const state = blankState("demo");
        const week=currentWeek(now), rows=[
            {id:"demo-01",date:week.from,alias:"C-01",category:"自主游戏",context:"积木区搭拱门",
             facts:"孩子先将两块积木并排，尝试放上横梁。横梁滑落后，孩子把两块底座向里移，再放横梁。第二次横梁留在底座上。",
             reflection:"反思：我刚才差点立即示范，实际孩子有机会自己调整。",
             support:"提供两种长度的横梁，让孩子继续比较。",family:true,reviewed:true},
            {id:"demo-02",date:week.from,alias:"C-02",category:"艺术探索",context:"纸条拼贴",
             facts:"孩子选了三条蓝色纸条，把最长的一条放在画纸中间。",
             reflection:"",support:"",family:true,reviewed:true},
            {id:"demo-03",date:week.to,alias:"C-01",category:"小组合作",context:"整理图书角",
             facts:"孩子把两本书放回架子，然后将散落的一本递给旁边的老师。",
             reflection:"内部反思：整理环节指示可以更简短。",
             support:"尝试图标提示并继续观察。",family:false,reviewed:true}
        ];
        state.records=rows.map(normalizeRecord);
        return state;
    }
    const api=Object.freeze({version,maxRecords,maxBackupBytes,categories,fields,blankState,normalizeRecord,normalizeMapping,
        validateBackup,upsert,remove,validDate,localDate,currentWeek,observationText,weeklyText,familyText,makeCsv,csvCell,exampleState,filteredRecords,maxPacketRecords,packetCandidates,reviewPacketText,uniqueExportName});
    if (typeof module !== "undefined" && module.exports) module.exports=api;
    else host.NotebookCore=api;
})(typeof globalThis !== "undefined" ? globalThis : this);
