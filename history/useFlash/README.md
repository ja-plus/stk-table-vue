# useFlash 备份

`useFlash`（命令式 DOM tbody 渲染器）已从当前代码中移除，原实现与相关测试/文档/基准脚本暂时保存在此目录，便于以后恢复或参考。

备份内容：

- `src/StkTable/features/useFlash.ts`：DOM tbody 渲染器实现
- `test/flashRenderer.test.js.bak`：Flash 渲染器单元测试（改后缀避免被 vitest 收集）
- `test/perf/domPerf.mjs`、`test/perf/domEquivalence.mjs`、`test/perf/memory.mjs`、`test/perf/browser-app/memory.*`：真实浏览器性能/等价性/内存基准脚本
- `test/perf/DOM_RENDERER_REPORT.md`：原性能实验报告
- `docs/{main,en,ja,ko}/main/table/advanced/flash.md`：原文档页

恢复时需要同步还原以下位置（当前已删除对应引用）：

- `src/StkTable/StkTable.vue`：`flash` prop、`flashEnabled`/`flashTbodyRef`/`flashVirtualY`、tbody 双分支、滚动补窗逻辑
- `src/StkTable/features/index.ts`、`src/StkTable/registerFeature.ts`、`src/StkTable/index.ts`：`useFlash` 导出与 feature 注册槽位
- `src/StkTable/style.less`：`.flash-virtual-y` 和 `.flash-flex-row` 样式，以及 `StkTable.vue` 中对应的类名绑定和 `flashFlexRowLayout` 判断
- `test/reuseCustomCell.test.js`、`test/virtualXEmptyRow.test.js`、`test/perf/browser-app/main.ts`、`test/perf/browserPerf.mjs`：`flash` 测试分支与基准断言
- `docs-src` 四语言 API/custom-cell 文档、导航配置、`llms.txt`、`AI-API-REFERENCE.md`、`package.json` 脚本及 `.github/workflows/test.yml` 测试步骤
