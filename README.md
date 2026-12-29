# 一页幼记 · 幼师减负助手

**一份真实观察，三种材料复用。** 这是一款中文、免账号、可离线打开的开源观察记录原型。老师只记录一次，随后可整理为内部观察记录、班级周汇总、单一代号的家园沟通草稿。事实始终来自老师输入，反思和下一步支持分开填写；不会用 AI 代写事实、自动评价儿童或替老师联系家长。

[English](README.en.md) · [隐私与适用边界](PRIVACY.md) · [贡献指南](CONTRIBUTING.md) · [维护者指南](MAINTAINERS.md)

## 适用对象与使用前提

面向幼儿园教师和有类似手工观察文书需求的学前教育工作者。**首版尚未经过一线教师实际试用、园所隐私合规审查或全国性工作量研究，不能承诺节省多少时间，也不是官方评估系统。** 推荐先用合成演示熟悉功能。真实使用必须由园所许可，并遵循适用的个人信息保护规则；请勿输入儿童姓名、肖像、健康诊疗、家庭身份、联系方式等信息。即便只有代号，仍可能与个人关联，不等于匿名。

## 立即试用（无需安装）

1. 解压发布包，使用现代 Chrome、Edge 或其他支持 JavaScript 的浏览器打开项目根目录的 `index.html`。一个文件即可离线运行；不需要账号、API、服务器、npm 或 Python。
2. 点击“载入合成演示”，查看 3 条完全虚构的活动观察。也可以从空白会话开始，只输入匿名合成示例或经许可的最少脱敏记录。
3. 写日期、临时代号和活动类型；分别填写自己见到的事实、可选反思和后续支持。确认后保存到本次会话。家园沟通选项默认未勾选，按记录手工选择。
4. 在“复用生成”选择用途并生成草稿。可以自由编辑，然后勾选“已核对”才可复制、下载或调用浏览器打印。草稿编辑不会自动改变源观察；要修改源观察请返回记录编辑。
5. 在“备份与设置”导出 JSON，并亲自确认保存成功。下一次用“恢复备份”载入此 JSON（替换当前会话，不合并）。**刷新、关闭页面或设备故障会丢失未备份内容。**

手机上的具体文件查看器不一定允许运行 JavaScript；若手机仅显示 HTML 预览而按钮无响应，请在支持本地 HTML 的现代浏览器使用，或使用电脑打开。首版没有 iOS/Android 原生 App，也没有已验证的实体手机兼容性承诺。

### Windows / Linux 启动

Windows：在解压目录双击 `index.html`（若默认应用不支持 JavaScript，右键选择已安装的 Chrome/Edge）。PowerShell 也可在目录运行：

~~~powershell
Start-Process -FilePath (Resolve-Path .\index.html).Path
~~~

Linux 桌面：用文件管理器双击 `index.html`，或在安装了支持 JavaScript 的浏览器的桌面环境运行：

~~~bash
xdg-open "$PWD/index.html"
~~~

先按「加载合成示例」。两个平台均不需登录、启动服务器、安装 Node/Python 或提供 API Key。测试不是使用前提；真实记录需先取得园所批准及必要授权。

## 实机界面（合成演示）

以下图片来自本版在真实系统 Chrome 的隔离浏览器实测，不是原型绘图。

![桌面观察工作台：合成演示](docs/demo-desktop.png)

![移动视口的可编辑复核草稿：合成演示](docs/demo-mobile-draft.png)

## 三条可复用路径

| 用途 | 实际采用的内容 | 刻意不做 |
| --- | --- | --- |
| 内部观察记录 | 单条原始观察，含事实、老师自己填的反思和下次支持；未知保持空白 | 自动补写、生成儿童发展评价 |
| 班级观察周汇总 | 所选日期内记录数量、活动类型分布、已有反思及支持的记录数量；留空给老师归纳 | 不带代号与原文；不排名，不推断能力，不把记录数量解释为覆盖率 |
| 家园沟通草稿 | 单一选中的代号、所选日期且明确允许沟通的记录；事实与老师填写的下一步支持 | 不带内部反思，不合并其他代号，不自动发送；必须人工检查自由文本和真实收件人 |

## 数据保存及格式

