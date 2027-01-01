# 项目决策

## 2027-01-01 1.4.0 发布回归约束

- 行 DOM 可以换绑业务行；展开插槽按业务行 key 隔离，只有 `reuseCustomCell` 明确允许跨行保留自定义组件状态。高亮只回收本表创建的动画、CSS 类和定时器，保留业务和 FLIP 动画。回归用例见 `test/rowReuse.test.js`。
- 保留 1.4.0 直接渲染 `customCell` 的契约，旧插槽迁移见四语言 slots API。Vue 2.7 源码入口的模板不能使用 TS 断言，`defineProps` 需使用本地字面量；构建产物用 `pnpm test:lib` 单独严格检查，避免源码类型检查遗漏声明生成错误。

## 2027-01-01 移除 useFlash

- Flex 行布局启用后复测 useFlash 边际收益有限（仅横向 customCell 约 +5~9%，纯纵向/非虚拟等场景无稳定优势甚至回退），决定先下线该 feature：移除 `flash` prop、`useFlash` 导出/注册槽位/实现、文档、测试与基准脚本。
- 原实现与相关文档、测试、基准备份在 `history/useFlash/`；恢复时需同步还原 `StkTable.vue` 的 tbody 双分支、`features`/`registerFeature`/`index` 导出、`style.less` 及文档导航与测试引用。
- 保留内置单元格的 `STK_TABLE_INSTANCE_KEY` provide/inject 兼容逻辑，不随 useFlash 一并回退。

## 2026-12-30 表体自定义组件按列复用

- `reuseCustomCell` 返回独立描述对象，模板和 Flash 都直接渲染原组件。按槽位更新 props 可避免大步换窗时批量卸载和挂载；同一组件可在其他列继续使用默认生命周期。组件本地状态会随槽位保留，因此必须显式开启。

## 文档示例与回归验证

- `docs-demo` 的组件和类型均取当前 `src/StkTable`，禁止通过 devDependencies 引入已发布的自身包。此前 EditableCell 实际加载了 0.11.15，巡检无法覆盖当前实现。面向消费者的 Markdown 安装示例仍使用包名。
- 单测无法验证浏览器表格布局；虚拟滚动修改后按 [维护路线图](../../ROADMAP.md) 对生产文档运行 Playwright，保留真实宽度和可见内容断言。

## Flash 纯纵向虚拟滚动的合成与补窗

- 定高、无合并、原生滚动条的 Flash 纯纵滚不强制 `will-change: scroll-position`。Chrome trace 中完整呈现帧增加，但主线程累计耗时可上升，不能只按 TaskDuration 判断流畅度。截图行列位置、固定列一致；文字抗锯齿像素可变化。
- 快速纵滚仅在渲染窗口覆盖不住视口时提前补窗；滚动事件继续在 rAF 内合并发送。两者合测可避免甩滚时采样到缺行。按多行固定分组换窗虽能提高匀速平均 FPS，却加重慢帧；表体整体位移也未带来收益。
- Chrome 生产构建 A/B（基线 `4ea4448`，1 万行 × 30 列全 `customCell`，左右固定列，4 倍 CPU 降速）：默认滚轮路径 7 轮交错测试中位数为 30.0 → 46.2 FPS，P95 50.0 → 33.4 ms，主线程累计耗时 1146 → 1403 ms；快速甩滚 5 轮均未采到缺行。

## Flash 横向换列的 customCell 更新

- Flash 跟随 1.4.0 模板路径移除 `stkFoldIcon`、`stkTreeIndent`、`stkDragIcon`；Vue 可跳过 props 未变的保留格，不另写比较逻辑。非响应式行或列的额外字段变化，按现有契约同时替换对象和数组。
- Chrome 生产构建（基线 `801f4bf`，1 万行 × 50 列，左右固定列，4 倍 CPU 降速，7 轮交错中位数）：全 `customCell` 横滚 TaskDuration 1441 → 1081 ms，P95 33.4 → 16.8 ms。换入一列时保留格更新 242 → 0 次，挂载和卸载各 22 次，5 组截图一致。纯文本 11 轮复测未见稳定退化。

