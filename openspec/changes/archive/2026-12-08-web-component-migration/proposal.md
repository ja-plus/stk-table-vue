# Web Component 迁移（stk-table 非 Vue 宿主可用）

## Why

stk-table-vue 目前仅产出 Vue 组件库（`es` 格式、`vue` 外部化），只能在 Vue 3 / Vue 2.7 宿主中使用；React、Angular、原生 JS、jQuery 老系统、微前端与低代码平台均无法直接使用。基于 Vue `defineCustomElement` 新增一份 Web Component 产物，使 `<stk-table>` 可被任意技术栈通过标准 DOM API 使用，扩大组件库的适用面。

## What Changes

- **新增 WC 入口与构建链路**：`src/wc/`（`index.ts` + `host.css`；`defineCustomElement(StkTable)` + 继承包装类 `StkTableElement`（承担作用域插槽防护）+ `customElements.define('stk-table')` 幂等守卫 + 自动 `registerFeature(useAreaSelection)`）；新增 `vite.config.wc.ts`（`vue` 运行时打进产物、`define` 掉 `process.env.NODE_ENV`、CSS 以 `?inline` 内联、输出 `lib-wc/`、`emptyOutDir: false` 以保住手写 d.ts、不产出 dts）；现有 `vite.config.ts` 与 `npm run build` 行为不变。
- **package.json 发布契约**：新增 `"build:wc"` 脚本、exports 子路径 `"./web-component"`（js + 手写 d.ts）、`files` 增加 `lib-wc`。
- **DOM API 设计**（M0 实测后定稿）：标量 props 走 kebab-case attribute（运行时 MutationObserver 承担，非白名单），数组/对象/函数 props 走 camelCase property；Vue emit 映射为 CustomEvent，**`detail` 是 emit 参数数组**（`sort-change` → `[col, order, data, sortConfig]`）且 `bubbles:false`/`composed:false`，事件名保留 kebab-case、与原生重名的 `scroll`/`scroll-x` 改为 `stk-scroll`/`stk-scroll-x`；`defineExpose` 的方法与状态由 Vue CE 运行时自动代理到元素（ref 已解包），TS 类型由手写 `lib-wc/stk-table-wc.d.ts` 承载（`StkTableElement` + `HTMLElementTagNameMap` 增强）。
- **插槽策略**：静态插槽 `empty` / `customBottom` 可用（组件无 `footer` 插槽，表尾走 `footerData` prop）；作用域插槽 `tableHeader` / `expand` 不可用，且因 light DOM 传入会静默替换内置渲染，入口摘除其 `slot` 属性并给出一次性告警；自定义单元格工厂 WC 版不提供。
- **样式与主题**：`style.less` 编译产物内联注入 shadow root（不再输出独立 CSS 文件）；因组件把变量默认值声明在 `.stk-table` 自身上、宿主同名变量会被覆盖，`style.less` 为主题令牌新增 `--stk-*` 别名间接层使宿主变量可穿透 Shadow 边界（Vue 形态覆盖行为不变）；为容器、表格、滚动条、空态增加 `::part()` 导出点。
- **文档与示例**：docs-src 新增「非 Vue 集成」章节（原生 JS 快速开始、React 封装范式、API 差异对照表）；docs-demo 新增 Basic / Sort / VirtualY / ThemeCssVars 四个 WC 示例。
- **测试与发布**：新增 `test/wc/`（元素注册、attribute 同步、事件派发、方法代理）；性能基准跑 WC 产物并与现有库对比留档；README 增加 WC 段落与体积说明。
- **明确不做（本期）**：`VirtualTree` / `VirtualTreeSelect` 的 WC 化（依赖 Teleport）、自定义单元格工厂（`createXxxCell`）的 WC 化、`viewTransition.theme` 的 WC 支持（View Transition 伪元素树无法作用于 shadow 内元素，FLIP 三个开关仍可用）、Vue 2.7 兼容（`defineCustomElement` 仅 Vue 3 支持）。

## Capabilities

### New Capabilities

- `web-component`: Web Component 产物的行为契约——`<stk-table>` 元素注册与幂等守卫、attribute/property 属性映射规则、Vue emit → CustomEvent 事件映射、expose 方法/状态代理、Shadow DOM 样式隔离与 `::part()` 导出、插槽能力边界、构建与发布契约（`lib-wc/`、exports 子路径、类型声明）。

### Modified Capabilities

<!-- 现有 Vue 库行为不变，openspec/specs/ 下无既有 capability 需要修改 -->

## Impact

- **代码**：`src/wc/`（新增：`index.ts`、`StkTableWC.ts`、手写 `lib-wc/stk-table-wc.d.ts`）、`vite.config.wc.ts`（新增）、`package.json`（脚本/exports/files）、`src/StkTable/`（如需为 WC 场景做最小适配，如 `useKeyboardArrowScroll` 的焦点判断兼容 `composedPath()`）。
- **公共 API**：现有 Vue 库的 props/emits/expose 全部不变；新增 WC 形态的 DOM API（attributes、CustomEvent、元素实例方法代理），事件载荷结构以 Vue 版 emit 参数为准，需要映射文档。
- **依赖**：`vue` 运行时被打入 WC 产物（体积 +20~30KB gzip，预期代价）；不新增任何外部依赖。
- **测试**：新增 `test/wc/`（happy-dom/jsdom 或浏览器冒烟）；`test/perf` 基准新增 WC 产物对比。
- **文档**（Code-Docs Sync 规则，本期新增大量公共 API 说明）：docs-src 新增「非 Vue 集成」章节（中文主文档 `docs-src/main/`，并同步 `en/ja/ko` 镜像）；`docs-src/main/api/expose.md`（WC 方法代理说明）、emits 事件映射对照；`docs-demo/` 新增 WC 示例组；CHANGELOG.md 登记；README.md 增加 WC 段落。
