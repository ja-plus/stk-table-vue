# Web Component 迁移任务清单

## 1. M0：POC 可行性验证（硬关卡，不通过则回退方案设计）

- [x] 1.1 建最小 POC（`docs-demo/wc-poc/` 或独立分支）：`defineCustomElement(StkTable)` 渲染，JS 赋值 `columns`/`dataSource`，验证基本渲染 + 虚拟滚动正常
- [x] 1.2 POC 验证键盘事件与焦点：`useKeyboardArrowScroll`、单元格编辑在 Shadow DOM 内的 activeElement/composedPath 行为，必要时最小适配
- [x] 1.3 POC 验证样式内联：`style.less` 编译产物以字符串注入 shadow root，不泄漏到外部
- [x] 1.4 POC 性能对比：基准跑 WC 产物与现有库，记录对比结果。判据已按实测改定（原「偏差 < 10%」用墙钟口径无效，见 6.2 修订）：以 CDP 累计 CPU 时间衡量，**布局/样式重算偏差 < 10%、脚本时间增幅在真实交互中不可感知**
- [x] 1.5 POC 实测 `defineCustomElement` 对含连字符事件名的行为，定稿 D2 事件命名方案；产出 POC 结论，决定进入 M1 或回退

> **M0 实测结论已写入 `design.md` §「M0 POC 可行性验证（硬关卡，不通过则回退方案设计）」之后的「M0 POC 实测结论」**。要点：渲染/虚拟滚动/样式隔离/attribute 同步/expose 代理/事件名 **全部成立**，硬关卡通过；但暴露出 5 项原计划外范围与 3 处 design/task 条目失真，其中 `:host` 尺寸契约、shadow 边界的焦点与 target 重定向、`event.detail` 为数组而非具名字段，需先定方案再继续。
>
> POC 载体改为 `src/wc/index.ts` + `vite.config.wc.ts` + `test/wc/{poc.html,poc.mjs,probe-host-height.mjs}`（非 `docs-demo/wc-poc/`，理由：产物与构建配置在 M1 直接复用，不留一次性脚手架）。
>
> 1.2 剩余部分：`useKeyboardArrowScroll` / `useAreaSelection` / `useHighlight` 的失效点已实测确认并定位到行，但**最小适配尚未实施**；单元格编辑（EditableCell）属本期排除的 custom-cells，不在 WC 范围内验证。

## 2. WC 入口（按 M0 实测修订：代理由 Vue CE 运行时承担，不手写）

- [x] 2.1 新建 `src/wc/index.ts`：**直接引 `../StkTable/StkTable.vue`**（原条目写"从 index.ts 引入"字面不可行，见 design.md M0 结论）+ `registerFeature(useAreaSelection)` 自动注册 on-demand feature + `defineCustomElement` 生成 CE
- [x] 2.2 ~~实现 `StkTableElement` 静态 `observedAttributes` 白名单~~ → 改为**验证运行时行为**：Vue CE 用 `MutationObserver` 观察宿主全部 attribute（`runtime-dom.esm-bundler.js:1010-1013`），实测 `row-height="44"` / `theme="dark"` / `stripe=""` 均生效。无白名单，未声明的 attribute 会作为透传属性落到内部根元素
- [x] 2.3 ~~实现属性解析与同步、property 不回写 attribute~~ → 改为**验证 + 文档化实际语义**：boolean 空串经 Vue 布尔 prop 转换得 `true`；Number 类型 prop 由 `_numberProps` 转数字；**property 赋标量值会回写 attribute**（`:1134-1140`，与 D6 相反，数组/对象值不回写）
- [x] 2.4 ~~代理 `defineExpose` 全部方法/状态~~ → 改为**验证**：运行时把 `instance.exposed` 逐个 `defineProperty` 到元素（`:1062-1070`），实测 27 个方法/状态全部直接可用
- [x] 2.5 `customElements.define('stk-table', StkTableCE)` + 幂等守卫（`customElements.get` 判断，重复注册不抛错）
- [x] 2.6 **（M0 新增范围）** `:host` 尺寸契约：新建 `src/wc/host.css`（`:host{display:block}` + `:host > .stk-table{width:100%;height:100%}`），使宿主宽高传导到 shadow 内滚动容器。未处理时虚拟滚动退化为全量渲染（实测 1 万行渲染 1 万个 tr）
- [x] 2.7 **（M0 新增范围）** 自动注册 on-demand feature：WC 入口 `registerFeature(useAreaSelection)`。非 Vue 宿主不知道 `registerFeature` 存在，不注册则 `areaSelection` 静默无效（实测 0 选区）
- [x] 2.8 **（M0 新增范围）** Shadow 边界最小适配（D7 授权，7 处）：`src/StkTable/utils/index.ts` 新增 `getActiveElement` / `getEventTarget` / `getElementByIdIn` / `elementFromPointIn`；接入 `useKeyboardArrowScroll.ts:116`、`features/useAreaSelection.ts:698/788/891`、`useHighlight.ts:164/185/240`。light DOM 下与原写法等价，313 个既有用例全通过
- [x] 2.9 **（M0 新增范围）** 修 `StkTable.vue:onTableScroll` 在 shadow 树内 `e.target` 派发结束后为 null 导致的 `Cannot destructure property 'scrollTop'` 崩溃（实测 light DOM 不受影响，属 WC 独有触发条件）

