# Design: view-transition-animations

## Context

见 proposal.md - Why。现状事实与约束：

- 列交换在 `useThDrag.handleColOrderChange` 中一次性 `emits('update:columns')`；行交换在 `useTrDrag.onTrDrop` 中一次性替换 `dataSourceCopy`；树/展开行在 `useTree.privateSetTreeExpand` / `useRowExpand.setRowExpand` 中一次性改 `dataSourceCopy`；主题由 `props.theme` 外部控制，渲染为根节点 `light`/`dark` class。均为"离散状态切换"，适合 View Transitions。
- 模板中 `tr` 按 `item.key`（行数据 key）、`td/th` 按 `colKeyGen(col)` keyed，**换序后 DOM 节点原地复用并移动**——这是能做元素级 morph 的基础，无需 `match-element`。
- 虚拟滚动下只渲染视口内行；横向虚拟时列有 spacer/placeholder。可命名的元素数量与视口成正比，天然有上限。
- 本库支持 Vue 3 与 Vue 2.7，零运行时第三方依赖；`registerFeature.ts` 的按需机制针对可开关的独立 feature（如 area-selection），本能力只是一个 prop + 内部 hook 接入，不走该机制，与排序/拖拽同级实现。

## Goals / Non-Goals

**Goals:**
- 列交换、行交换：被拖元素从旧位置滑动到新位置（morph），其余内容容器级 cross-fade 兜底。
- 展开收起、主题切换：容器级 cross-fade。
- 默认关闭；关闭路径零开销零行为变化；不支持/减动效环境静默降级。

**Non-Goals:**
- 排序（sorter）、筛选动画；滚动、列宽调整、键盘导航等连续交互动画；`match-element` 依赖；动画时长以外的曲线自定义（留 API 余地但不实现）。

## Decisions

### D1: 实现为普通 prop + `useViewTransition.ts`，不走 registerFeature

`registerFeature` 面向"未注册即整体不存在"的重量级功能。VT 动画是对既有功能的装饰性包装，依赖方（thDrag/trDrag/tree）本身就常驻，拆成独立 feature 反而要求先注册才有拖拽——不合理。故仅新增 prop，逻辑集中在 `src/StkTable/useViewTransition.ts`，向各 hook 暴露一个 `withVT(key, updateFn)` 包装函数。

### D2: 容器级 morph（单一命名元素）作为本期落地方案

- 过渡开始时给根容器 `.stk-table` 临时打一个唯一 `view-transition-name`（如 `stk-vt-<uid>`），并在 CSS 中把该命名分组的 old/new 动画覆盖为纯交叉淡化（`animation: none` 关闭默认的缩放/位移动画，仅保留 opacity 混合），时长取 `--stk-vt-duration`。
- 因为只命名一个元素、且容器是普通 `div`（非 table-internal box），此方案在支持 VT 的浏览器上稳定可用，四种交互（列/行交换、展开收起、主题切换）共用同一套 `withVT` 封装，只是触发的状态更新函数不同。
- 命名在触发点**同步**打好（旧快照在 `startViewTransition` 调用瞬间捕获），在 `transition.finished` / `aborted` 后统一移除，并对 `ready` reject（重名）做捕获回退。

### D3: 逐元素 morph（被拖行/列飞到新位置）本期不做——记录原因

曾计划给被拖列/行的单元格 wrapper 打临时命名实现"滑动到位"。否决/延后原因：

1. `view-transition-name` 需要目标元素能建立独立快照盒；`tr`/`td`/`th` 属 table-internal box，Chromium 对其应用命名不稳定（crbug 记录的行为限制），不能依赖。
2. 退而命名单元格内的块级 `div.table-cell-wrapper`：`insert` 模式下拖一列会位移整段列 × 全部可视行，快照组数不可控（数十~数百），性能与视觉（每格独立位移、彼此脱节）都不理想。
3. 逐元素位移本质是 FLIP，与"零依赖 + 虚拟滚动 DOM 复用"的架构摩擦大，收益仅覆盖"被拖元素不跟丢"，而容器级 cross-fade 已能消除硬跳变带来的视觉断裂。

