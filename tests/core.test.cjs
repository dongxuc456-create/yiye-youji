const assert=require("node:assert/strict");
const {test}=require("node:test");
const C=require("../src/core.js");
const f="2026-12-28", t="2027-01-03";
const example=()=>C.exampleState(new Date(2026,11,29));
const record=()=>({...example().records[0], id:"r-new"});
test("blank state contains zero child records and no persistent store",()=>assert.deepEqual(C.blankState().records,[]));
test("synthetic dataset is consistently marked demo",()=>{
 const s=example(); assert.equal(s.mode,"demo");assert.equal(s.records.length,3);
 assert.match(C.observationText(s,"demo-01"),/^【合成演示/);assert.match(C.weeklyText(s,f,t),/^【合成演示/);
 assert.match(C.familyText(s,"C-01",f,t),/^【合成演示/);assert.match(C.makeCsv(s),/合成演示/);
});
test("date validation handles leap years and impossible calendar date",()=>{
 assert.equal(C.validDate("2024-02-29"),true);assert.equal(C.validDate("2026-02-29"),false);
 assert.equal(C.validDate("2026-13-01"),false);assert.equal(C.validDate("0000-01-01"),false);
});
test("week spans actual calendar boundaries",()=>assert.deepEqual(C.currentWeek(new Date(2026,11,29)),{from:f,to:t}));
test("facts mandatory and teacher review needed",()=>{
 assert.throws(()=>C.normalizeRecord({...record(),facts:" \n"}),/客观观察/);
 assert.throws(()=>C.normalizeRecord({...record(),reviewed:false}),/复核/);
});
test("no real-name fields; invalid alias rejected; unknown fields rejected",()=>{
 assert.throws(()=>C.normalizeRecord({...record(),alias:"某儿童"}),/代号/);
 assert.throws(()=>C.normalizeRecord({...record(),name:"SYNTHETIC"}),/格式/);
 assert.throws(()=>C.normalizeRecord({...record(),facts:"a".repeat(1001)}),/最多/);
});
test("optional facts separate from teacher interpretation",()=>{
 const r=C.normalizeRecord({...record(),context:"",reflection:"",support:""});
 assert.equal(r.context,"");assert.equal(r.reflection,"");assert.equal(r.support,"");
 const s=C.upsert(C.blankState(),r),text=C.observationText(s,r.id);
 assert.ok(text.includes("教师反思：\n\n"));assert.ok(text.includes("下一步支持：\n\n"));
 assert.equal(s.mode,"teacher");
});
test("update replaces by id without duplicating and remove shrinks list",()=>{
 const s=C.upsert(C.blankState(),record()),r=C.upsert(s,{...record(),facts:"updated"});
 assert.equal(r.records.length,1);assert.equal(r.records[0].facts,"updated");
 assert.equal(C.remove(r,"r-new").records.length,0);assert.throws(()=>C.remove(s,"absent"),/不存在/);
 assert.notEqual(s.records[0].facts,"updated");
});
test("500 record limit and upsert existing at limit",()=>{
 let s=C.blankState();for(let i=0;i<C.maxRecords;i++)s=C.upsert(s,{...record(),id:"r-"+i});
 assert.throws(()=>C.upsert(s,record()),/500/);assert.equal(C.upsert(s,{...record(),id:"r-0"}).records.length,500);
});
test("weekly summary only aggregates observed record counts, no aliases or source prose",()=>{
 const s=example(),value=C.weeklyText(s,f,t);
 assert.match(value,/3 条/);assert.match(value,/自主游戏：1/);assert.match(value,/已填写反思：2/);
 assert.ok(!value.includes("C-01"));assert.ok(!value.includes(s.records[0].facts));
 assert.ok(!value.includes(s.records[1].context));assert.ok(!value.includes(s.records[2].reflection));
});
test("weekly empty/out-of-range/unreasonable range never fabricates",()=>{
 const s=example();
 assert.throws(()=>C.weeklyText(s,"2026-01-01","2026-01-07"),/暂无/);
 assert.throws(()=>C.weeklyText(s,t,f),/日期/);
 assert.throws(()=>C.weeklyText(s,"2026-01-01","2026-03-01"),/31/);
});
test("family draft single alias, only allowed records, no internal notes or code",()=>{
 const s=example(),text=C.familyText(s,"C-01",f,t);
 assert.ok(text.includes(s.records[0].facts));assert.ok(text.includes(s.records[0].support));
 assert.ok(!text.includes(s.records[0].reflection));assert.ok(!text.includes(s.records[1].facts));
 assert.ok(!text.includes(s.records[2].facts));assert.ok(!text.includes("C-01"));
 assert.throws(()=>C.familyText(s,"C-01",t,t),/没有勾选/);
});
test("empty support stays absent in family draft",()=>{
 const s=example(),text=C.familyText(s,"C-02",f,t);
 assert.ok(!text.includes("下一步支持（老师填写）"));
});
test("backup round-trip exact and malformed/duplicate blocked",()=>{
 const state=example(); const restored=C.validateBackup(JSON.parse(JSON.stringify(state)));
 assert.deepEqual(restored,state);
 assert.throws(()=>C.validateBackup({...state,schema_version:2}),/格式/);
 assert.throws(()=>C.validateBackup({...state,mode:"bogus"}),/模式/);
 assert.throws(()=>C.validateBackup({...state,records:[state.records[0],state.records[0]]}),/重复/);
 assert.throws(()=>C.validateBackup({...state,records:[{...state.records[0],reviewed:false}]}),/复核/);
 assert.throws(()=>C.validateBackup(JSON.parse('{"schema_version":1,"mode":"teacher","mapping":{},"records":[],"__proto__":{}}')),/格式/);
});
test("mapping affects export headings but preserves semantic separation",()=>{
 let s=example();s.mapping=C.normalizeMapping({...s.mapping,facts:"过程事实",reflection:"教师回看"});
 assert.ok(C.observationText(s,"demo-01").includes("过程事实："));
 assert.ok(C.makeCsv(s).includes('"过程事实"'));
 assert.throws(()=>C.normalizeMapping({...s.mapping,alias:"教师回看"}),/重复/);
 assert.throws(()=>C.normalizeMapping({...s.mapping,alias:"记录编号"}),/重复/);
});
test("CSV quotes comma quote newline and preserves a UTF-8 BOM",()=>{
 const r={...record(),facts:'一句"话",下一行\n记录'},s=C.upsert(C.blankState(),r);
 const tx=C.makeCsv(s);
 assert.equal(tx.charCodeAt(0),65279);
 assert.ok(tx.includes('"一句""话"",下一行\n记录"')); 
});
test("CSV formula prefix neutralizes ASCII, leading whitespace, fullwidth and invisible prefix",()=>{
 assert.equal(C.csvCell("=1+1"),'"\'=1+1"');assert.equal(C.csvCell("  +1"),'"\'  +1"');
 assert.equal(C.csvCell("＠test"),'"\'＠test"');assert.equal(C.csvCell("\u200b=1"),'"\'\u200b=1"');
 assert.equal(C.csvCell("普通"),'"普通"');
});
test("data text is treated as string, not HTML",()=>{
 const raw="<img src=https://example.invalid/x onerror=alert(1)>";
 const s=C.upsert(C.blankState(),{...record(),facts:raw});
 assert.ok(C.observationText(s,record().id).includes(raw));
});