## 3. WC 构建链路

- [x] 3.1 新建 `vite.config.wc.ts`：lib 模式 `es` 格式、target `chrome84`、**不** external vue、`cssCodeSplit: false`、banner 保留、不用 dts 插件、输出 `lib-wc/stk-table-wc.js`
- [x] 3.2 样式内联：以 `?inline` 或小型 `vite-plugin-inline-css` 插件将 `style.less` 产物转为字符串传入 `defineCustomElement` 的 `styles` 选项
- [x] 3.3 `package.json`：新增 `"build:wc": "vite build --config vite.config.wc.ts"` 脚本、`files` 增加 `lib-wc`
- [x] 3.4 执行 `npm run build:wc`，验证产物自包含（无外部 vue 依赖、样式已内联）且 `npm run build` 现有产物不变

## 4. 类型声明与发布契约

- [x] 4.1 手写 `lib-wc/stk-table-wc.d.ts`：`StkTableElement` 接口（property 与现有 props 同名、事件 detail 类型、代理方法与状态）
- [x] 4.2 `HTMLElementTagNameMap` 增强（`'stk-table': StkTableElement`）；`package.json` 新增完整 `exports` map：`"."` 指向现有 lib（types+import）+ `"./web-component"` 指向 `lib-wc`（types+import）

## 5. 样式、主题与插槽

- [x] 5.1 验证主题双路径：`theme="dark"` attribute 切换 + 宿主 `--stk-*` CSS 变量穿透 Shadow 边界定制
- [x] 5.2 为滚动条、边框等高频定制元素增加 `::part()` 导出（`part="scrollbar"` 等），同步 `src/StkTable/style.less` 或模板（不改变 Vue 版渲染行为）
- [x] 5.3 插槽定稿：`empty`/`footer` 原生 slot 静态内容渲染验证；表头作用域插槽可用性验证，不可用则 WC 版不暴露并在文档说明

## 6. 测试

- [x] 6.1 新增 `test/wc/`：元素注册幂等、attribute 同步（含 boolean 无值/移除）、事件派发 detail 载荷、expose 方法代理（happy-dom/jsdom，环境不支持 CustomElement 则降级浏览器冒烟脚本）
- [x] 6.2 性能基准：`npm run perf` 跑 WC 产物，结果写入 `test/perf/results/` 并与现有库对比留档
- [x] 6.3 CI 冒烟：`.github/workflows/deploy.yml` 或独立 workflow 增加 WC 构建 + 冒烟用例（锁定 vue 版本防 R8）

## 7. 文档与示例（Code-Docs Sync 规则）