后续若要做，独立成一个 change，走"被拖元素用 CSS transform 自绘 FLIP + 数据更新前 await 动画完成"的路线，不依赖 VT。D2 的 `withVT` 结构不阻碍此项叠加。

### D4: 主题切换用 `flush: 'sync'` watcher

`props.theme` 是外部受控 prop。默认 watcher 在 DOM 更新后触发，旧状态已丢失，快照无差可捕。用 `watch(() => props.theme, cb, { flush: 'sync' })`：回调在子组件重渲染前触发，先 `startViewTransition`（捕获旧主题画面），回调体内 `await nextTick()` 等新主题 DOM 落地。降级：若同步时序在个别更新场景（父组件同帧改多表）不稳，退化为 `flush: 'post'` + `flushSync` 不可行时直接无动画执行，功能不受损。

### D5: API 形状

```ts
type ViewTransitionConfig = {
  colOrderChange?: boolean;  // 默认 false
  rowOrderChange?: boolean;  // 默认 false
  rowExpand?: boolean;       // 默认 false
  theme?: boolean;           // 默认 false
  duration?: number;         // 默认 250(ms)，写入根节点 CSS 变量 --stk-vt-duration
}
// props.viewTransition?: boolean | ViewTransitionConfig  // 默认 false
```

`true` = 全开。归一化为 computed 在 `useViewTransition.ts` 内完成。

### D6: 降级与并发的统一收口

所有过渡只经由一个内部函数 `runVT(updateFn)`：

1. 环境无 `document.startViewTransition` 或 `matchMedia('(prefers-reduced-motion: reduce)')` 命中 → 直接执行 `updateFn()`；
2. 有 VT：同步命名 → `const t = doc.startViewTransition(async () => { updateFn(); await nextTick(); })`；
3. `t.finished.finally(cleanupNames)` 且监听 `t.abort`/`skipTransition`；`ready` reject（重名冲突）时捕获并立即结束过渡；
4. 组件卸载时若仍有 in-flight 过渡，`cancel()` 并清理。

SSR：`typeof document === 'undefined'` 时等同于不支持路径。

### 受影响文档页面

- `docs-src/main/api/table-props.md`：`viewTransition` prop 条目（中/ en / ja / ko）
- 新 demo `docs-demo/view-transition.vue` 与 `docs-src/main/table/advanced/`（或 guide 内示例嵌入）四语言
- `CHANGELOG.md`；`AI-API-REFERENCE.md` 浓缩手册

## Risks / Trade-offs

- [tr/td 上 `view-transition-name` 在部分 Chromium 版本无效] → D3 的双路径 + 实测 spike；最坏情形退 wrapper 方案，视觉几乎无差。
- [VT 快照期间 sticky 固定列/横向虚拟 spacer 的旧快照位置可能不精确（fixed 元素被按视口快照）] → 动画时长短（250ms），固定列旧快照与新快照内容一致，视觉上仅位移元素有差异；实测评估，必要时列 morph 跳过固定列。
- [D4 的 sync watcher 与父组件批量更新竞态] → 冲突表现为个别场景无动画（功能正确性不受影响），文档注明主题动画为 best-effort。
- [用户数据 key 含非法 custom-ident 字符导致命名无效] → 统一 `sanitizeIdent(uid + key)`：仅保留 `[a-zA-Z0-9_-]`，前缀字母，超限截断 + 短哈希防碰撞。
- [prefers-reduced-motion 在过渡中动态改变] → 不处理，下次过渡重读。
- [多次快速触发] → 原生 skip 语义 + cleanup 幂等；见 spec 场景。

## Migration Plan

纯增量：默认关闭，无破坏性变更；回滚即移除 prop 与 hook 接入。发布为 minor 版本。

## Open Questions

- `duration` 是否需要按动画类型分别配置（如 `duration: { colOrderChange: 200 }`）——先单一值，文档中说明，视反馈扩展。
