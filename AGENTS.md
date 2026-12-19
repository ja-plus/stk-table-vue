# AGENTS.md

> 本文件面向 AI 编码助手（Claude Code / CodeBuddy / Cursor 等）与新的贡献者，提供操作本仓库所需的上下文与约定。请先阅读本文再修改代码。

## 项目定位

**Stk Table Vue** 是一个基于 **Vue 3 / Vue 2.7** 的高性能虚拟滚动表格组件库。
目标用户：需要在浏览器中流畅展示**数万行实时数据**的开发者。

核心能力：XY 轴虚拟滚动、CSS sticky 固定列/固定表头、多级表头、树形/展开行、单元格合并（虚拟模式支持）、区域选取（Excel 式键盘操作）、单元格高亮（Web Animations API）、内置自定义单元格（筛选/编辑/多选/数字/涨跌）、列宽调整、表头/行拖拽、主题（暗/亮）、基于原生 `<table>`、**零运行时第三方依赖**。

## 目录结构

```
src/StkTable/                核心源码（唯一的实现）
├── StkTable.vue             主组件（超大文件，按文件头注释的模块分区理解）
├── index.ts                 公共导出入口
├── registerFeature.ts       功能注册机制
├── const.ts                 常量
├── types/                   API 类型定义（唯一权威 API 来源，修改 API 必改这里）
│   └── index.ts             StkTableColumn / Props / Sort / AreaSelection 等全部类型
├── components/              DragHandle / SortIcon / TreeNodeCell / TriangleIcon
├── custom-cells/            内置自定义单元格（Filter / Editable / Checkbox / Number / Change）
├── features/                区域选取等 feature
├── utils/                   工具函数（排序、二分查找等）
└── use*.ts                  按 feature 拆分的组合式逻辑 hook
lib/                         构建产物（勿手改，由 vite build 生成）
docs-src/                    文档站源码（vitepress，中/英/日/韩四语言）
docs-demo/                   文档示例组件；带附属件的 demo 写成 XxxDemo/index.vue（见「代码约定」）
test/                        单元测试（vitest）
llms.txt                     ★面向 AI 的速查手册（手写维护，已加入 package.json files，随 npm 包发布）
```

## 常用命令

| 命令 | 作用 |
|------|------|
| `pnpm dev` | 本地开发（vite） |
| `pnpm build` | 构建组件库产物到 lib/ |
| `pnpm test` | 运行单元测试（vitest） |
| `pnpm docs:dev` | 本地文档站（vitepress） |
| `pnpm docs:build` | 构建文档站（产出站点级 `dist/llms.txt` / `llms-full.txt`，**与包根 llms.txt 不是同一个东西**） |
| `pnpm perf` | 性能基准测试 |

包管理器固定为 `pnpm`（见 `packageManager` 字段）。提交前请运行 `pnpm test` 与 `pnpm docs:build`。

## 代码约定

- **类型优先**：所有对外公开的 API（props / emits / slots / expose / 列配置）必须在 `src/StkTable/types/index.ts` 定义并补充 JSDoc。不要直接在组件里定义散落类型。
- **按 feature 拆 hook**：新逻辑应拆分为 `useXxx.ts`，避免让 `StkTable.vue` 继续膨胀。
- **私有字段命名**：内部私有字段统一以双下划线 `__` 开头（如 `__EXP__`、`__R_K__`、`__LF_S__`），并在类型上标注 `@private`，对外不可见。
- **注释语言**：源码注释与 JSDoc 使用中文。
- **提交信息语言**：Git commit message 一律使用**英文**，遵循 Conventional Commits（`feat:` / `fix:` / `docs:` / `refactor:` 等 + scope），不使用中文提交说明。
- **通用类型参数**：`StkTableColumn<T>` / 组件 props 普遍使用泛型 `T extends Record<string, any>`，`T` 代表数据行（dataSource 元素）类型。
- **列唯一键**：默认取 `dataIndex`，可显式指定 `key`。
- **虚拟滚动宽度**：列配置中 `min-width = max-width = width`，保证计算宽度稳定（详见 `虚拟滚动表格开发.md`）。
- **docs-demo 目录归属**：一个 demo 若带私有附属件（自定义单元格组件、mock 数据、工具函数等），demo 本体必须写成同名目录下的 `index.vue`，附属文件与它同目录，不散放到上层目录。例：`docs-demo/demos/FileTree/index.vue` + 同目录的 `NameCell.vue` / `TagNameCell.vue` / `useCellDrag.ts` / `fileTreeStore.ts` / `fileTreeData.ts`。一个页面需要多个变体时，把表格并排进同一个 `index.vue`，而不是拆成互相引用的多个 demo。文档里的 `<demo vue="...">` 与 github 链接需显式写到 `XxxDemo/index.vue`。
- **示例页优先**：带自定义单元格等附属件的完整示例，放进 `docs-src/demos/*.md`（配套 `docs-demo/demos/XxxDemo/`，并在 `docs-src/.vitepress/src/config/{zh,en,ja,ko}.ts` 的 Demos 导航中登记），功能文档页里只保留一句指向该示例页的链接 + 必要契约说明，不内嵌 `<demo>`；先例见 `merge-cells.md` → `/demos/realtime-merge-cells`。新建示例页时四语言同步。
- **文档按钮统一规范**：文档 demo（`docs-demo/`）中的操作按钮一律使用原生 `<button type="button" class="btn">`，不封装 Vue 组件；`.btn` 规则（含 `:hover` / `+ .btn` 间距 / `:disabled`）集中维护在 `docs-src/.vitepress/theme/custom.css`，样式基于 `--vp-c-*` CSS 变量自适应明暗主题，demo 内禁止再写局部按钮样式或用内联 `style` 补间距。

