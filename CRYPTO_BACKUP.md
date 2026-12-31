# 口令加密备份 / Encrypted backup format v1

本功能降低持有备份文件但未知口令的人直接读取或未察觉篡改的风险；它不是加密数据库、认证系统、匿名化、法规认证或专业安全审计。不要在真实业务中依赖尚未获机构批准的原型。先用合成素材练习加密、保管口令、验证、恢复。

## 使用步骤
1. 在允许的设备上打开独立 HTML，选择备份与设置→生成加密备份。输入两次16–128字符独立口令（建议随机词组；长度不代表强度，别用账号密码）。
2. 选择保存地点，实际确认下载完成。应用仅能确认发起下载，不能证明设备保存成功。加密格式扩展名 .yyjenc，本质为明确版本的 JSON 密文信封。旧明文 JSON 入口继续保留但有明文警告，不会自动降级。
3. 重新选择文件，输入原口令并选择检查文件（不恢复）。验证成功仅表示解密、认证与记录结构通过，当前会话不替换。独立妥善保管口令；没有找回功能。
4. 确认必要备份后选择解密并恢复；有效结构及人工确认之后才替换当前会话。取消、错误口令、篡改或不兼容无替换。

## 公开格式和实现约束
UTF-8 JSON object，严格8个字段：format、version、kdf、iterations、cipher、salt、iv、ciphertext。固定 format 为 yiye-youji-encrypted-backup，version=1，kdf=PBKDF2-HMAC-SHA256、iterations=600000、cipher=AES-256-GCM。拒绝未知字段、参数及长度，密文附带16字节认证标签。每次生成用浏览器 CSPRNG 产生独立随机16字节salt、12字节IV，标准 Base64 保存。对通过核心严格校验的 schema_version=1 JSON 进行 UTF-8 编码，不超过6 MiB；绑定固定 UTF-8 AAD 文本：

    yiye-youji-encrypted-backup/v1|PBKDF2-HMAC-SHA256:600000|AES-256-GCM|tag:128

由原始口令的精确 UTF-8 字节（不修剪、不规范化）通过浏览器 Web Crypto PBKDF2-HMAC-SHA256 派生AES-256密钥；不可从 WebCrypto API 导出该密钥。用 AES-GCM 加密上述明文，标准128位 tag 附在密文末尾后整体 Base64。解密时验证标签，再严格解码和校验 JSON；不用自制密码算法，不接受信封自选计算成本。独立 Node.js crypto 互操作测试见 tests/encrypted-backup.test.cjs。存疑时使用已核验实现，不自己设计密码协议。

## 风险与未验证
文件名通用；v0.3.2 增加仅本页的随机后缀和递增序号以降低重复下载名称碰撞，不包含身份、模式或日期，不用于追踪。密文长度、文件系统时间等元数据仍可泄露概略信息。弱口令可被离线猜测，遗忘口令不可恢复。仅文件加密；打开的会话、明文 JSON、CSV、TXT、剪贴板及打印不受保护。设备、被修改的HTML、浏览器扩展、系统缓存/内存/打印与密码管理不在本应用边界内。应用主动清空口令输入与可控字节数组，不宣称内存安全擦除。依赖 Web Crypto 的安全上下文；只在实际测试的 Chrome file:// 环境证实，其他设备/浏览器不可假定。无 Web Crypto 时不能自动退回明文。不要将真实备份、口令或截图发送维护者。园所必须独立完成授权、数据治理与安全审查。

## 支持本次设计的公开材料
- [中国个人信息保护法（2021）](https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm)：第28、31、51条关于未成年人敏感信息、许可与适当保护措施，为数据最小化、防泄露和安全存储提供设计动机；不据此宣称任何应用合规。
- [OWASP Cryptographic Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html)：选用成熟认证加密和安全随机性。
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)：PBKDF2-HMAC-SHA256 600,000 的建议作为仅有浏览器原生API时的保守成本参考，不等同于独立密码安全评审，也未宣称 FIPS 认证。
- [NIST SP 800-132](https://csrc.nist.gov/pubs/sp/800/132/final) 关于存储应用从口令派生密钥；[MDN SubtleCrypto deriveKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey)、[PBKDF2 参数](https://developer.mozilla.org/en-US/docs/Web/API/Pbkdf2Params)、[W3C Secure Contexts](https://www.w3.org/TR/secure-contexts/) 提供平台机制和安全上下文边界。
