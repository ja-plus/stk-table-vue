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

---

## 2026-12-09 Claude `/code-review` 会话评估（会话 15be8cea）

该会话对 `fc151c8`（thead 拖拽高亮修复）做多 agent 审查。其中三条被标为「P0」的结论经实测均不成立，**不要**按原建议修改：

- `useThDrag.ts` 的 `th.getAttribute('draggable') === 'true'`：Vue 3 对 `draggable` 走 `patchAttr`（`shouldSetAsProp` 明确排除该 key），渲染出的 attribute 就是字符串 `'true'/'false'`，原判断正确。改成 `th.draggable === true` 也等价，但 `onThDragStart` 需额外拒绝嵌套 draggable 的冒泡（`e.target !== th`），否则自定义表头内的 draggable 元素会误启动整列拖动。
- `onHeadDrop` 提前 `return`：行拖到表头「插入到第 0 行」依赖 `onTrDrop(e, 0)`，提前返回会直接丢掉该功能。`onThDrop` 已有 `if (!draggedTh) return` 保护，不存在 double-emit `col-order-change`。
- `onHeadDrop` 的 `if (e.target.closest('thead')) return`：同上，且条件恒真，等于把功能删掉。

实际落地的小改动：
- `useThDrag.onThDragStart`：拒绝嵌套 draggable 的 dragstart 冒泡，并在 `th` 不可拖拽时直接返回。
- `useTrDrag`：删除只写不读的 `oldThead` 死状态。
- 新增 `test/dragDrop.test.js` 覆盖：th draggable 属性、dragover 高亮/dragleave 清除/drop 单次事件、行拖入表头清高亮并插入首行、自定义表头嵌套 draggable 不误触发列拖动。

---

## 2026-12-14 `scrollbar` 默认值保持 `native`，`native-proxy` 仅作为可选项

`scrollbar.mode` 新增了 `'native-proxy'`（独立原生滚动区，与主表双向同步）。原计划把它设为不传 `scrollbar` 时的默认值，**已撤回**：

- 不传 / `false` / `mode: 'native'` 仍使用主表原生滚动条；`true` / 对象省略 `mode` 仍为 DOM 滑块。
- 原因：默认值变更会让现有用户在 `.stk-table` 上用 `::-webkit-scrollbar` 定制的主表滚动条样式静默失效，属于无提示的视觉回归。
- 联动逻辑随之回退：`isExperimentalScrollY` 不再判断 `props.scrollbar !== undefined`，只有 `scrollbarOptions.enabled` 为真时才与 `scrollRowByRow` 联动升级。

以后若要改默认值，需先解决 CSS 定制样式的迁移路径（文档、CHANGELOG 需按 breaking 标注）。

---

## 2026-12-19 响应式准则：`watch` 只用于副作用，不用于状态同步/派生

将「响应式与 watch 使用准则」写入 `AGENTS.md`，仓库内统一执行：

- 派生状态用 `computed`；父子同步用 props / `emit` / `defineModel`；响应事件用事件处理器。禁止 `watch(source, v => local.value = v)` 这类手写派生，也不要 `watch` prop 回写本地 `ref`。
- `watch` / `watchEffect` 只用于对外部变化执行副作用（DOM 测量与同步、第三方库同步、事件监听增删、防抖请求、埋点）。数据源在组件外部且没有可拦截写入入口时才使用。
- `watch` 源尽量窄，多个相关监听合并；能用 `watchEffect` 自动收集依赖就不手写依赖数组。
- 避免 `deep: true` 与 `flush: 'sync'`，确需使用时在注释中说明理由；操作 DOM 用 `flush: 'post'`。
- 回调内的异步逻辑要处理竞态与清理（`onCleanup`）。
- 缓存/派生结果不要靠命令式 `clear()` 配合 `watch` 时序失效；优先让失效成为响应式依赖的一部分（版本号 `ref` + `computed`、按数据源身份分桶）。

依据：`useMergeCells.ts` 为修复「取消合并后视口上方行仍按旧合并信息渲染」，把清缓存放进 `flush: 'sync'` watch 并依赖 pre watcher 求值顺序——这类时序约定脆弱且难排查，属于拿 `watch` 做缓存失效的反面例子。同期发现 `useAutoResize.ts` 有两个做同样事情的 `watch`，以及 `watch(() => tableContainerRef, ...)`（监听 ref 对象身份而非值，回调永不触发）的死代码。

---

## 2026-12-20 Vue 3.6.0-rc.20 + Vapor 模式性能评估

在 `vapor` 分支把 Vue 全家桶从 `3.6.0-rc.6` 升到 `3.6.0-rc.20` 并实测（真实 Chrome/Playwright，见 `test/perf/vapor-bench.mjs`）：

- **依赖坑**：`@vitejs/plugin-vue` 不能升到 `6.1.2`——它从 vite 导入 `isFileLoadingAllowed`，VitePress 1.6.4 内部锁的 vite@5 不提供该导出，会导致 `pnpm docs:build` 直接失败；保持 `6.0.5`。
- **Vapor 收益（中位数，多轮交错 A/B）**：
  - 实时数据更新（30 轮 × 50 行）：5.8ms vs 56.6ms，约 **-90%**（Vapor 细粒度 renderEffect 只 patch 变更文本，无需整表 vdom diff）
  - 横向 virtualX 滚动 60 帧：12.5ms vs 17.2ms，约 **-27%**
  - DOM mutation 数：纵向 1404 vs 3972、横向 190 vs 542，均约 **-65%**
  - 纵向 10K 滚动 60 帧 JS 耗时、各类 mount 耗时：两者在噪声内（±10~15%），无显著差异
- **happy-dom 单测不可用**：vitest 默认解析 `vue` 的 node/CJS 入口（无 `template`/`defineVaporComponent` 导出）；强行 alias 到 esm-bundler 后，happy-dom 的 `<template>.innerHTML` 无法解析 `<tr>/<td>` 等表格元素（`firstChild` 为文本），Vapor `template()` 直接 `cloneNode` null 崩溃。Vapor 组件只能靠真实浏览器验证。
- **`browserPerf.mjs` 失效**：它依赖 vdom 的 `el.__vueParentComponent` 挂载点 hook `render`，Vapor 组件实例不挂该属性；且宿主 App 是 vdom，需 `app.use(vaporInteropPlugin)`（已补到 `test/perf/browser-app/main.ts`）。
