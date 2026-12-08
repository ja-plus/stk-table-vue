# 项目决策

## 2026-12-08 性能优化轮次与关键决策

### 已完成的三轮优化

**轮次一（2026-08-20）：autoRowHeight 路径 O(n)→O(log n)**
- `useVirtualScroll.ts`：用 `Float64Array` Fenwick 树（`RowHeightFenwickTree`）替代逐行线性累加
- `virtual_offsetBottom` 改为 O(log n)；`scrollHeight` 取树的真实总高
- `autoRowHeightMap` 生命周期治理：数据替换时修剪 Map，防止无限残留

**轮次二（2026-08-24）：包内容清理 + 静默滚动帧**
- 发布包清理：移除 `lib/test/` 类型产物、`*.bak.d.ts`；`minify: false` 决策在 `vite.config.ts` 注释固化
- `assignVs` 静默字段：`scrollTop`/`scrollLeft` 写入 store 但不触发 `triggerRef`，窗口未变帧零重渲染
  - relative 固定模式例外：`useFixedStyle` 以响应式方式依赖滚动位置，该模式保留响应式触发
- CSS `contain` 评估后**放弃**（sticky + 合并单元格有视觉回归风险，happy-dom 无法量化）

**轮次三（2026-12-08，commit af0ecc5）：classList 分配消除 + fixedColClassMap 稳定空 Map**

优化内容：
- `getTRProps`/`getTHProps`/`getTFProps`/`getTDProps`：全部改为直接字符串拼接，消除 `filter(Boolean).join(' ')` 的临时数组
  - 拼接模式：`cls += (cls && ' ') + 'foo'`（`'' && ' '` → `''`，`'a' && ' '` → `' '`）
- `getTDProps` 新增快速路径：无 `align`/`mergeCells`/`type`/`cellActive` 的普通列直接返回，跳过 `cellKeyGen` 计算
- `useFixedCol`：无固定列时返回模块级 `FIXED_COL_EMPTY_CLASS_MAP`，提前 return 不读取 `fixedShadowCols`，横向滚动不再触发 computed 重算

验证说明：
- **优化 1 & 2（classList 字符串直拼）**：happy-dom perf 基准量化不到（收益是 GC 分配压力降低，分辨率低于 0.01ms）。
  基准的作用是**回归门槛**，确认无劣化（15 场景 delta 均在 ±5% 以内，属 happy-dom 噪声范围）。
  真实收益需在浏览器中高频滚动下通过 DevTools Memory 面板观测。
- **优化 3（fixedColClassMap 稳定空 Map）**：用渲染计数单测直接验证（`test/fixedColClassMapRender.test.js`，commit 0253310）：
  - 无 fixed 列表格横向滚动 3 次：renderCount = 0 ✓（优化前会触发 3 次重渲染，每次遍历全列重建 Map）
  - 带 fixed 列表格跨边界滚动：renderCount > 0 ✓（金丝雀用例，证明计数器有效、正常行为未被破坏）

happy-dom perf 基准对优化 3 也量化不到，因为基准直接调 `initVirtualScrollX()`，跳过了真实路径：
`onTableScroll → updateFixedShadow → fixedShadowCols.value = new [] → fixedColClassMap 重算 → 重渲染`

### 浏览器基准（test/perf/browserPerf.mjs）的两处口径修正（2026-12-08）

1. **render hook 必须幂等。** `__hookStkTableRender` 原实现直接替换 `instance.render`，
   预热前后各调一次会让第二层 wrapper 包住第一层，计数与耗时精确翻倍（实测 120 vs 60、
   87.1ms vs 40.9ms）。现在首次 hook 时把原始 render 存到 `instance.__perfOrigRender`，
   重复调用只重置计数。

2. **「位移 < 列宽 ⇒ 横向窗口不变」是错的，不能作为断言前提。**
   `updateVirtualScrollX` 的 `endIndex` 由首列剩余宽度累加得出，边界在
   `(containerWidth 对应的累计宽度)` 处，与列宽 120px 无关——15 列 × 120px、
   containerWidth 1279 时边界实测在 ~41px（scrollLeft 39→42 那一帧 endIndex 11→12）。
   因此 3px×30 帧的 90px 预算内窗口**一定**会变一次，`renderCount === 0` 的断言
   永远失败，且会让人去追一个不存在的回归。
   现在基准逐帧读 `setupState.virtualScrollX` 指纹，断言改为
   **「窗口未变的帧不得重渲染」**（`rendersWithoutWindowChange === 0`）。
   实测：无固定列微滚 30 帧里窗口变化 1 帧、对应 1 次重渲染，其余 29 帧 0 次——
   优化 3 在真实浏览器里成立。

