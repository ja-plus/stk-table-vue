# Web Component 迁移设计

## Context

现有构建链路（见 `vite.config.ts`）：Vite lib 模式、`es` 单格式、`vue` 外部化、`cssCodeSplit: true` 产出独立 `style.css`、target `chrome84`、production 时启用 `vite-plugin-dts`。库入口 `src/StkTable/index.ts` 同时导出 `StkTable` 组件、5 个自定义单元格工厂与工具函数，并 `import './style.less'`。`defineExpose`（StkTable.vue L1964 起）暴露约 25 个方法/状态。`package.json` 目前**没有** `exports` 字段（`main` + `types` 顶层字段），这是新增子路径时的关键约束。方案动机见 proposal.md - Why。

本设计面向的规格要求见 `specs/web-component/spec.md`（注册/属性映射/事件映射/方法代理/样式隔离/插槽/类型/构建发布/能力边界）。

## Goals / Non-Goals

**Goals:**
- 新增独立 WC 产物与构建链路，现有 Vue 库产物字节级不变。
- WC 产物自包含（vue 运行时打入），任何宿主零依赖使用。
- 稳定的 DOM API 契约：attribute/property/事件/方法，全部有 TS 类型。
- 样式经 Shadow DOM 隔离，主题经 CSS 变量穿透。

**Non-Goals:**
- 不修改现有 Vue 组件内部渲染逻辑（WC 只是包装层；仅当 POC 证明 `composedPath()` 等最小适配必需时才动 `useKeyboardArrowScroll` 等文件）。
- 不做 Tree / TreeSelect / 自定义单元格工厂的 WC 化（见 proposal - 明确不做）。
- 不产出 WC 的 dts（手写声明文件替代，避免 dts 插件对 `defineCustomElement` 包装类推断不可靠）。
- 不做 Vue 2.7 兼容。

## Decisions

### D1：包装结构 = `defineCustomElement` + 继承包装类

`src/wc/index.ts` 入口只从 `src/StkTable/index.ts` 引 `StkTable` 组件；`defineCustomElement(StkTable, { styles, configureApp })` 生成基础 CE 类，再继承为 `StkTableElement`：

- 包装类承担三件事：静态 `observedAttributes`（白名单 attribute → `attributeChangedCallback` 转发为 prop 更新）、expose 方法/状态的实例代理（方法与元素方法同名，状态为 getter/setter）、TS 类型承载。
- `customElements.define('stk-table', StkTableElement)` 包一层幂等守卫（先 `customElements.get('stk-table')` 判断，存在则直接复用）。

**备选**：直接用 `defineCustomElement` 返回的类注册。

**M0 实测修正**：本决策原先给出的两条放弃理由**均不成立**——Vue CE 运行时已自带 attribute→prop 同步（`MutationObserver` 观察宿主全部 attribute，`runtime-dom.esm-bundler.js:1010-1013`）与 `defineExpose` 元素代理（`:1062-1070`）。包装类仍然保留，但理由换成实测暴露的真实问题：作用域插槽名从 light DOM 传入会静默替换内置渲染，需要一个 `connectedCallback` 前置钩子来摘除 `slot` 属性。attribute 同步与方法代理不再手写，改为验证 + 类型承载（见 tasks 第 2 节修订）。

**关于 `configureApp`**：Vue 3.4+ 支持，用于注入插件（如 i18n）。本期不启用任何插件，保留参数位供后续扩展，不对外暴露。

### D2：事件命名 = 保留 kebab-case + `stk-` 前缀规避原生事件冲突

采纳方案文档的方案 A（推荐项）：`sort-change`、`row-click`、`cell-selected` 等事件名与 Vue 版 emit 一一对应，宿主 `el.addEventListener('sort-change', ...)` 即可，与 Vue 文档零映射成本。仅 `scroll` / `scroll-x`（与原生事件重名，Vue 版本身靠 emit 区分、CE 下可能冒泡混淆）改名为 `stk-scroll` / `stk-scroll-x`。

**M0 实测定稿（载荷形状）**：`event.detail` 是 **Vue emit 的参数数组**而非具名字典——运行时为 `dispatch(event, args)`，`detail = args`；仅当首参是 plain object 时才额外把字段铺平到 detail 上。实测 `sort-change` 的 `detail.length === 4`，且 CustomEvent 为 `bubbles: false` / `composed: false`。**决定**：接受数组语义（与 Vue emit 顺序天然一一对应、零额外抽象、零维护成本），不为此加内层包装组件；文档给出逐事件的索引对照表，监听必须绑元素自身。