test("date/category/alias filtering narrows the visible rows without changing backup",()=>{
 const s=example(),before=JSON.stringify(s);
 assert.deepEqual(C.filteredRecords(s,{from:f,to:f,category:"自主游戏",alias:"c-01"}).map(r=>r.id),["demo-01"]);
 assert.deepEqual(C.filteredRecords(s,{from:t}).map(r=>r.id),["demo-03"]);
 assert.equal(C.filteredRecords(s,{to:f}).length,2);
 assert.equal(C.filteredRecords(s,{alias:"not"}).length,0);
 assert.equal(JSON.stringify(s),before);
});
test("invalid and impossible filter inputs fail without exposing rows",()=>{
 const s=example();
 assert.throws(()=>C.filteredRecords(s,{from:t,to:f}),/日期/);
 assert.throws(()=>C.filteredRecords(s,{from:"2026-02-29"}),/日期/);
 assert.throws(()=>C.filteredRecords(s,{category:"UNKNOWN"}),/活动类型/);
 assert.throws(()=>C.filteredRecords(s,{alias:"a".repeat(21)}),/20/);
});
test("review packet includes only manually selected raw facts, reflection and support in order",()=>{
 const s=example(),text=C.reviewPacketText(s,f,t,"",["demo-03","demo-01"]);
 assert.match(text,/^【合成演示/);assert.match(text,/内部教研 · 勿作为家园沟通稿/);
 assert.ok(text.indexOf("demo-01")<text.indexOf("demo-03"));
 for(const key of ["facts","reflection","support"]){assert.ok(text.includes(s.records[0][key]));assert.ok(text.includes(s.records[2][key]))}
 assert.ok(!text.includes(s.records[1].facts));assert.ok(!text.includes("C-02"));
 assert.ok(text.includes("空栏不表示问题"));assert.equal(C.validateBackup(s).schema_version,1);
});
test("review packet does not invent reflection/support when source fields are empty",()=>{
 const s=example(),text=C.reviewPacketText(s,f,t,"艺术探索",["demo-02"]);
 assert.ok(text.includes("反思（老师原文）：\n\n"));assert.ok(text.includes("下一步支持（老师原文）：\n\n"));
 assert.ok(!text.includes(s.records[0].facts));assert.ok(!text.includes("C-01"));
});
test("packet must be explicit, unique, within range and category, and no more than 20",()=>{
 const s=example();
 assert.throws(()=>C.reviewPacketText(s,f,t,"",[]),/1–20/);
 assert.throws(()=>C.reviewPacketText(s,f,t,"",["demo-01","demo-01"]),/重复/);
 assert.throws(()=>C.reviewPacketText(s,t,t,"",["demo-01"]),/范围/);
 assert.throws(()=>C.reviewPacketText(s,f,t,"艺术探索",["demo-01"]),/范围/);
 assert.throws(()=>C.reviewPacketText(s,f,t,"",Array.from({length:21},(_,i)=>"r-"+i)),/1–20/);
 assert.throws(()=>C.packetCandidates(s,"2026-01-01","2026-03-01",""),/31/);
});
test("new internal packet does not widen family disclosure or change the backup schema",()=>{
 const s=example(),packet=C.reviewPacketText(s,f,t,"",["demo-01","demo-03"]),family=C.familyText(s,"C-01",f,t);
 assert.ok(packet.includes(s.records[2].reflection));assert.ok(!family.includes(s.records[2].reflection));assert.ok(!family.includes(s.records[2].facts));
 assert.deepEqual(C.validateBackup(JSON.parse(JSON.stringify(s))),s);
});
test("individual internal observation drafts retain distinct source record IDs, family and weekly stay ID-free",()=>{
 const one={...record(),id:"synth-first",family:true},two={...one,id:"synth-second"};
 let s=C.upsert(C.blankState("demo"),one);s=C.upsert(s,two);
 const a=C.observationText(s,one.id),b=C.observationText(s,two.id);
 assert.notEqual(a,b);assert.ok(a.includes("记录编号（内部追溯）："));assert.ok(a.includes(one.id));
 assert.ok(!a.includes(two.id));assert.ok(b.includes(two.id));
 const family=C.familyText(s,one.alias,f,t),weekly=C.weeklyText(s,f,t);
 for(const t of [family,weekly])assert(!t.includes(one.id)&&!t.includes(two.id));
});
test("repeated export names gain a session suffix and increasing sequence, preserve extension and no record data",()=>{
 const a=C.uniqueExportName("内部-观察记录-2026-12-29.txt","0123456789abcdef",1);
 const b=C.uniqueExportName("内部-观察记录-2026-12-29.txt","0123456789abcdef",2);
 assert.notEqual(a,b);assert(a.endsWith("-1.txt"));assert(b.endsWith("-2.txt"));
 const e=C.uniqueExportName("一页幼记-加密备份.yyjenc","0123456789abcdef",3);
 assert.equal(e,"一页幼记-加密备份-0123456789abcdef-3.yyjenc");
 assert.throws(()=>C.uniqueExportName("../bad.txt","0123456789abcdef",1),/文件名/);
 assert.throws(()=>C.uniqueExportName("bad\\nested.txt","0123456789abcdef",1),/文件名/);
 assert.throws(()=>C.uniqueExportName("bad\u0000.txt","0123456789abcdef",1),/文件名/);
 assert.throws(()=>C.uniqueExportName("bad.exe","0123456789abcdef",1),/类型/);
 assert.throws(()=>C.uniqueExportName("good.txt","../bad",1),/编号/);
 assert.throws(()=>C.uniqueExportName("good.txt","0123456789abcdef",0),/编号/);
});