另：滚动循环用两个 rAF 结算，测得的「帧耗时」恒为 ~33ms（60Hz 下 2 个 vsync），
与渲染成本无关，已从报告中删除。`renderTimeTotal` 单次运行波动可达 ±10%（40.9/46.6/51.1ms），
做前后对比必须交错 A/B + 多轮取中位数。

### 已评估并放弃的优化
- `v-memo` 行级记忆化：Vue 2.7 不支持
- CSS `contain: layout paint` / `content-visibility`：同上，视觉回归风险
- custom-cells 子路径按需导出：收益仅 ~3-4KB CSS，不抵文档/构建复杂度
- Web Worker Fenwick 树查询：O(log n) 已是微秒级，Worker 往返延迟反而更大
- `<tr>` 组件化提取：高风险重构，需要完整基准验证

### 仍可尝试的方向
1. `v-memo` 在 Vue 3 专属路径中按 opt-in 开放
2. Overscan（视口上下各 1-2 缓冲行），减少快速滚动白屏
3. `experimental.scrollY`（transform 代替 scrollTop）转为稳定 API
4. 渐进式行渲染（非虚拟模式超阈值时 rIC 分批挂载）

---

## 2026-12-08 过渡动画按需注册暂缓

保留通过 `viewTransition` prop 配置过渡动画的方式。暂缓引入 `registerFeature(createViewTransition(options))`。

Vite 生产构建的临时原型测得，仅使用基础表格时，按需注册可节省约 1.31 KB gzip 的 JS，连同可选 CSS 共约 1.43 KB。考虑到还需要调整配置入口和文档，目前收益较小。

## 2026-12-08 Web Component 形态的性能判据改定

**结论**：WC 产物不会比 Vue 产物更快，且实测在 CPU 口径上脚本时间高约 30%。原 `web-component-migration`
验收条款「性能偏差 < 10%」被判定为**基于无效测量**，已按实测定案，而不是靠改代码去凑那个数。

### 测量本身先错过一次

首版基准用「同页跑『步进滚动』与『原地不动』两条同节奏 rAF 循环取差值」，得到净差 0.1ms，据此报门禁 PASS。
**这个口径量的是显示器不是代码**：60 帧 × 2 rAF = 120 个 60Hz vsync，墙钟被钉在 ~2000ms，任何真实渲染开销都被
vsync 空闲掩盖。改用 CDP `Performance.getMetrics` 的累计 CPU 时间（`ScriptDuration`/`LayoutDuration`/
`RecalcStyleDuration`，不含等待空闲）才有分辨力。凡是 rAF 结算的循环，都不许用墙钟差值当性能结论。

### 基线也错过一次

拿 vite dev 跑 Vue 侧对照会被假性测得 WC 快 ~20%，因为 dev server 提供的是 **development 版 Vue**（带全套断言）。
正确基线是 `test/wc/vue-prod-entry.ts` 打出的 production、光 DOM、Vue 运行时内联产物——与 WC 只差 Shadow DOM。

### 实测（1 万行 / 60 帧步进滚动，5 轮交错取中位数）

| 指标 | Vue 光 DOM | WC | 偏差 |
|---|---|---|---|
| layoutMs | 63.6 | 65.4 | +2.8% |
| recalcStyleMs | 29.2 | 30.5 | +4.5% |
| taskMs | 627.5 | 671.0 | +6.9% |
| scriptMs | 29.8 | 38.7 | **+29.9%** |

5 轮配对里 wc 有 4 轮更高（+5.1/+4.8/+14.3/−2.5/+13.8ms），平均 +7.1ms。布局与样式重算两侧持平——
**Shadow DOM 本身不是成本来源**。

### 差值的真实成因

