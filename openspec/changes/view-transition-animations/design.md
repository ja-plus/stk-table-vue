# Design: view-transition-animations

## Context

见 proposal.md - Why。现状事实与约束：

- 列交换在 `useThDrag.handleColOrderChange` 中一次性 `emits('update:columns')`；行交换在 `useTrDrag.onTrDrop` 中一次性替换 `dataSourceCopy`；树/展开行在 `useTree.privateSetTreeExpand` / `useRowExpand.setRowExpand` 中一次性改 `dataSourceCopy`；主题由 `props.theme` 外部控制，渲染为根节点 `light`/`dark` class。均为"离散状态切换"，适合动画化（交换/展开用 FLIP 位移，主题用 View Transition）。
- 模板中 `tr` 按 `item.key`（行数据 key）、`td/th` 按 `colKeyGen(col)` keyed，**换序后 DOM 节点原地复用并移动**——这是能做元素级 morph 的基础，无需 `match-element`。
- 虚拟滚动下只渲染视口内行；横向虚拟时列有 spacer/placeholder。可命名的元素数量与视口成正比，天然有上限。
- 本库支持 Vue 3 与 Vue 2.7，零运行时第三方依赖；`registerFeature.ts` 的按需机制针对可开关的独立 feature（如 area-selection），本能力只是一个 prop + 内部 hook 接入，不走该机制，与排序/拖拽同级实现。

## Goals / Non-Goals

**Goals:**
- 列交换、行交换：受影响元素真实位移（FLIP，从旧位置滑到新位置）。
- 展开收起：下方行推移 + 新增行淡入；主题切换：容器交叉淡化（View Transition）。
- 默认关闭；关闭路径零开销零行为变化；不支持/减动效环境静默降级。

**Non-Goals:**
- 排序（sorter）、筛选动画；滚动、列宽调整、键盘导航等连续交互动画；`match-element` 依赖。

## Decisions

### D1: 实现为普通 prop + `useFlip.ts` / `useViewTransition.ts`，不走 registerFeature

`registerFeature` 面向"未注册即整体不存在"的重量级功能。动画是对既有功能的装饰性包装，依赖方（thDrag/trDrag/tree）本身就常驻，拆成独立 feature 反而要求先注册才有拖拽——不合理。故仅新增 prop，逻辑集中在 `useFlip.ts`（向交互 hook 提供 `runFlip(kind, mutate)`）与 `useViewTransition.ts`（监听主题并返回实际应用的主题）。

### D2: 交换/展开用 FLIP 真实位移（WAAPI），主题切换用 View Transition

（v2 修订：初版四场景统一用容器级 VT 交叉淡化，验收反馈"只是 opacity 切换、体现不出位移"，遂改为 FLIP。）

- **列交换 / 行交换 / 展开收起 → `useFlip.ts`**：经典 First-Last-Invert-Play——变更（mutate）前用 `getBoundingClientRect` 测受影响元素（列：全部 `th/td[data-col-key]`；行：`tr[data-row-key]`）的视口位置；同步执行数据变更后在 `nextTick` 复测，对位移超过 1px 的元素用 `Element.animate` 播放 按轴 `translateX` / `translateY` 回到零位移 的反转动画；展开时新增行（变更前不存在于 map）补 opacity 淡入。动画 fill 默认 none，结束即落在新布局位，零清理成本。与本库高亮动画同用 WAAPI，零依赖成立。
- **可信性守卫**：FLIP 只在"两次测量间窗口稳定"时成立。以虚拟滚动的顶部占位行（padding-top / above-ph）与横向垫块为锚点复测，若锚点位置变化（自动滚动修正、窗口重算）则放弃动画保持瞬时，避免错误位移闪烁。元素总数超过 4000（非虚拟大 DOM）跳过动画。
- **主题切换 → 保留 View Transition**：主题变更不产生位移，交叉淡化即最佳形态；且主题切换是纯 class 变化，VT 命名挂在普通 div（.stk-table）上稳定可靠。
- **连发处理**：测量当前视觉位置后，复测新布局前再取消旧动画。同一批更新只播放最后一次位移动画。

### D3: 为什么交换动画不用 view-transition-name（table-internal box 限制）

`view-transition-name` 需要目标元素能建立独立快照盒；`tr`/`td`/`th` 属 table-internal box，Chromium 对其应用命名不可靠，逐元素 morph 走 VT 路线不成立。FLIP 直接绕过该限制：不依赖 VT，用 WAAPI transform 实现同等（甚至更符合直觉的）位移动画，还天然覆盖 sticky 固定列（transform 不破坏 sticky 定位，旧位置->新位置的插值在视觉上正确）。