- 当前会话只保存在页面内存，应用不访问 localStorage、IndexedDB 或后端数据库。
- **JSON**：完整工作备份，可恢复；严格校验结构、日期、字段、编号与复核状态。最多 500 条、6 MiB，不接受未知字段或旧版本。导入有效文件前需确认；无效/取消导入不应替换原数据。
- **CSV**：UTF-8 BOM、CRLF、双引号正确转义；可在支持 UTF-8 CSV 的表格软件打开。防公式注入对公式式单元格加英文单引号，属于刻意改变该导出单元格。原始 JSON 内容不因此改变。含代号和原始观察的 CSV 仅供授权内部使用。没有 XLSX 伪装。
- **TXT**：UTF-8、可编辑的真实纯文本草稿。没有 DOCX 伪装。打印 / 浏览器另存 PDF 通过本机浏览器打印功能完成；本应用不直接生成 PDF，设备、浏览器或打印服务决定实际输出。
- 表头可由园所名称映射，仅改变内部观察文稿和 CSV 的显示名，不能改变字段语义。
- “清空本次会话”或删除记录不会删除已导出的文件，也不是安全擦除。使用机构授权、受保护的设备与目录，严禁把备份提交到 GitHub issues、公共链接或个人社交平台。请阅读 [PRIVACY.md](PRIVACY.md)。

## 为什么做这个小工具？

在线电子学习档案平台（如 [Learning Journals](https://learningjournals.co.uk/products/learning-journals/) 与 [Tapestry](https://tapestry.info/features/online-learning-journals/)）已经提供丰富的观察、档案与家长协作功能。这不是对它们的复制，也不替代园所统一采购的系统。一页幼记的范围更窄：中文、无需登录、零服务端、只做一次输入的确定性文字复用、让家园交流始终由老师手工复核。

政策和工作量研究的设计启发：

- [教育部《幼儿园保育教育质量评估指南》（2022）](https://www.moe.gov.cn/srcsite/A06/s3327/202202/t20220214_599198.html) 重在过程与自然观察，并要求统筹评估、减少重复负担；本工具不生产用于应付检查的虚构材料。
- [教育部答记者问（2022）](https://www.moe.gov.cn/jyb_xwfb/s271/202202/t20220215_599297.html)：重视真实师幼互动，反对专门测查儿童能力用于园所质量评估。
- [西交利物浦大学关于幼师非教学工作与文书负担的研究报道](https://www.xjtlu.edu.cn/zh/news/2026/09/yanjiujieshiyouerjiaoshiyinxinglaodong)：单机构的小规模研究提示了重复文书痛点，不代表所有地区或人员的负担水平。
- [OECD TALIS Starting Strong 2024：学前工作人员时间使用](https://www.oecd.org/en/publications/results-from-talis-starting-strong-2024_20af08c0-en/full-report/staff-practices-with-children-and-time-use-in-early-childhood-education-and-care-settings_b593b971.html)：提供多国学前工作人员时间使用的调查背景，不能据此声称本工具的减负成效。

## 开发、测试与维护

核心 JavaScript、界面和样式分别在 `src/`，生成的自包含 HTML 已放在根目录：

```bash
python scripts/build.py
python scripts/build.py --check
node --test tests/core.test.cjs
```

单元测试只需要 Node.js（建议 Node 20+）。端到端浏览器测试是**开发依赖**，不是应用依赖：

```bash
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python tests/browser_test.py
```

已安装兼容 Chromium 时，可通过环境变量 `CHROMIUM_PATH` 指定 Playwright 使用的 Chromium 可执行文件。测试只启动隔离的本地页面，使用合成资料、离线浏览器上下文，覆盖桌面和移动视口、实际下载、导入、隐私和错误注入；不会访问用户正常浏览器会话。当前实测状态与局限见 [VALIDATION.md](VALIDATION.md)。GitHub Actions 配置为公开仓库的后续真实 CI 准备，不宣称未实际运行的远端 CI 已通过。

维护者计划优先接受可复现的真实工作流问题、易用性和隐私改进；不鼓励额外填表或非必要的儿童数据。欢迎仅用虚构示例的反馈和贡献。[CONTRIBUTING.md](CONTRIBUTING.md)

许可证：MIT（见 [LICENSE](LICENSE)）。项目名称“一页幼记”是 v0.1 的工作名，不表示与任何教育机构或其他服务相关联。