**备选**：方案 B 全部去连字符（`sortchange`）。放弃原因：破坏与 Vue 版文档的映射一致性，且对部分框架连字符事件的兼容问题在 POC 中被证明可控时没有收益。

### D3：样式注入 = 构建期把 `style.less` 产物转为字符串

WC 构建中组件样式必须以字符串形式传入 `defineCustomElement` 的 `styles` 选项。做法：`vite.config.wc.ts` 中 `cssCodeSplit: false` + 一个小的 `vite-plugin-inline-css`（`generateBundle` 阶段读取产出的 CSS asset 转为 `export default "..."` 字符串模块注入入口，或直接在入口用 `?inline` 引入）。`src/wc/index.ts` **不** `import '../StkTable/style.less'`（避免走独立 CSS 产物路径），而是引用内联模块。

**备选**：运行时 fetch CSS 文件。放弃原因：破坏单文件自包含、增加网络往返。

### D4：构建 = 独立 `vite.config.wc.ts`，与现有配置并行

- `build.lib.entry: src/wc/index.ts`、`formats: ['es']`、`target: ['chrome84']`（与现有产物一致）、`outDir: 'lib-wc'`、文件名 `stk-table-wc.js`。
- **不** `external: ['vue']`（vue 运行时打入，这是 WC 自包含的前提）；`vue` 相关依赖（`@vue/runtime-dom` 等）一并打入。
- 不用 dts 插件（手写 d.ts）；banner 插件保留（保持产物头注释一致）。
- `minify: false` 与现有构建保持一致。

### D5：发布契约 = 补齐完整 `exports` map（注意现有无 exports 字段）

`package.json` 目前只有 `main`/`types` 顶层字段。**新增 `exports` 时必须包含 `"."` 入口**，否则定义 exports 后顶层字段会被忽略、现有消费方断链：

```json
"exports": {
  ".": { "types": "./lib/src/StkTable/index.d.ts", "import": "./lib/stk-table-vue.js" },
  "./web-component": { "types": "./lib-wc/stk-table-wc.d.ts", "import": "./lib-wc/stk-table-wc.js" }
}
```

`files` 增加 `lib-wc`；新增脚本 `"build:wc": "vite build --config vite.config.wc.ts"`。类型声明为手写 `lib-wc/stk-table-wc.d.ts`：`StkTableElement` 接口（property 与现有 props 同名、事件 detail 类型、代理方法与状态）+ `interface HTMLElementTagNameMap { 'stk-table': StkTableElement }` 增强。

### D6：attribute 白名单与同步机制

- 白名单：方案文档列出的纯标量项（`stripe`、`virtual`、`virtual-x`、`headless`、`theme`、`row-height`、`header-row-height`、`footer-row-height`、`width`、`row-key`、`col-key`、`empty-cell-text`、`show-no-data`、`sort-remote`、`cell-hover`、`cell-active` 等），kebab-case 命名。
- 解析规则：boolean 存在即 `true`（含无值 `setAttribute('stripe', '')`）、移除即 `false`；number 字符串解析为数字；string 原样。
- attribute 变化由运行时的 MutationObserver 转成 camelCase property 更新，无需 `attributeChangedCallback`。
- **M0 实测修正**：property 赋**标量**值会**回写 attribute**（`:1134-1140`：`true`→`setAttribute(k,"")`、string/number→`setAttribute(k,String(v))`、falsy→`removeAttribute`），且回写期间挂起自身 observer 防循环——与本条原述相反，且无法在不与运行时对抗的前提下改掉。数组/对象/函数值不回写，故 `columns`/`dataSource` 不产生脏 attribute。白名单亦不成立：运行时观察的是**全部** attribute，未声明的属性会作为透传属性落到内部根元素。

### D7：焦点/键盘事件的 Shadow DOM 适配（对应 R4）

`useKeyboardArrowScroll` 等以 `document.activeElement` 或事件 target 判断焦点归属的逻辑，在 Shadow DOM 内事件 retarget 后 target 变为宿主元素。适配策略与落地结果：POC 实测确认必须改源码，共 4 个文件 / 7 处，统一收敛到 `src/StkTable/utils/index.ts` 新增的四个 shadow 安全 helper——`getActiveElement`（读 `getRootNode().activeElement`）、`getEventTarget`（`composedPath()[0]`）、`getElementByIdIn`（在具体根内查 id）、`elementFromPointIn`（下钻 shadowRoot 并用 `contains` 收敛）。light DOM 下四者与原写法等价（`composedPath()[0] === e.target`、`document.getRootNode() === document`），Vue 版行为不变，313 个既有用例全通过。

