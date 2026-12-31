# 维护者指南 / Maintainer guide

## 收集真正的问题
只接受可重现的合成示例、功能需求、可访问性和隐私问题；不收集真实儿童或教师资料。使用本仓库的 Bug / Feature issue 表单。若公开问题误含个人信息，不复制、不转发；及时限制公开传播，建议报告者通过机构既有隐私流程处理。涉及漏洞使用 private vulnerability reporting（若支持），只提供合成最小复现，参见 SECURITY.md。

## 版本发布
1. 在独立分支复现真实问题；用合成数据写失败测试，再修复。
2. 修改 src/ 后执行构建、`python scripts/build.py --check`、`node --test tests/core.test.cjs tests/encrypted-backup.test.cjs`，再进行隔离浏览器测试。
3. 审查隐私边界、打印/导出、恢复与删除、草稿范围和移动端回归。确认待发布树只包含公开代码、文档、合成演示及去标识测试结果，不包含用户文件或凭据。
4. 如加入联网、账号、持久储存或新的数据类型，先单独完成威胁建模和隐私审查；切忌悄然改变本地运行承诺。依赖更新需核对真实来源和安全公告。
5. CI 结果必须来自真实执行；更新 CHANGELOG 和 VALIDATION，明确未验证平台和场景。变更以实际版本发布，不提前宣称通过，不承诺不存在的维护时限或功能。
6. 有一线教师志愿用合成记录试用时，仅记录经同意的非识别性工作流反馈；没有对照实测，不报告省时比例。

Maintainers should prioritize reproducible issues and privacy/accessibility fixes, never collect real classroom records, never infer adoption or claim time savings from synthetic tests. Build from source, verify the offline HTML and actual downloads, run core and isolated browser checks, update limitations, and verify actual hosted CI before claiming it passed. See CONTRIBUTING.md and SECURITY.md.