### D4: 主题切换用受控 `appliedTheme`（pre-flush watcher）

`props.theme` 是外部受控 prop。组件内部维护 `appliedTheme`（shallowRef）绑定模板 class 与 `provide('stkTheme')`；watcher 默认 pre flush 先于本次渲染执行，在回调里 `startViewTransition` 捕获旧主题画面，update 内才把 `appliedTheme` 置新值并 `await nextTick()`。开关关闭时 `appliedTheme` 与 `props.theme` 直通，行为与现状一致。

### D5: API 形状

```ts
type ViewTransitionConfig = {
  colOrderChange?: boolean;  // 默认 false
  rowOrderChange?: boolean;  // 默认 false
  rowExpand?: boolean;       // 默认 false
  theme?: boolean;           // 默认 false
  duration?: number;         // 默认 250(ms)；0 视为禁用动画
  easing?: string;           // 默认 'cubic-bezier(0.2, 0, 0.2, 1)'，作用于 FLIP 位移与主题淡化
}
// props.viewTransition?: boolean | ViewTransitionConfig  // 默认 false
```

`true` 表示全部开启。FLIP 和主题过渡共用配置解析与参数校验。

### D6: 两条执行路径的降级与并发收口

**FLIP 路径 `runFlip(kind, mutate)`**（列/行交换、展开收起）：

1. 开关关闭 / 无 `Element.animate` / `prefers-reduced-motion` / 无根元素 → 直接执行 `mutate()`；
2. 在 mutate 前测量当前视觉位置，同步执行 mutate，等待 DOM 更新后取消旧动画并复测；
3. 任一次候选元素数超过 4000 时跳过该次测量。虚拟锚点或滚动位置变化时跳过动画；
4. 连发：新触发 cancel 旧动画，从当前画面续接；卸载 cancel 全部动画。

**View Transition 路径**（主题）：

1. 环境缺少 `document.startViewTransition` 或 `:active-view-transition-type()`，或用户偏好减少动效时，直接应用主题；
2. 同步命名 → `startViewTransition({ update, types:['stk-vt'] })`，update 内 `await nextTick()`；
3. 使用操作序号丢弃过期的主题回调。结束时恢复表格临时样式，由当前过渡清理 `<html>` 上的动画参数；
4. 新操作和组件卸载均会终止在途过渡。

SSR：`typeof document === 'undefined'` 时两路径都等同不支持降级。

### 受影响文档页面

- `docs-src/main/api/table-props.md`：`viewTransition` prop 条目（中/ en / ja / ko）
- 新 demo `docs-demo/view-transition.vue` 与 `docs-src/main/table/advanced/`（或 guide 内示例嵌入）四语言
- `CHANGELOG.md`；`AI-API-REFERENCE.md` 浓缩手册

## Risks / Trade-offs

- [table-internal box 无法用 view-transition-name 做逐元素 morph] → 改用 FLIP（D2/D3），浏览器实测位移量精确。
- [FLIP 期间若发生自动滚动/虚拟窗口重算，旧位置映射失真] → 顶部/横向锚点守卫，失真即放弃动画保持瞬时；实测连发拖拽无异常。
- [非虚拟大 DOM 下表逐格 animate 开销] → 元素数超 4000 跳过动画。
- [sticky 固定列参与 transform 动画的表现] → transform 与 position:sticky 兼容（动画结束后落回 sticky 位），浏览器实测固定列跟随滑动正常。
- [主题 watcher 与父组件批量更新竞态] → 冲突表现为个别场景无动画（功能正确性不受影响），文档注明主题动画为 best-effort。
- [多实例主题过渡重名] → 使用合法的组件实例 ID 命名，后触发按原生语义取代前一次。
- [prefers-reduced-motion 在过渡中动态改变] → 不处理，下次过渡重读。
- [多次快速触发] → 原生 skip 语义 + cleanup 幂等；见 spec 场景。

## Migration Plan

纯增量：默认关闭，无破坏性变更；回滚即移除 prop 与 hook 接入。发布为 minor 版本。

## Open Questions

- `duration` 是否需要按动画类型分别配置（如 `duration: { colOrderChange: 200 }`）——先单一值，文档中说明，视反馈扩展。