## 2026-12-25 普通定高虚拟行的更新边界

- 纵向虚拟化生效时，普通列的响应式行由内部 `PlainBodyRow` 独立渲染；保留原生 `tr`/`td` 和事件委托。横向虚拟化、自动行高、格选中、合并、内置特殊列或自定义单元格仍走通用路径。
- 行组件接收内部数据数组的引用：滚动换窗时保持引用稳定；业务替换数据源时，即使复用了同一个行对象，也会重新读取行内数据。不要改成仅比较行对象引用的 `v-memo`。
- Chrome 生产构建 A/B（1 万行 × 30 列、模拟 4 倍 CPU 降速、每轮 60 次操作、7 轮交错测试中位数）：原地更新 1 格 `405.2 → 28.0 ms`，每次更新 8 行 `448.3 → 70.2 ms`，纵向每次换入 1 行 `533.7 → 161.2 ms`。两个改值场景的主组件重渲染均从 60 次降至 0 次。计时到 Vue 完成 DOM 更新；滚轮输入的帧间隔 P95 两版均约 16.8 ms，不据此宣称帧率提升。

## 2026-12-25 横向滚动与 `customCell` 的更新边界（#93）

- `useFixedCol` 按列对象和顺序比较吸附、阴影、补边框状态；状态不变时保留数组引用。不能只比列 key，因为列配置可能被同 key 的新对象替换。
- 1.4.0 移除三个 `customCell` 侧插槽与 `CustomCellRenderer`，直接渲染组件。Vue 3 在表体的 `v-for` 内会把这些插槽编译为 `DYNAMIC_SLOTS`；独立包装又会增加整窗换行时的挂载开销。Chrome 生产构建 5,000 行 × 20 列全自定义格，纵向每次换入 30 行，7 轮中位数从包装版 5.1 ms 降到直接渲染的 3.6 ms。非响应式行、列需同时替换对象和数组，详见 CHANGELOG。
- 自定义格组合 `StkTreeIndent`、`StkTreeFoldIcon` 和 `StkDragHandle`。表体按 `data-stk-drag` 委托启动拖拽，从当前数据行读取绝对索引；不接管嵌套表格及业务自有的原生拖拽。
- Chrome 对比 1.3.2 发布包与修复产物：50 列 × 20 行、左右固定列、Y 轴虚拟化生效，五次窗口不变微滚和四次单列换窗的 `customCell` 调用从 2,720 次降到 68 次，均为新进入的单元格。这组数字不代表业务表的帧率。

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

## 2026-12-21 性能优化第一批：滚动帧无意义重渲染与浏览器基准扩展

落地内容：
- `useScrollbar.updateCustomScrollbar`：`showScrollbar` 仅在 x/y 布尔值真正变化时才替换对象引用。此前每帧赋新对象，模板读取 `showScrollbar.x/y` 导致开启 `scrollbar: true`（DOM 模式）时窗内微滚动也触发整表重渲染，抵消静默滚动优化。
- `useFixedCol.updateFixedShadow`：新增 `hasFixedColumn` computed；无固定列时清空一次残留状态后直接返回，不再每帧遍历表头与分配数组；有固定列时 `fixedShadowCols/fixedBorderLeftCols/fixedCols` 做数组浅比较，内容未变不换引用，避免 `fixedColClassMap` 重算与整表重渲染。
- `StkTable.getTDProps`：`cellKey` 延迟到合并列或 `cellActive` 分支才生成，普通列快速路径不再每帧每格做字符串拼接。
- `test/perf/browserApp` + `browserPerf.mjs`：扩展真实 Chrome 基准场景——scrollbar DOM 模式微滚、固定列稳定区间微滚、autoRowHeight 滚动、实时 dataSource 替换（视口内/外行）；窗口指纹同时包含横向与纵向虚拟窗口。

验证：
- 新增单测：`silentScroll.test.js`（scrollbar DOM 模式窗内微滚 render=0）、`fixedColClassMapRender.test.js`（固定列稳定区间微滚 render=0）。
- `pnpm exec vitest run`：33 文件 / 360 用例通过；`pnpm test:types` 通过。
- `node test/perf/browserPerf.mjs`：所有断言通过；scrollbar DOM 微滚与固定列稳定区间微滚「窗口未变却重渲染」均为 0。