### 响应式与 watch 使用准则

`watch` 只用于真正的副作用（DOM 测量与同步、第三方库同步、事件监听增删、带防抖的请求、埋点等），不要当成状态同步或派生计算的工具：

- **能用 `computed` 就不 `watch`**：禁止 `watch(source, v => local.value = v)` 这类手写派生，也不要 `watch` prop 再回写本地 `ref`；父子同步用 props / `emit` / `defineModel`，响应事件用事件处理器。
- 数据源在组件外部（props / store / 第三方库）、没有可拦截的写入入口时才用 `watch` / `watchEffect`；需要 `oldValue` 时用 `watch`。
- `watch` 源尽量窄，多个相关的监听合并；能用 `watchEffect` 自动收集依赖就不手写依赖数组。
- 避免 `deep: true` 和 `flush: 'sync'`，除非有明确理由并在注释中说明；操作 DOM 用 `flush: 'post'`。
- 回调内的异步逻辑要处理竞态与清理（`onCleanup`）。
- 缓存/派生结果不要靠命令式 `clear()` 配合 `watch` 时序失效；优先让失效成为响应式依赖的一部分（如版本号 `ref` + `computed`、按数据源身份分桶）。

## 修改指引（改 API 的完整闭环）

1. 修改 `src/StkTable/types/index.ts` 中的类型定义与 JSDoc。
2. 在 `src/StkTable/StkTable.vue` 中接入/实现对应 props/emits/expose。
3. 同步文档 `docs-src/main/api/*.md`（props / emits / slots / expose / stk-table-column）。
4. **同步 `llms.txt`**（面向 AI 与消费方的速查表）。
5. 在 `docs-src/main/table/basic|advanced/` 或 `docs-demo/` 补充示例。
6. 为改动补充测试（`test/`）。
7. 运行 `pnpm test`、`pnpm docs:build` 验证。

## AI 资产（消费方侧）

| 位置 | 作用 | 维护方式 |
|------|------|----------|
| `llms.txt`（包根，已在 `files` 中） | 版本锁定的 API 速查表 + 坑清单 | 手写；**发版时手动把 `Version:` 行改成 package.json 的 version**（目前无自动化脚本） |
| `README.md` / `README.zh.md` 的 “For AI assistants” | 人/AI 都会先看 README | 手写，两份内容需同步 |

流水线风险：`llms.txt` 由 `files` 白名单决定是否入包，改动 `files` 后务必用 `npm pack --dry-run` 确认它仍在清单里。

注意：`AI-API-REFERENCE.md` 是**仓内开发者向**浓缩手册，与包内 `llms.txt` 定位不同。两者内容重叠，改动 API 后以 `llms.txt` 为准。

## AI 协作建议

- 涉及已有方案取舍时，先查阅 `.agents/memories/`。确认重要的项目决策后，将结论、理由和相关依据同步到该目录，决策变更时更新对应记录。
- 提问时优先指向具体符号（如"给 `StkTableColumn` 增加 `xxx` 字段"），而非"改一下表格"。
- 需要理解某一能力时，先在 `src/StkTable/use*.ts` 中找对应 hook，再回看 `StkTable.vue` 的接入点。
- 查阅公开 API 优先看 `src/StkTable/types/index.ts` 与浓缩手册 `AI-API-REFERENCE.md`，比读渲染逻辑更快。
- 浓缩手册涵盖：Props / StkTableColumn / Emits / Slots / Expose / 内置单元格 / 导出 / 实现文件索引。
