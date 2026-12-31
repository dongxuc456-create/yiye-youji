/* Copyright (c) 2026 dongxuc456-create — MIT. Platform Web Crypto authenticated backups. */
(function(host){
    "use strict";
    const C=typeof module!=="undefined"&&module.exports?require("./core.js"):host.NotebookCore;
    const format="yiye-youji-encrypted-backup", envelopeVersion=1;
    const kdf="PBKDF2-HMAC-SHA256", cipher="AES-256-GCM", iterations=600000;
    const maxEnvelopeBytes=Math.ceil((C.maxBackupBytes+16)/3)*4+2048;
    const keys=["format","version","kdf","iterations","cipher","salt","iv","ciphertext"];
    const invalidBase64=/[^A-Za-z0-9+/=]/;
    const encoder=new TextEncoder();
    // Fixed protocol context; envelope algorithms and iteration count are exact, not attacker-selected.
    const aad=encoder.encode("yiye-youji-encrypted-backup/v1|PBKDF2-HMAC-SHA256:600000|AES-256-GCM|tag:128");
    function available(){
        return Boolean(host.crypto&&host.crypto.subtle&&typeof host.crypto.getRandomValues==="function"&&typeof host.btoa==="function"&&typeof host.atob==="function");
    }
    function requireCrypto(){if(!available())throw new Error("此浏览器或文件打开方式不支持本地加密。不会自动降级为明文。")}
    function b64(bytes){
        let binary="";
        for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
        return host.btoa(binary);
    }
    function bytesFromB64(value,max,exact){
        if(typeof value!=="string"||!value||value.length>Math.ceil(max/3)*4||value.length%4!==0||invalidBase64.test(value))throw new Error("加密备份编码或大小无效。");
        let binary;
        try{binary=host.atob(value)}catch(_error){throw new Error("加密备份编码无效。")}
        const bytes=Uint8Array.from(binary,x=>x.charCodeAt(0));
        if(bytes.length>max||(exact!==undefined&&bytes.length!==exact)||b64(bytes)!==value)throw new Error("加密备份编码或大小无效。");
        return bytes;
    }
    function validPassphrase(value){
        if(typeof value!=="string"||value.length>256||Array.from(value).length<16||Array.from(value).length>128||!value.trim()||Array.from(value).some(ch=>ch.length===1&&ch.charCodeAt(0)>=0xD800&&ch.charCodeAt(0)<=0xDFFF))
            throw new Error("请输入16–128个字符的独立长口令（建议随机词组；不要使用账号密码）。");
        return value; // exact UTF-8 bytes, no normalization or trimming.
    }
    function isEncryptedBackup(value){return !!value&&typeof value==="object"&&value.format===format}
    function validateEnvelope(value){
        if(!value||typeof value!=="object"||Array.isArray(value)||Object.keys(value).length!==keys.length||!keys.every(x=>Object.hasOwn(value,x))
            ||value.format!==format||value.version!==envelopeVersion||value.kdf!==kdf||value.iterations!==iterations||value.cipher!==cipher)
            throw new Error("不支持的加密备份格式或参数。");
        const salt=bytesFromB64(value.salt,16,16),iv=bytesFromB64(value.iv,12,12);
        const ciphertext=bytesFromB64(value.ciphertext,C.maxBackupBytes+16);
        if(ciphertext.length<=16)throw new Error("加密备份内容过短。");
        return {salt,iv,ciphertext};
    }
    async function derive(passphrase,salt,usage){
        requireCrypto();
        // Password bytes are cleared after the key import; JS/runtime strings and memory cannot be securely erased.
        const bytes=encoder.encode(validPassphrase(passphrase));
        let material;
        try{material=await host.crypto.subtle.importKey("raw",bytes,"PBKDF2",false,["deriveKey"])}
        finally{bytes.fill(0)}
        return host.crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations},material,{name:"AES-GCM",length:256},false,[usage]);
    }
    async function sealBackup(state,passphrase){
        requireCrypto();
        validPassphrase(passphrase);
        const plaintext=encoder.encode(JSON.stringify(C.validateBackup(state)));
        if(plaintext.length>C.maxBackupBytes){plaintext.fill(0);throw new Error("备份超过6 MiB，请先减少记录数量。")}
        const salt=host.crypto.getRandomValues(new Uint8Array(16)),iv=host.crypto.getRandomValues(new Uint8Array(12));
        try{
            const key=await derive(passphrase,salt,"encrypt");
            const encrypted=new Uint8Array(await host.crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:aad,tagLength:128},key,plaintext));
            return {format,version:envelopeVersion,kdf,iterations,cipher,salt:b64(salt),iv:b64(iv),ciphertext:b64(encrypted)};
        }finally{plaintext.fill(0)}
    }
    async function openBackup(envelope,passphrase){
        requireCrypto();
        validPassphrase(passphrase);
        const {salt,iv,ciphertext}=validateEnvelope(envelope);
        const key=await derive(passphrase,salt,"decrypt");
        let plaintext;
        try{plaintext=new Uint8Array(await host.crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:aad,tagLength:128},key,ciphertext))}
        catch(_error){throw new Error("口令错误、加密备份已损坏或不兼容；当前记录未改变。")}
        try{
            if(plaintext.length>C.maxBackupBytes)throw new Error("备份内容超过限制。");
            const parsed=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(plaintext));
            return C.validateBackup(parsed);
        }catch(_error){throw new Error("解密内容不是有效观察备份；当前记录未改变。")}
        finally{plaintext.fill(0)}
    }
    const api=Object.freeze({available,maxEnvelopeBytes,format,iterations,validPassphrase,isEncryptedBackup,validateEnvelope,sealBackup,openBackup});
    if(typeof module!=="undefined"&&module.exports)module.exports=api;
    else host.NotebookEncryptedBackup=api;
})(typeof globalThis!=="undefined"?globalThis:this);
