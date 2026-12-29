# Validation status / 首版验证记录

版本 0.1.0 技术候选 / 2026-12-29。只使用合成记录，未接触真实儿童、园所或家庭资料。

## 已实际验证

- Linux Python 3.12.16 / Node 24.24.0 执行确定性 HTML 构建、18项核心单测全通过；随后本地 Windows Python 3.11.9 / Node 24.21.0 复验最终源码、确定性构建及18项核心单测，全部通过。
- 初次云端浏览器测试阻塞：包装器指向缺失 Chromium 实体，Playwright 无浏览器缓存；官方下载安装请求返回 403 并停止，未绕过保护。改用授权本地已有的系统 Chrome 162.0.8222.0，在新隔离临时 profile 中执行实际本地 HTML 测试，未使用个人 Chrome profile、现有浏览器窗口、账号或真实数据。
- 最终独立 CDP 浏览器测试脚本：使用 Node 24 内置 WebSocket，仅连接临时启动的测试 Chrome 的 loopback DevTools socket；离线、阻断外部 HTTP(S)/WS、只打开自建 file:// 页面。实际测试桌面 1280×900、移动模拟 390×844。
- 实测：新增/编辑（重新复核）/删除观察，3种确定性草稿，家园草稿不跨代号/不包含未选记录及内部反思，周汇总省略代号和原文，草稿变更取消复核，实际 TXT/CSV/JSON 下载及内容核验（CSV UTF-8 BOM/引号/公式 guard），有效/无效/取消导入，自定义表头，合成恶意 HTML 字符串按文字显示无执行，刷新后空白且未留 localStorage/sessionStorage，应用页面 HTTP(S)/WS 请求0、未捕获页面异常0、桌面/移动无横向溢出。实际调用打印入口并用打印媒体 CSS 验证内容和清空效果，打印调用被测试脚本拦截，不打开实体打印机；系统剪贴板未读取或写入。
- 实际屏幕截图：docs/demo-desktop.png、demo-reuse.png、demo-mobile.png、demo-mobile-draft.png、demo-mobile-backup.png。全部合成演示。根据移动实测压缩了顶部信息、保留可展开隐私提醒、移动切页滚至工作区；修正重复显示的隐藏导入控件和旧状态栏遮挡后，再完整通过同一测试。
- 静态安全审查：运行源不包含 fetch/XHR/WebSocket/Beacon 等网络接口、不使用浏览器长期存储、不将记录插入 innerHTML；CSP 明确禁用外部连接与资源。用户数据，仅作为文字和显式下载内容处理。此为范围有限的技术检查，不是安全认证。

实际日志：NODE_TEST_RESULTS.txt、BROWSER_TEST_RESULTS.txt。

## 复现

python scripts/build.py --check
node --test tests/core.test.cjs

若本机已安装正常的 Chrome/Chromium，可运行无第三方 Node 依赖的测试（Node 22+；如路径不是默认位置，用 CHROME_PATH 指定，脚本使用全新的临时测试 profile，仅合成数据，并保留合成截图）：

node tests/chromium_offline_test.cjs

另一条可在正常环境/未来CI运行的 Playwright 测试脚本也已附上。未声称远端 GitHub Actions、Playwright 版本或其他浏览器已经实测通过；目前实际浏览器测试是本机系统 Chrome 的独立路径。

## 仍未验证 / 限制

没有一线教师真实课堂试用或可证实的减负时间，未验证实体移动设备、Safari/其他浏览器、外设打印机、系统剪贴板权限或机构合规。属于可试用的初版软件，并非证明适合真实儿童记录的正式产品。不得用于虚构评价材料、替代专业判断或未经授权处理个人信息。项目尚未发布到GitHub或取得任何社区采用证据。

## 发布前独立复核 / Pre-publication recheck

- 原候选 28 项 ZIP 全部 CRC 正常，源文件保持不变；新增公开维护文档、issue 表单与 CI 路径，没有改变 HTML 或应用代码。
- Windows Python 3.11.9、Node 24.21.0 对公开树重新执行构建一致性检查及 18 项单元测试，全部通过；系统 Chrome 162.0.8222.0 隔离测试再次通过，应用目标页 HTTP(S)/WS 请求与未捕获异常均为 0。未访问普通用户浏览器或系统剪贴板；打印交接测试不等于实体打印。
- GitHub Actions 改为以 Node 24 执行真实离线 CDP 测试路径，使用开发测试依赖准备 Chromium；远程运行尚待验证，不能视为已通过。Python Playwright 测试另附，未执行验证。
- 经文本检查和合成演示图像目视检查，未发现真实个人信息、儿童资料、凭据或私密文件；这是发布前有限范围检查，不是正式安全认证。
