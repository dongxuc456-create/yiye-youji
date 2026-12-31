# 贡献指南 / Contributing

## 真实需求优先

欢迎幼教工作者与开发者反馈实际可复现的工作流问题：例如重复录入哪一类字段、园所表头映射、无网环境的操作困难，以及可访问性和设备适配。请说明背景、步骤、期望与实际结果，**只能使用合成示例**。不要上传儿童姓名、照片、原始观察、真实备份、教师账号、园所私密要求或其他个人信息。不要用具体儿童案例来证明功能需求。

Use the public issue forms for synthetic-only reports. See [MAINTAINERS.md](MAINTAINERS.md) for the release process.

## 实际运行

```bash
python scripts/build.py
python scripts/build.py --check
node --test tests/core.test.cjs tests/encrypted-backup.test.cjs
python -m pip install -r requirements-dev.txt
python -m playwright install chromium
python tests/browser_test.py
```

变更 `src/` 后同时更新生成的 `index.html`；CI 会检查确定性构建。测试须使用虚构数据、独立临时文件和浏览器，不添加任何遥测、远程模型、账号或外部字体。不引入网络依赖作为运行条件。修复应覆盖失败场景测试；业务功能不得把事实与教师解释混为一谈。

Please include a reproducible synthetic case, instructions/tests and clear limitations. Security reports should contain no real child data. If private vulnerability reporting is available in the repository, prefer it for security details; otherwise report a minimal generic issue without private data. The project is MIT-licensed. Review the license and privacy boundaries before any contribution.
