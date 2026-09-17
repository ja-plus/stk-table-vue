# View Transition 过渡动画

基于浏览器原生 [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API)，为表格的离散状态切换（拖动换列、拖动换行、展开收起、主题切换）提供交叉淡化过渡动画，消除硬跳变。

- **opt-in**：默认关闭。未开启时组件不调用 `startViewTransition`、不产生任何额外 DOM/样式开销，行为与之前版本完全一致。
- **自动降级**：浏览器不支持（旧版本）或系统开启「减少动态效果」（`prefers-reduced-motion`）时，静默退化为无动画的直接切换，功能不受影响。

## 兼容性

| 浏览器 | 最低版本 |
| --- | --- |
| Chrome / Edge | 111 |
| Safari | 18.2 |
| Firefox | 142 |

## 示例

勾选开关后，拖动表头交换列、拖动第一列手柄交换行、点击展开图标、切换主题，观察过渡动画：

<demo vue="advanced/view-transition/ViewTransition.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/view-transition/ViewTransition.vue"></demo>

```js
<StkTable
    header-drag
    :view-transition="{ colOrderChange: true, rowOrderChange: true, rowExpand: true, theme: true, duration: 250 }"
    :columns="columns"
    :data-source="data"
></StkTable>
```

## API

### props.viewTransition

```ts
type ViewTransitionConfig = {
    /** 表头拖动交换列时的过渡动画 default: false */
    colOrderChange?: boolean;
    /** 拖动交换行时的过渡动画 default: false */
    rowOrderChange?: boolean;
    /** 行展开/收起、树形节点开合时的过渡动画 default: false */
    rowExpand?: boolean;
    /** props.theme 切换时的过渡动画 default: false */
    theme?: boolean;
    /** 过渡动画时长（ms） default: 250 */
    duration?: number;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true` 等价于四个开关全部开启。
- 动画形态为**容器级交叉淡化**：过渡期间表格整体（含表头、可视区域内容）以旧画面向新画面平滑淡入，不逐格位移。

### 实现说明

- 过渡期间组件给根容器 `.stk-table` 临时设置唯一的 `view-transition-name`，并在 `<html>` 上写入 `--stk-vt-duration`；过渡结束后自动移除，无残留。
- 动画通过 `types: ['stk-vt']` 门控（`:active-view-transition-type`），不会污染页面中其他的 View Transition；反之，页面级的全局过渡规则也不应影响表格动画。
- 页面若同时存在多个表格实例，命名按实例隔离；同一实例上快速连发触发时，后一次过渡按浏览器原生语义取代进行中的前一次。

## 局限

- `tr` / `td` 等 table-internal box 在部分浏览器上无法作为 `view-transition-name` 的 morph 目标，因此不做"被拖行/列逐格飞到位移"的逐元素动画，采用整体交叉淡化。
- 主题切换动画依赖 `props.theme` 由外部受控切换；页面级（如 vitepress 全站）主题联动请同步修改 `theme` prop 即可享受动画。