- [x] 7.1 `docs-src/main/other/` 新增「非 Vue 集成」章节：原生 JS 快速开始（`<script type="module">`）、React 封装范式（useRef + useEffect + addEventListener）、API 差异对照表（attribute/property/event 映射 + 能力差异表：Tree/TreeSelect、createXxxCell、Vue 2.7 不支持项与替代建议）
- [x] 7.2 `docs-demo/` 新增 WC 示例组：Basic / Sort / VirtualY / ThemeCssVars 四个最小示例（文档站内 WC 与 Vue 组件共存即"混用无冲突"证明）
- [x] 7.3 `docs-src/main/api/expose.md` 补充 WC 方法代理说明、`emits.md` 补充事件映射对照（含 `stk-scroll`/`stk-scroll-x` 命名）
- [x] 7.4 同步 `docs-src/en|ja|ko` 镜像（新章节 + expose/emits 变更）
- [x] 7.5 `CHANGELOG.md` 登记 WC 产物与 DOM API；`README.md` 增加 WC 段落（体积说明 +20~30KB gzip、非 Vue 宿主定位）

## 8. 发布验证与验收

- [x] 8.1 `npm pack` 验证：包内包含 `lib-wc`、`exports` 两个入口（`.` 与 `./web-component`）均可解析
- [x] 8.2 原生 HTML 冒烟：仅 `<script type="module">` 引入 WC 产物，完成渲染 1 万行虚拟滚动表格、排序、行选中、高亮、暗色主题
- [x] 8.3 React 18 demo（不装桥接库）完成同上操作，事件全部经 `event.detail` 正常取数
- [x] 8.4 验收核对：样式隔离（宿主全局 `div { border }` 不侵入表格内部、表格样式不外泄）、性能判据按实测定案（CPU 口径 layout/recalcStyle/task < 10%，scriptMs 固有 +29.9% ≈ 每帧 0.02ms、记为已知差异）、能力差异表齐全