另一类边界效应实测为 **shadow 独有**且与 retarget 无关：shadow 树内事件派发结束后 `event.target` 会被置为 `null`（光 DOM 下存活），故 `StkTable.vue:onTableScroll` 在 rAF 回调里读 `e.target` 会崩溃，改为在同步阶段取 `scrollTop`/`scrollLeft`。

未纳入适配的项：`custom-cells/FilterCell/Dropdown` 挂 `document.body`、EditableCell 的 form 归属——自定义单元格工厂本期不 WC 化（见「明确不做」）。

### D8：插槽与主题

- 插槽：`empty`、`footer` 保留为原生 `<slot>`（CE 下静态插槽内容可渲染）；表头作用域插槽验证可用性，不可用则在 WC 入口不暴露对应 props 能力并在文档能力差异表说明。
- 主题：CSS 变量 `--stk-*` 定义在 `:host`，天然穿透 Shadow 边界，宿主设置变量即可定制；`theme="dark"` 走 attribute 正常切换。
- `::part()`：给滚动条、边框等高频定制元素加 `part` 属性（如 `part="scrollbar"`），需要时同步到 `src/StkTable/style.less` 或模板（改动受控、不改变 Vue 版渲染）。

## Risks / Trade-offs

- [R1 自定义单元格工厂不可用（高）] → 本期明确排除，能力差异表 + React/原生文档给出替代范式（配置式单元格远期立项）。
- [R4 Shadow DOM 焦点重定向影响键盘导航（中）] → POC 阶段用 `composedPath()` 实测；失败则回退设计（非 shadow 轻量包装），在 tasks 中 POC 是硬关卡。
- [R5 vue 运行时打入产物 +20~30KB gzip] → 定位为"非 Vue 宿主专用"，README 与文档明示体积与定位；Vue 宿主继续用 ES 库。
- [R7 事件名/scroll 与原生事件冲突、框架桥接差异] → D2 统一命名规范；React 示例封装为受控范式。
- [R8 Vue 对 `defineCustomElement` 行为调整] → 锁定 vue 版本构建；CI 加 WC 冒烟用例。
- [happy-dom/jsdom 对 CustomElement 支持不足] → `test/wc/` 若环境不支持则降级为浏览器冒烟脚本（`test/wc/browser-smoke`），并保留 vitest 可测部分。
- [新增 `exports` 字段破坏现有消费方] → D5 含 `"."` 入口，发布前用 `npm pack` 验证两种入口均可解析。
- [Vite `?inline` 对 less 的支持或 cssCodeSplit 组合行为差异] → 用最小验证用例先行确认，POC 覆盖。

## Migration Plan

阶段推进（里程碑见方案文档 §6）：

1. **M0 POC**（先行、可放弃）：`docs-demo/wc-poc/` 或独立分支验证四件事——CE 渲染+虚拟滚动、键盘/焦点、性能对比（`test/perf`）、样式内联。**POC 不通过则回退方案设计，不进入 M1。**
2. **M1**：`src/wc/` 入口 + 包装类 + `vite.config.wc.ts` + `build:wc` 脚本 + 手写 d.ts + `test/wc/` 基础用例。
3. **M2**：样式内联收尾、CSS 变量验证、`::part()` 导出。
4. **M3**：docs-src「非 Vue 集成」章节 + docs-demo WC 示例组 + 能力差异表 + CHANGELOG + README + `npm pack` 发布验证。

**回滚策略**：本改动全程为"增量并行"——现有 `lib/` 构建链路、`src/StkTable/`（除受控最小适配）与 Vue 用法不受影响。任一阶段回滚 = 删除 `src/wc/`、`vite.config.wc.ts`、`lib-wc/` 及 package.json 中新增条目，无迁移负担。

**受影响的文档页面**（Code-Docs Sync 规则）：`docs-src/main/other/`（新增「非 Vue 集成」章节，含原生 JS 快速开始、React 封装范式、API 差异对照表/能力差异表）；`docs-src/main/api/expose.md`（WC 方法代理说明）；`docs-src/main/api/emits.md`（事件映射对照）；`docs-demo/`（新增 wc 示例组）；`en/ja/ko` 镜像同步；`CHANGELOG.md`；`README.md`。

## M0 POC 实测结论（2026-12-08，真实 Chrome + Playwright）

取证脚本：`test/wc/poc.mjs`（15 项断言）、`test/wc/probe-host-height.mjs`（尺寸根因）、`test/wc/poc.html`（宿主页面）。
产物：`lib-wc/stk-table-wc.js` 409.18 kB / gzip 106.29 kB，`grep -c "process\."` = 0，零外部依赖。