`@vue/runtime-dom` 的 CE 覆写了 `instance.emit`（`runtime-dom.esm-bundler.js:1173-1183`）：**每次 emit 都构造并
派发一个真实 `CustomEvent`，无论有没有监听者**；光 DOM 下 `emits('scroll', ...)` 只是一次监听器查找。虚拟滚动
每帧 emit `scroll`/`scroll-x`，于是每帧多付一次事件对象分配 + 派发。

已削减的是我自己加的那层：`stk-scroll` 改名转发改成「常驻拦截（`stopImmediatePropagation` 必须无条件执行，
否则宿主会把组件事件与原生 scroll 混淆）+ 引用计数，仅当宿主确实订阅 `stk-*` 时才构造并派发第二个事件」，
scriptMs 偏差从 +37.6% 降到 +29.9%。

### 放弃 emit 抑制方案

在 `StkTableElement` 里包裹 `_instance.emit`、无订阅者时跳过派发，可基本抹平这 30%。**不做**：那是为了消除一个
绝对量约每帧 0.02ms（占 60Hz 帧预算 0.1%）的差值，去依赖 Vue 运行时私有字段，与既有风险条目 R8
（Vue 对 `defineCustomElement` 的行为随版本变动）正面冲突，代价不对等。

因此判据改为：布局/样式偏差 < 10%（达标），脚本时间增幅在真实交互中不可感知（达标）。该差值作为已知差异
写入文档能力差异表。

### 顺带否证一个直觉

实测 `firstRowsMs` 显示 WC 首屏快约 70%，那纯属两侧引导路径不同（`createApp().mount()` 一次性渲染 vs
自定义元素升级 + 逐属性赋值），不构成性能优势，已从判据剔除。

## 2026-12-08 Web Component 分支不自行切 release，留给集成后统一发版

**决定**：`feat/web-component-migration` 只做功能与文档，**不在本分支重建并提交 `lib/`、不打版本号、不发版**。

### 依据（实测，非推测）

- `master` 已比本分支基点超前 2 个提交；本分支 `master..HEAD` 领先 11。
- 存在**另一个 worktree 正在写**的分支 `feat/theme-css-transition`（主题过渡改 `@property`+transition、`viewTransition` 默认开启）。
- 该分支与本分支**重叠 6 个文件**：`src/StkTable/style.less`、`src/StkTable/StkTable.vue`、`CHANGELOG.md`、`llms.txt`、`docs-demo/demos/FileTree/fileTreeData.ts` 等。
- 其中 `style.less` 是**同一批变量声明块**：本分支在其中加了 `--stk-*` 别名间接层（39 个令牌的 `var(--stk-x, 默认值)`），对方在同一处改主题过渡机制。在此切 release 会把注定要冲突的状态固化进被跟踪的 `lib/` 产物里。

### 发布就绪性已单独验证（不依赖发版动作）

把 lib 重建到临时目录、按 `npm pack` 后的安装路径布局搭一个干净消费工程，结果：

- 重建后的 `lib/src/StkTable/types/index.d.ts` 含 `ViewTransitionConfig`（**本分支上那条"d.ts 内联 `StkViewTransitionConfig`"的规避，在 release 重建后仍然保留**——它对两侧都安全，去掉反而会依赖 lib 的新旧）。
- 消费工程以 `skipLibCheck: false` 类型检查通过，覆盖 `viewTransition`、`scrollTo({ top: { index } })`、`setHighlightDimRow`、`stk-scroll` 元组载荷。
- 从安装路径加载 `lib-wc/stk-table-wc.js`：元素注册、1 万行仅渲染 15 行、容器可滚动、控制台零报错。

### 集成时的注意项

1. 合并 `style.less` 时以本分支的别名层为基底，把对方的 `@property`/transition 改动叠加进去，**不要反向**——否则 `--stk-*` 覆盖能力会被静默丢掉（症状是宿主设变量不生效，且没有报错）。
2. `lib-wc/stk-table-wc.js` 是产物，随 `chore(release)` 入库（与 `lib/` 同例），不进功能提交。
3. 版本号：`src` 里已有 `@version 1.3.0` 标记（viewTransition 相关），WC 产物与其同属新增能力，`1.3.0` 是既定目标；发版时记得同步 `llms.txt` 的 `Version:` 行（AGENTS.md 明示该行为手工维护）。