---

## 2026-12-21 性能优化第二批：autoRowHeight 建树/索引与树形展平 O(n²) 修复

落地内容（保持最小改动）：
- `useVirtualScroll` 行高树缓存 `keyIndex` 改为懒构建（`Map | null`）：首次挂载/数据替换不再为全量行 eager 构建 `String(rowKeyGen(row))` 映射；仅 `setAutoHeight` 按 rowKey 定位或测量兜底时按需构建。
- `getAutoRowHeight` 在 `autoRowHeightMap` 为空时跳过 `rowKeyGen`/`String`/Map 查询（变高建树逐行调用是挂载热点）；建树循环不再创建全量 keyIndex Map，修剪仅在已有实测行高时执行。
- 变高测量优先用 `tr.dataset.rowI` 定位绝对行索引，`tr.offsetHeight` 单次读取；异常才回退懒 keyIndex。
- `getRowsHeight` 在变高/展开行模式下改为 Fenwick 树 `query(count)` O(log n)。
- `useTree` 的 `recursionFlat` 与 `expandNode` 改为共享结果数组 push，消除逐层 `concat` 的 O(n²) 复制；顺序与层级语义不变。

说明：曾实现过常量高度 `buildUniform` 快速通道与独立高度求值分支（50K mount 约 246→116ms），
但代码量偏大；已按简洁优先回退为上面的最小实现，仍保留明显收益。

验证与基准（happy-dom `scrollPerf.test.js`，基线与改动交替 3 轮取中位数）：
- autoRowHeight_10k mount：45.0ms → 34.1ms
- autoRowHeight_50k mount：246.0ms → 180.5ms
- autoRowHeight 滚动重算（scrollMid/scrollDeep）保持 0.02~0.03ms；setHeight 微秒级波动属噪声
- 新增单测：`autoRowHeightVirtualScroll.test.js`（getRowsHeight 树查询、data-row-i 测量、数据替换后 setAutoHeight 懒索引）、`treeFlattenOrder.test.js`（先序展平/expandNode 顺序）
- `pnpm exec vitest run`：34 文件 / 366 用例通过；`pnpm test:types` 通过；`node test/perf/browserPerf.mjs` 通过。

---

## 2026-12-21 合并单元格路径优化

落地内容：
- `useMergeCells`：`hiddenCellMap` / `hoverRowMap` / `hoverMergedCells` / `activeMergedCells` 改用 `shallowRef`，避免深层响应式代理；`hiddenCellMap`/`hoverRowMap` 只在 `buildHiddenCellMap` 中整体替换并同步填充完成，无需逐项响应。
- `useMaxRowSpan.updateMaxRowSpan`：每行先求局部最大 rowspan，只有 `>1` 的行才调用 `rowKeyGen` 并写入 Map，普通行跳过 rowKeyGen/Map 操作。
- 未把 `updateMaxRowSpan` 接到共享 `mergeCellsCache`：那会让挂载时创建 N × 合并列数的缓存条目，增加内存与 GC；当前优化保持零额外缓存条目。
- 新增 `test/mergeCellsHover.test.js` 回归 shallowRef 下合并单元格 hover/active 类更新。

验证：
- A/B（与上一提交对照，happy-dom scrollPerf 3 轮中位数）：合并类场景 mount 小幅下降（如 `mergeCells_colspan` 15.25→13.38ms、`all_features` 20.4→19.13ms），滚动重算维持 0.01~0.02ms；测试全量通过。

### 2026-12-21 回归修正

- 横向换窗也会改变合并覆盖范围。改由 `computed` 按当前行列窗口构造普通对象和 Set，渲染阶段不再补写。悬浮和选中各自按行键查当前映射，避免沿用旧窗口的 Set。
- DOM 行索引只在行键匹配时复用。测量和 `setAutoHeight` 都以树中旧值计算增量；清空高度不等于替换数据，只有后者才回收不在新数据中的键。
- 函数型 `expectedHeight` 可能读取非响应式数据，带 `top` 的对象式 `scrollTo` 在定位和上界计算前共用一次 O(n) 刷新。常规滚动帧仍用 O(log n) 树查询，不逐行重算。