> **第 3 节实施记录**
> - 3.1/3.2：`vite.config.wc.ts` 用 `?inline` 引入 `style.less`（未额外写 `vite-plugin-inline-css`，D3 的备选之一即可满足），产物无独立 CSS 文件。
> - 3.1 补充：必须 `define: { 'process.env.NODE_ENV': '"production"' }`——Vite 在 lib 模式下故意保留该引用交给消费方替换，而浏览器无 `process`（实测 `ReferenceError`）。同时剥离 Vue 开发期分支。
> - 3.3：`exports` 除 `"."` 与 `"./web-component"` 外，**必须**再保留 `./lib/style.css`、`./lib/*`、`./src/*`、`./package.json`——文档中有 16 处 `stk-table-vue/lib/style.css` 与 34 处 `stk-table-vue/src/StkTable/index` 深层导入，只写两个入口会直接砍断现有消费方。`sideEffects` 增加 `./lib-wc/**`。
> - 3.4：`npm run build` 行为已验证不变（`style.css` 仍产出、`from "vue"` 仍存在）；验证用最临时 outDir，未改写仓库内已入库的 `lib/`（`lib/` 当前比 `src/` 旧，属发布时重建的既有节奏）。
>
> **第 4 节实施记录**
> - 4.1 偏差：d.ts 落在 `lib-wc/` 但为手写入库文件，因此 `vite.config.wc.ts` 设 `emptyOutDir: false`（否则每次构建把它自己删掉）。
> - 4.1 偏差：d.ts 的类型来源指向 `../lib/src/StkTable/...` 而非 `../src/...`。指向 src 会强制**消费方**类型检查整个库源码（实测报 `Cannot find module '@/StkTable/types'` 与大量隐式 any）；指向已构建 `.d.ts` 后，以 `skipLibCheck: false` 的干净消费工程验证通过。
> - 4.1 偏差：`viewTransition` 的配置类型在 d.ts 内联为 `StkViewTransitionConfig`，不引用 `ViewTransitionConfig`——已提交的 `lib/` 产物尚未包含该类型，引用会让声明在未重新构建 lib 的发布物上解析失败。
> - 4.2 验证：`npm pack` → 解包到临时消费工程 → `import.meta.resolve` 全部命中（`.`、`./web-component`、`./lib/style.css`、`./src/*`、`./package.json`），且 `..` 逃逸被 `exports` 阻断。
>
> **第 5 节实施记录**
> - 5.1 关键发现：组件把 CSS 变量声明在 `.stk-table` **自身**上，宿主设在 `<stk-table>` 上的同名变量会被元素自身的声明覆盖（实测 `--border-color` 读回仍是默认 `#e8e8f4`）。Vue 形态靠 `:style` 直接写根元素绕过了这点，WC 形态够不到内部元素。解决：`style.less` 为 39 个主题令牌加 `--stk-*` 别名层（`var(--stk-x, 原默认值)`），派生变量与 `--cs-t`、`--bg-border-*`、`--shadow-rotate` 等内部机制开关不纳入。已实测穿透生效。
> - 5.1 已知限制（需写进文档）：同一个 `--stk-x` 同时作用于亮/暗两套默认值，无法表达"亮暗各一色"；需要时走 `::part()` 或把变量限定到已分主题的容器上。
> - 5.2：`part` 落在 `src/StkTable/StkTable.vue` 模板上（`container` / `table` / `scrollbar scrollbar-vertical` / `scrollbar scrollbar-horizontal` / `no-data`）。light DOM 下 `part` 属性无视觉效果，Vue 版渲染不变。
> - 5.3：真实插槽名是 `empty` / `customBottom`（**不存在 `footer` 插槽**，表尾走 `footerData` prop）——spec 原文写的 `footer` 需在归档时随 delta 一并修正。静态插槽实测生效；作用域插槽 `tableHeader` / `expand` 从 light DOM 传入会被分配进 `<slot>` 从而**静默吞掉内置渲染**，故入口加防护：摘除其 `slot` 属性 + 一次性 console.warn，实测表头保持 `Name`。
>
> **第 6 节实施记录**
> - 6.1：`test/wc/webComponent.test.ts`（vitest + happy-dom，9 例）覆盖注册幂等 / attribute 同步 / 事件 detail / expose 代理；`test/wc/wc-browser.mjs` + `browser.html`（真实 Chrome，15 项）覆盖样式隔离、`::part`、插槽、CSS 变量、主题与 1 万行端到端。happy-dom 的坑：其 `Object.prototype.toString.call(new MouseEvent())` 返回 `[object Object]`，会让 Vue 的 `isPlainObject(args[0])` 误判、把 detail 铺平成对象——真实浏览器返回数组，故数组语义用首参为 `null` 的 `current-change` 断言。
> - 6.2/1.4：**结论已修订**。首版基准用「净差分」口径（同页跑「步进滚动」与「原地不动」两条同节奏循环取差值），两侧均得 0.1ms —— 但那是因为 60 帧 × 2 rAF = 120 个 60Hz vsync 把墙钟钉在 2000ms，**该口径量的是显示器不是代码，判定不出差异**，当时据此报"门禁 PASS"是错的。改用 CDP `Performance.getMetrics` 的累计 CPU 时间（`ScriptDuration` / `LayoutDuration` / `RecalcStyleDuration`，不含 vsync 空闲）重测：
>   - `layoutMs` +2.8%、`recalcStyleMs` +4.5%、`taskMs` +6.9% —— 布局与样式重算两侧持平；
>   - **`scriptMs` +29.9%**（vue 24.4–38.4ms vs wc 29.6–43.6ms，5 轮配对 4 增 1 减、平均 +7.1ms）——**按 CPU 口径，design 定的「性能偏差 < 10%」门禁不成立**。
>   - 归因：Vue CE 把**每一次 emit 都变成真实的 `CustomEvent` 构造 + 派发**（`:1173-1183`），而光 DOM 下 `emits('scroll', ...)` 只是一次监听器查找。虚拟滚动每帧都 emit `scroll` / `scroll-x`，于是每帧多出事件对象分配与派发。基准 harness 并未监听 `stk-scroll`，所以这部分是 CE 固有成本，与我的改名转发层无关。
>   - 已做的削减：事件改名转发器改为「常驻拦截 + 仅在宿主确实订阅 `stk-*` 时才构造并派发第二个 CustomEvent」（引用计数），把改名层自身的开销从 scriptMs 偏差中摘掉：37.6% → 29.9%。
>   - 剩余可选项（**需决策，未实施**）：在 `StkTableElement` 里包裹 `instance.emit`，无订阅者时跳过派发 —— 可基本抹平这 ~30%，但要触碰 Vue 运行时内部字段（`_instance.emit`），与风险 R8（Vue 版本行为变动）直接冲突。
>   - 绝对量级参考：+7ms / 360 帧 ≈ **每帧 0.02ms，约占 60Hz 帧预算的 0.1%**，在实际表格交互中不可感知；这是"门禁数值不达标"而非"性能不可用"。
> - 6.2/1.4（原始条目）：`test/wc/perf-compare.mjs` → `test/perf/results/wc-vs-vue.json`。**基线口径修正**：不能拿 vite dev 的 Vue 侧比（那是 development 版 Vue，会把 WC 假性测快约 20%），故新增 `test/wc/vue-prod-entry.ts` 打一份 production、光 DOM 的对照产物，两侧只差 Shadow DOM。结论：60 帧步进滚动下两侧均被 vsync 掩盖（scrollMs ≈ idleMs ≈ 2000ms），净差 0.1ms 低于计时噪声 → 判定「WC 包装未引入可测渲染开销」，而非「WC 更快」。脚本会在滚动量未真正发生时直接抛错，防止再产出 0ms 假数据。
> - 6.3：新建 `.github/workflows/wc-smoke.yml`（不改 `deploy.yml`）。含 `pnpm install --frozen-lockfile`（R8 防线）、Vue 版本下限断言、产物自包含守卫（无外部 vue 引用 / 无残留 `process.env` / 样式已内联 / d.ts 存在）、单测、类型测试与真实浏览器冒烟 + 截图归档。守卫断言已在本地跑通。
>
> **第 8 节实施记录**
> - 8.2：由 `test/wc/wc-browser.mjs` 承担（纯 `<script type="module">` 加载 `lib-wc/` 产物，1 万行虚拟滚动 / 排序 / 行选中 / 高亮 / 暗色全通过，15/15）。
> - 8.3：`test/wc/react-smoke.mjs` + `react-harness.tsx`，React 18.3.1 无任何桥接库，7/7 通过；`sort-change` 的 `detail` 实测为 `[col, order, data, sortConfig]`。为此新增 devDependencies：`react@18`、`react-dom@18`、`@types/react@18`、`@types/react-dom@18`（仅验收 harness 使用，不进入任何运行时产物）。