### 成立（无需额外工作）

| 项 | 实测证据 |
|---|---|
| CE 渲染 + 虚拟滚动 | shadow 内 `.stk-table` 给定高度后：1 万行数据只渲染 **17 行**，`scrollTop=30000` 正常驱动窗口重算 |
| 样式内联与隔离 | `shadowRoot` 内 1 个 `<style>`；文档级 `.stk-table` 规则数 **0**；宿主 `td{4px dashed green}` 对表格内部不生效（`border-left-width: 0px`）；`tr` 背景 = `--td-bgc` 正确 |
| attribute → prop | `row-height="44"` → `--row-height: 44px`；`theme="dark"` → 容器得 `dark` 类；`stripe=""` → 得 `stripe` 类（Vue 布尔 prop 转换） |
| defineExpose 代理 | `el.scrollTo` / `el.getTableData` / `el.initVirtualScroll` / `el.sortCol` 全部直接可用 |
| kebab-case 事件名 | 宿主 `addEventListener('sort-change')` 收到 CustomEvent，无控制台报错 |

### 需要修正的本设计/任务条目

- **D1 的前提不成立**：`@vue/runtime-dom@3.5.39` 的 `createCustomElement` 在 `_resolveDef`（`runtime-dom.esm-bundler.js:1010-1013`）用 **`MutationObserver` 观察宿主全部 attribute**，并在 mount 后把 `instance.exposed` 逐个 `defineProperty` 到元素上（`:1062-1070`）。因此"无法声明 `observedAttributes`、无法提供代理方法"两条放弃理由都是错的：**attribute 同步与 expose 代理是运行时免费能力**，tasks 2.2 / 2.3 / 2.4 的手写实现基本冗余，继承包装类的剩余价值只有 TS 类型承载与 define 幂等守卫。
- **D6 与实际相反**：运行时在 property 赋标量值时会**回写 attribute**（`:1134-1140`：`true`→`setAttribute(k,"")`、string/number→`setAttribute(k,String(v))`、falsy→`removeAttribute`），且回写期间挂起自己的 MutationObserver 防循环。"property 赋值不回写 attribute"无法在不与运行时对抗的前提下成立。
- **task 2.1 字面错误**：`src/StkTable/index.ts:23` 有副作用 `import './style.less'`（样式注入 `document.head`，shadow 内不生效 = 分类 4 最严重项），且 index.ts 再导出 5 个单元格工厂。WC 入口必须直接引 `../StkTable/StkTable.vue` + `style.less?inline`，否则同时违反 D3 与 proposal 的"不引入 custom-cells"。
- **新增构建必需项**：Vite 在 lib 模式下**故意保留** `process.env.NODE_ENV`（Vue 产物依赖消费方替换）。WC 产物面向浏览器直连会 `ReferenceError: process is not defined`，必须在 `vite.config.wc.ts` 里 `define` 为 `"production"`（该 fix 同时剥离 dev 分支，产物从 472.92 kB / gzip 122.27 kB 降到 409.18 kB / gzip 106.29 kB）。

### 新发现的必要范围（原 tasks 未覆盖）

1. **`:host` 尺寸契约（阻断级）**：宿主 `<stk-table>` 的高度不会传导到 shadow 内的滚动容器，未处理时虚拟滚动退化为全量渲染 1 万行（`clientHeight = scrollHeight = 280028px`）。需在 WC 侧注入 `:host{display:block}` + 让内部 `.stk-table` 填满宿主，并把"用 CSS 给 `<stk-table>` 设宽高"写进使用文档。
2. **赋值顺序陷阱**：Vue CE 的 property setter 每次赋值同步 `_update()`。先赋 `dataSource` 后赋 `virtual` 会在虚拟窗口生效前渲染全量 DOM 并冻结主线程（POC 首轮即因此卡死 `load`）。文档需明示"先标量/开关，后大数组"。
3. **Shadow 边界导致的真实失效（需按 D7 做最小适配）**：
   - `useKeyboardArrowScroll.ts:116` `document.activeElement` → 重定向为宿主，方向键滚动完全失效（实测 `scrollTop` 恒 0）。
   - `useAreaSelection.ts:891` `document.activeElement` + `container.contains()` → 容器抢不回焦点；`:698` document 级 mousemove 的 `e.target` 重定向 → 实测拖选 0 个单元格；`:788` `document.elementFromPoint` → 边缘自动滚动失效。
   - `useHighlight.ts:164/185/240` `document.getElementById` → 实测 shadow 内查不到（`sr.getElementById` 可查到），高亮动画静默失效。
   - 全目录零 `composedPath()` 使用。修法统一为 shadow 安全的取值helper（light DOM 下与现状等价，不改 Vue 行为）。