---

## 2026-12-21 性能优化：tbody 命令式 DOM 渲染器（分支 perf/dom-renderer）

落地内容：
- 新增 `src/StkTable/useFlash.ts`：命令式 DOM tbody 渲染器，按 key 增量复用 tr/td，只更新变化属性/文本；首屏用 DocumentFragment 批量插入；同步写入 `trRef` 供 autoRowHeight 测量。
- `StkTable.vue`：tbody 模板增加 `v-if="flashEnabled"` 空 tbody + 原模板 `v-else` 分支；`buildFlashModel` 复用 `getTRProps/getTDProps/getBodyColumns` 等既有渲染语义；无合并列时按行缓存描述对象（仍读取行属性与单元格原始值以维持响应式依赖）；`--row-height` 改用 `rowHeightCss` computed 避免 virtualScroll triggerRef 触发整表重渲染。
- 自动回退条件：`customCell`、非 `seq` 的 `col.type`（tree/expand/dragRow）、`scrollRowByRow`、`fixedMode && headless && virtual`。`areaSelection` 经单测验证可在 DOM 路径工作。
- 基准 A/B 开关：`window.__STK_FORCE_VUE_BODY__ = true`（仅测试页使用）。

关键决策：
- 不更换 Vue 框架，也不拆 Web Component 内核：收益来自「tbody 不再走每帧 vnode 重建/patch」，保留 Vue API 与组件回退路径，重写成本与兼容风险最小。
- `watchEffect` 用默认 pre-flush，不用 `flush: 'post'`：实测 post 队列会显著抬高 TaskDuration；首屏另用 `onMounted(sync)` 同步渲染（也满足单测同步断言）。
- 行级缓存只在无 mergeColumns 时启用（合并涉及 hiddenCellMap/aboveViewportColumnMap 等动态结构）；缓存失效由 effect 内显式读取的响应式依赖 + 原始值比较驱动，并补充原地响应式修改与模板/ DOM 切换回归测试。

验证（见 `test/perf/DOM_RENDERER_REPORT.md`）：
- 真实 Chrome：非虚拟 500×20 mount 319→205ms；非虚拟更新帧间隔 72→21ms；30 列固定列滚动 TaskDuration -31%；4x CPU 降速 30 列滚动平均帧间隔 44.9→28.4ms；滚动换窗组件 render 60→0，DOM mutation 8→4。
- `npx vitest run` 36 文件 / 384 用例通过；`pnpm test:types` 通过；`domEquivalence.mjs` 与 `browserPerf.mjs` 通过。

---

## 2026-12-22 DOM 渲染器迭代二：接管 customCell（Vue 3）

落地内容：
- `useFlash.ts` 支持 `component` 单元格：通过 `render(vnode, td)` 挂载/更新 Vue 3 自定义单元格组件；单元格/行移除、回退模板、组件卸载时 `render(null, td)` 卸载；在 `td` 容器内增量 patch props 而非重建组件实例。
- 新增 `src/StkTable/context.ts` 的 `STK_TABLE_INSTANCE_KEY`：StkTable setup `provide` 自身实例；命令式自定义单元格 vnode 使用扩展 `appContext`（`provides = Object.create(appContext.provides)` + key）注入实例；内置 `createFilterCell` / `createCheckboxCell` 查找 StkTable 实例时优先 `inject`，再回退 parent 链。
- customCell 列的 `cellValue` 纳入行缓存原始值对比，原地修改响应式行数据会增量更新组件 props；新增 5 个 DOM 渲染器回归用例（props 更新、内部状态保持、卸载/回退卸载、列切换等）。
- 空数据提示改为 `noDataVisible` computed 等值短路（内部 dataSourceCopy 变更不再无意义重渲染）。
- Vue 2.7 无 `render` API：通过 `import * as VueRuntime from 'vue'` 动态检测，检测失败时存在 customCell 自动回退模板路径。