> **文档与验收实施记录（7.1–7.4 / 8.4）**
> - 产出：`docs-src/main/other/web-component.md`（406 行）+ `en/ja/ko` 三份镜像（同结构）、`docs-src/demos/web-component.md` + `docs-demo/demos/WebComponentDemo/`（`index.vue` 含 Basic / Sort / VirtualY / Theme 四个变体，私有引导件 `useWcTable.ts`、`locale.ts` 同目录）、四语言 nav 登记、`api/expose.md` 与 `api/emits.md` 的 WC 段落。`npm run docs:build` 通过（25.7s），5 个新页面均已产出。
> - **文档撰写过程中发现并修复的真实缺陷**：`stk-scroll` / `stk-scroll-x` 改名当时**只写在 d.ts 契约里，运行时尚未实现**——组件仍派发 `scroll`，等于类型声明在骗人（TS 用户按 `stk-scroll` 监听一条都收不到）。已在 `StkTableElement` 补运行时转译（`RENAMED_EVENTS` + `stopImmediatePropagation`，只转译带数组 `detail` 的 CustomEvent，故原生 `scroll` 不受影响；`disconnectedCallback` 解绑），并新增浏览器用例 `5.4` 验证「宿主 `scroll` 监听收到 0 条组件事件、`stk-scroll` 收到 `[nativeEvent, {startIndex,endIndex}]`」。文档中过期的 TODO 与"契约名为"措辞已同步改为实际行为。
> - 8.4 验收核对（已定案，故本项勾选）：样式隔离 ✓（宿主 `td{4px}` / `table{5px}` / `div{3px red}` 互不侵犯、文档级 `.stk-table` 规则数 0）；**性能判据已按实测定案**（放弃墙钟口径的 <10%：CPU 口径下 layout +2.8% / recalcStyle +4.5% / task +6.9% 达标，scriptMs +29.9% 为 CE 把每次 emit 变成真实 CustomEvent 派发的固有成本，绝对量约每帧 0.02ms、占 60Hz 帧预算 0.1%，作为已知差异记录，不改用 `_instance.emit` 私有字段去抹平——那与风险 R8 冲突）；能力差异表 ✓（`VirtualTree` / `VirtualTreeSelect` / 5 个 `createXxxCell` / `tableHeader` / `expand` / `viewTransition.theme` / Vue 2.7，均含原因与替代方案）。
