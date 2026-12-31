# 隐私与适用边界 / Privacy and limits

## 中文

这是没有后端、账号、遥测、AI API 或自动同步功能的离线文件。运行源代码不调用网络或浏览器长期存储 API；内容安全策略限制连接、外部资源和表单提交。当前浏览器页面仅在进程内存持有会话。浏览器及操作系统自身可能保存缓存、恢复页、剪贴板、临时文件或打印历史，工具不能控制这些行为。修改源代码或添加浏览器扩展也会改变安全属性。

**输入限制**：只采用必要且经过人工脱敏的文字及临时代号，不填写真实姓名、拼音姓名、照片、音视频、身份证、联系方式、地址、疾病/诊疗、家庭身份及其他可识别或敏感细节。代号不能保证匿名，客观事实本身也可能导致再识别。应用无法自动识别所有私人信息，因此教师的复核只是人为流程提醒，并不是自动脱敏或安全保证。

**真实使用条件**：中国《个人信息保护法》将不满十四周岁未成年人的个人信息列为敏感个人信息，并要求监护人同意及专门处理规则等保护措施（[第28–31条及相关规定，中央网信办](https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm)）。园所须根据所在地和具体用途核实适用的权限、合法依据、同意、最小必要、保留期限和安全评估要求；未经园所许可、保护措施和必要授权，请只使用完全虚构的演示数据。本项目不提供法律意见、合规认证、自动同意管理、访问控制或机构保密系统。

**导出与剪贴板**：旧明文 JSON、CSV、TXT 及浏览器生成的 PDF 都是明文。v0.3 新增可选口令加密备份，且仅该 .yyjenc 文件的记录内容受加密保护；当前会话与其他导出不是密文。CSV 及备份包含代号和自由文本；即使周汇总省略这些内容，也不能保证小样本场景无法识别人。手动导出前须核对用途、存放位置与对象。不要将备份、真实记录、包含这些信息的截图、日志或剪贴板数据发给维护者。只在园所授权的加密设备或受保护目录中保存。打印时浏览器可能允许使用联网打印设备，请自行选择合适的本地目的地。复制后清理系统剪贴板。

**口令加密备份（v0.3）**：仅用于减轻一个持有备份文件但未知口令的人直接读取或未授权篡改内容的风险。使用浏览器 Web Crypto，应用代码不保存口令；密码框在提交或取消时清空。但弱/重复口令、被攻陷设备、恶意扩展、系统内存/缓存、截屏、浏览器密码管理、文件大小、其它明文导出、口令与文件同处均是剩余风险。无法恢复遗忘口令；请按园所安全流程保存备份与独立口令，并先用合成数据练习恢复。不要把真实加密备份或口令交给维护者。加密并不自动等于合法合规、匿名或安全擦除。

**删除与恢复**：删除单条、清空会话或关闭页面不会清除已经下载、打印、复制、备份或存入其他系统的资料，也不是安全擦除。恢复文件会替换当前会话，先保存必要备份并确认文件来源。对于权限不明、过期或意外泄露的资料，应按园所流程处理。本工具不接收、删除或恢复远程数据。

**内部教研回顾（v0.2）**：仅把老师手动勾选的范围内记录汇编，保留代号、编号、原文和内部反思/下一步支持。属于可能可识别的内部明文，严禁当作家园沟通稿或公开案例。工具明确标注用途，仍需老师人工复核；它无法防止所有误用。日期/活动/代号筛选只改变列表视图；JSON/CSV 仍包含全部当前会话。不要在同一会话混用不同班级的代号。

**家园沟通**：只有教师勾选允许沟通的记录才可生成所选单一代号的草稿；不包含其他代号的记录或内部反思。自由文本仍可能提到其他人，须人工审核并删去不适合的信息。工具没有收件人字段或自动发送功能。教师负责判断合法适当的沟通内容和接收者。

**适用范围**：仅支持老师真实的观察与后续改进，不替代正式保教评估、诊疗、个性化测验、法定记录或教师判断。没有未成年人账号、儿童排名、自动评价或监控。首版 session memory-only 模型不适合多教师共享或需要集中权限审计、机构云同步的场景。

## English

The application is a standalone HTML file with no backend, login, analytics, model API or sync. Its code uses in-memory session data, not persistent browser storage, and a restrictive Content Security Policy. Browsers, operating systems, printers, extensions and modified copies are outside that boundary.

Use only necessary text and codes that have been manually de-identified. Do not enter names, images, recordings, IDs, contact or family data, health/diagnostic information, or any identifying/sensitive information. Codes and free text may still identify children; this is not an anonymization service. User-in-the-loop checkboxes are reminders, not proof of consent or compliance. Obtain institution approval and applicable authorizations, protect the device, and use synthetic examples otherwise. Local processing alone is not legal compliance.

Plaintext JSON/CSV/TXT, print and clipboard copies are unencrypted; the optional v0.3 encrypted .yyjenc backup protects only its authenticated ciphertext; never upload real records or backups for maintenance/support. Print is delegated to the user's browser. Clearing records, closing a tab or restoring another file cannot remove prior exports or guarantee secure erasure. One child's draft can be generated only from the selected code's opted-in records; internal reflection is excluded. Free text is not automatically redacted. There is no recipient input or send action. v0.2 internal review packets contain selected codes, record IDs, free text and internal reflection; they are not family drafts. List filters do not redact full JSON or CSV exports. Keep distinct authorized class scopes in separate sessions/backups; no multi-class identity management is provided.

This is not an official educational assessment, diagnostic, records-compliance, or permission-managed system. The maintenance workflow does not collect classroom data.
