const assert=require("node:assert/strict");
const {test}=require("node:test");
const C=require("../src/core.js");
const E=require("../src/encrypted-backup.js");
// Deliberately fake test-only passphrase; never use it in an actual backup.
const pass="synthetic-test only river cloud fox";
const demo=()=>C.exampleState(new Date(2026,11,29));
function altered(data){const bytes=Buffer.from(data,"base64");bytes[3]^=1;return bytes.toString("base64")}
test("native authenticated encryption round-trip and no clear data or passphrase in envelope",async()=>{
 assert.equal(E.available(),true);
 const state=demo(),envelope=await E.sealBackup(state,pass);
 assert.equal(envelope.kdf,"PBKDF2-HMAC-SHA256");assert.equal(envelope.iterations,600000);
 assert.equal(envelope.cipher,"AES-256-GCM");
 const asText=JSON.stringify(envelope);
 for(const v of [state.records[0].facts,state.records[0].alias,pass,"schema_version","records","reviewed","demo-01"])assert.ok(!asText.includes(v));
 assert.deepEqual(await E.openBackup(envelope,pass),state);assert.equal(C.validateBackup(state).schema_version,1);
});
test("same plaintext and password get independent random salt and IV",async()=>{
 const s=demo(),one=await E.sealBackup(s,pass),two=await E.sealBackup(s,pass);
 assert.notEqual(one.salt,two.salt);assert.notEqual(one.iv,two.iv);assert.notEqual(one.ciphertext,two.ciphertext);
});
test("wrong passphrase, tampered ciphertext, salt and IV fail authentication",async()=>{
 const env=await E.sealBackup(demo(),pass);
 await assert.rejects(()=>E.openBackup(env,pass+" "),/错误.*损坏/);
 await assert.rejects(()=>E.openBackup({...env,ciphertext:altered(env.ciphertext)},pass),/错误.*损坏/);
 await assert.rejects(()=>E.openBackup({...env,salt:altered(env.salt)},pass),/错误.*损坏/);
 await assert.rejects(()=>E.openBackup({...env,iv:altered(env.iv)},pass),/错误.*损坏/);
});
test("untrusted envelope cannot request expensive KDF, different algorithms or unknown fields",async()=>{
 const env=await E.sealBackup(demo(),pass);
 for(const change of [{version:2},{iterations:2147483647},{kdf:"SHA-1"},{cipher:"AES-CBC"},{unknown:"x"}])
  assert.throws(()=>E.validateEnvelope({...env,...change}),/格式.*参数/);
 assert.throws(()=>E.validateEnvelope({...env,salt:"AAAA"}),/编码.*大小/);
 assert.throws(()=>E.validateEnvelope({...env,iv:"!@#%"}),/编码.*大小/);
 assert.throws(()=>E.validateEnvelope({...env,ciphertext:"A".repeat(E.maxEnvelopeBytes+100)}),/编码.*大小/);
});
test("passphrase exactly preserved, weak length limits and malformed Unicode or whitespace rejected",()=>{
 assert.throws(()=>E.validPassphrase("too-short"),/16–128/);
 assert.throws(()=>E.validPassphrase(" ".repeat(20)),/16–128/);
 assert.throws(()=>E.validPassphrase("x".repeat(129)),/16–128/);
 assert.throws(()=>E.validPassphrase("x".repeat(20)+"\ud800"),/16–128/);
 assert.equal(E.validPassphrase(pass+" "),pass+" ");
});
test("strictly validated data, empty notebook and custom headings round-trip",async()=>{
 const blank=C.blankState(),envelope=await E.sealBackup(blank,pass);
 assert.deepEqual(await E.openBackup(envelope,pass),blank);
 const s=demo();s.mapping=C.normalizeMapping({...s.mapping,facts:"合成表头"});
 assert.deepEqual(await E.openBackup(await E.sealBackup(s,pass),pass),s);
 await assert.rejects(()=>E.sealBackup({...s,records:[{...s.records[0],reviewed:false}]},pass),/复核/);
});
test("envelope interoperates with independent Node crypto PBKDF2 and AES-GCM implementation",async()=>{
 const native=require("node:crypto"),s=demo(),env=await E.sealBackup(s,pass);
 const bytes=Buffer.from(env.ciphertext,"base64"),tag=bytes.subarray(bytes.length-16),body=bytes.subarray(0,bytes.length-16);
 const key=native.pbkdf2Sync(Buffer.from(pass,"utf8"),Buffer.from(env.salt,"base64"),env.iterations,32,"sha256");
 try{
  const decipher=native.createDecipheriv("aes-256-gcm",key,Buffer.from(env.iv,"base64"),{authTagLength:16});
  decipher.setAAD(Buffer.from("yiye-youji-encrypted-backup/v1|PBKDF2-HMAC-SHA256:600000|AES-256-GCM|tag:128","utf8"));
  decipher.setAuthTag(tag);
  const restored=JSON.parse(Buffer.concat([decipher.update(body),decipher.final()]).toString("utf8"));
  assert.deepEqual(restored,s);
 }finally{key.fill(0)}
});

test("authenticated but malformed Unicode backup is rejected without changing the caller's records",async()=>{
 const native=require("node:crypto"),state=demo();
 const malformed=demo();malformed.records[0].facts="Synthetic \uD800";
 await assert.rejects(()=>E.sealBackup(malformed,pass),/无效 Unicode/);
 const env=await E.sealBackup(state,pass),salt=native.randomBytes(16),iv=native.randomBytes(12);
 const key=native.pbkdf2Sync(Buffer.from(pass,"utf8"),salt,env.iterations,32,"sha256");
 try{
  const cipher=native.createCipheriv("aes-256-gcm",key,iv,{authTagLength:16});
  cipher.setAAD(Buffer.from("yiye-youji-encrypted-backup/v1|PBKDF2-HMAC-SHA256:600000|AES-256-GCM|tag:128","utf8"));
  const ciphertext=Buffer.concat([cipher.update(JSON.stringify(malformed),"utf8"),cipher.final(),cipher.getAuthTag()]);
  const malformedEnvelope={...env,salt:salt.toString("base64"),iv:iv.toString("base64"),ciphertext:ciphertext.toString("base64")};
  await assert.rejects(()=>E.openBackup(malformedEnvelope,pass),/解密内容不是有效观察备份/);
 }finally{key.fill(0)}
 assert.deepEqual(state,demo());
 const valid=demo();valid.records[0].facts="Synthetic \u{1F642} \u{20BB7}";
 assert.deepEqual(await E.openBackup(await E.sealBackup(valid,pass),pass),valid);
});