关键取舍：
- 不用 `createApp` 挂载每个单元格（应用实例开销大、无 StkTable 上下文）；用 `render(vnode, td)` + appContext provides。
- 不接受自定义单元格手动 `getCurrentInstance().parent` 链在 DOM 路径失效；内置组件已改用 inject，文档/报告注明该边界。

验证（详见 `test/perf/DOM_RENDERER_REPORT.md`）：
- 4x CPU 降速 customCell 滚动平均帧间隔 32.1→16.6ms（TaskDuration 3893→1547ms，-60%）；customCell 更新平均帧间隔 25.8→16.5ms（Task 802→336ms，-58%）。
- 正常 CPU customCell 滚动 TaskDuration 849→708ms（-17%）；非虚拟更新收益保持。
- `npx vitest run`：36 文件 / 386 用例通过；`pnpm test:types` 通过；`domEquivalence.mjs` 6 场景（含 customCell）通过；`browserPerf.mjs` 通过。

---

## 2026-12-22 DOM 渲染器迭代三：抽成可选 feature + 显式 opt-in

落地内容：
- 将原 `src/StkTable/useFlash.ts` 与 `StkTable.vue` 内的 DOM 描述模型/行缓存/render 桥接全部收拢到 `src/StkTable/features/useFlash.ts`，导出 `useFlash` / `useFlashName`（`@__PURE__ Object.assign` 挂 `MY_FN_NAME`），并从 `src/StkTable/index.ts` 公开导出。
- `registerFeature.ts` 的 `ON_DEMAND_FEATURE` 增加 `useFlash` 槽位与 disabled stub（未注册且传了 `flash` 时 warn 并回退模板）。
- StkTable 新增 prop `flash?: boolean`（默认 false）；`ON_DEMAND_FEATURE[useFlashName](ctx)` 只在 setup 取 `{ enabled, tbodyRef }`，模板 tbody 仍保留 `v-if/v-else` 双分支；vnode 路径下 `--row-height` 保留原表达式，默认行为与改动前一致。
- `useFlash` 内通过 `getCurrentInstance().appContext` 构造自定义单元格 vnode 的 `appContext`（provides 注入 `STK_TABLE_INSTANCE_KEY`），不再在 StkTable setup 无条件 provide；内置单元格 inject 优先、parent 链兜底。
- 基准/测试：browser-app 注册 feature 并传 `flash`；domPerf `--vue-body` 将 prop 置 false；domEquivalence 切换 `flash`；flashRenderer 测试全部 opt-in 并新增滚动 render=0 用例；silentScroll 恢复原 vnode canary。

取舍：采用与 `useAreaSelection` 相同的“注册 + prop”双开关模式（默认 bundle 不包含 DOM feature 实现，vnode 路径不变）。


---

## 2026-12-22 prop 重命名：`domBody` → `flash`

公开 prop 由 `domBody` 重命名为 `flash`（默认仍为 false），用于开启 DOM tbody 渲染 feature；同步更新 `StkTable.vue`、feature 实现、registerFeature stub、文档/四语言 API、llms、测试与基准脚本。随后 feature hook 由 `useDomBody` 重命名为 `useFlash`，内部类型/标识统一为 `Flash*` / `flashEnabled` / `flashTbodyRef`，文档页及路由由 `table/advanced/dom-body` 改为 `table/advanced/flash`。


---

## 2026-12-22 feature 重命名：`useDomBody` → `useFlash`

公开 feature/hook 统一由 `useDomBody` 重命名为 `useFlash`（导出 `useFlash` / `useFlashName`，文件 `src/StkTable/features/useFlash.ts`）；内部类型与标识同步改为 `FlashRenderItem` / `FlashCellDesc` / `FlashTrDesc` / `createFlashRenderer` / `flashEnabled` / `flashTbodyRef` 等。VitePress 文档页由 `table/advanced/dom-body` 改为 `table/advanced/flash`，四语言侧边栏、API 链接、测试与性能脚本同步更新；prop 仍为 `flash`。