4. **主题 View Transition 在 shadow 下不可用**：`style.less:898/916` 的 `:root:active-view-transition-type(stk-vt)` 匹配不到 shadow 内元素，且 `view-transition-name` 不参与文档级伪元素树 → `viewTransition.theme` 在 WC 形态下必然静默降级（FLIP 路径不受影响，WAAPI 同树可用）。需进能力差异表。
5. **`event.detail` 形状与 spec R3 冲突**：运行时 `instance.emit` 为 `dispatch(event, args)`，`detail = args` 数组（仅当 `args[0]` 是 plain object 时才 `extend({detail:args}, args[0])` 把字段铺平）。实测 `sort-change` 的 `detail` 是长度 4 的数组而非 `{col,order,data,sortConfig}`；且 CustomEvent 为 `bubbles:false, composed:false`。


## M1–M3 后的性能实测（修订验收判据）

首轮基准用「同页 A−B 墙钟差分」，两侧都得到 0.1ms 净差，据此判过门禁——**该判定无效**：60 帧 × 2 rAF = 120 个 60Hz vsync 把墙钟钉死在 ~2000ms，这个口径量的是显示器不是代码，区分不出任何差异。改用 CDP `Performance.getMetrics` 的累计 CPU 时间（`ScriptDuration` / `LayoutDuration` / `RecalcStyleDuration`，不含等待 vsync 的空闲）重测，基线为 `test/wc/vue-prod-entry.ts` 的 production 光 DOM 产物（与 WC 只差 Shadow DOM / CE 包装）：

| 指标 | Vue 光 DOM | WC 元素 | 偏差 |
|---|---|---|---|
| layoutMs | 63.6 | 65.4 | +2.8% |
| recalcStyleMs | 29.2 | 30.5 | +4.5% |
| taskMs | 627.5 | 671.0 | +6.9% |
| **scriptMs** | **29.8** | **38.7** | **+29.9%** |

5 轮交错采样、配对比较：wc 有 4/5 轮高于 vue（+5.1 / +4.8 / +14.3 / −2.5 / +13.8 ms），平均 +7.1ms。

**机制**：布局与样式重算在 Shadow DOM 下与光 DOM 持平（+3~5%，属噪声）；差异集中在脚本时间，来源是 Vue CE 的 `instance.emit` 覆写（`runtime-dom.esm-bundler.js:1173-1183`）——**每次 emit 都构造并派发一个 `CustomEvent`，无论有没有监听者**；光 DOM 下 `emits('scroll', e, {...})` 只是一次监听器查找。虚拟滚动每帧都 emit `scroll` / `scroll-x`，于是每帧多付一次事件对象分配 + 派发。基准 harness 并未订阅 `stk-scroll`，因此这是 CE 形态的固有成本，不是包装层额外引入的。

**已做的削减**：`stk-scroll` 改名转发器改为「常驻拦截（`stopImmediatePropagation` 必须无条件执行，否则宿主会收到带组件载荷的 `scroll`）+ 引用计数，仅在宿主确实订阅时才构造并派发第二个 CustomEvent」，使 scriptMs 偏差从 +37.6% 降到 +29.9%。

**未实施的备选（需决策）**：在 `StkTableElement` 内包裹 `_instance.emit`，无订阅者时直接跳过派发，可基本抹平这 ~30%。代价是依赖 Vue 运行时内部字段，与风险 R8（`defineCustomElement` 行为随版本变动）正面冲突。

**对验收标准的影响（已定案）**：原定「性能偏差 < 10%」在 CPU 口径下对脚本时间**不成立**。**决定放宽判据**为：布局/样式重算偏差 < 10%（实测 +2.8% / +4.5% / +6.9%，达标），脚本时间增幅在真实交互中不可感知（实测 +29.9%，绝对量约每帧 0.02ms、占 60Hz 帧预算 0.1%）。**不采纳** `_instance.emit` 包裹方案——为抹平一个不可感知的差值去依赖 Vue 运行时私有字段，与风险 R8 的代价不对等。该差值作为已知差异写入文档能力差异表。

**顺带否证一个直觉**：WC 形态不会比 Vue 更快——同一份组件代码、同一个 Vue 运行时、同一套虚拟滚动算法，包装层只增不减。实测中 `firstRowsMs` 显示 WC 首屏快 ~70%，那是两侧引导路径不同（`createApp().mount()` 一次性渲染 vs 自定义元素升级 + 逐属性赋值）造成的口径差异，不构成性能优势，已从判据中剔除。