test("malformed escaped Unicode in imported free text or headings is rejected, valid astral characters round-trip",()=>{
 const original=example(),badChars=["\uD800","\uDC00","a\uD800x","a\uDC00x"];
 for(const ch of badChars){
  for(const key of ["context","facts","reflection","support"]){
   const state=example();state.records[0][key]="Synthetic "+ch;
   assert.throws(()=>C.validateBackup(JSON.parse(JSON.stringify(state))),/无效 Unicode/);
  }
  const state=example();state.mapping.facts="合成"+ch;
  assert.throws(()=>C.validateBackup(JSON.parse(JSON.stringify(state))),/无效 Unicode/);
 }
 const state=example(),valid="Synthetic \u{1F642} \u{20BB7} e\u0301";
 state.records[0].facts=valid;state.mapping.facts="事实 \u{1F642}";
 const restored=C.validateBackup(JSON.parse(JSON.stringify(state)));
 assert.deepEqual(restored,state);assert.equal(restored.records[0].facts,valid);
 for(const text of [C.observationText(restored,"demo-01"),C.makeCsv(restored),C.familyText(restored,"C-01",f,t)]){
  assert(text.includes(valid));
  assert.equal(new TextDecoder("utf-8",{ignoreBOM:true}).decode(new TextEncoder().encode(text)),text);
 }
 assert.deepEqual(original,example());
});
