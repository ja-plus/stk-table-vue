# 过渡动画 <Badge type="tip" text="^1.3.0" />

为表格的离散状态切换提供过渡动画，消除硬跳变：

- **拖动换列 / 拖动换行 / 展开收起**：FLIP 位移动画——受影响的行、列（含中间被推移的列、展开后下方被推移的行）从旧位置**真实滑动**到新位置，展开新增行附加淡入。基于 Web Animations API，无 View Transitions 兼容性门槛。
- **主题切换**：基于浏览器原生 [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API) 的整表交叉淡化。

- **opt-in**：默认关闭。未开启时组件不调用 `startViewTransition`、不创建动画，行为与之前版本完全一致。
- **自动降级**：系统开启「减少动态效果」（`prefers-reduced-motion`）或环境不支持相应 API 时，静默退化为无动画的直接切换，功能不受影响。

## 兼容性

FLIP 位移（Element.animate）与主题淡化所需 API 的最低版本：

| 浏览器 | Element.animate（FLIP） | View Transitions（主题） |
| --- | --- | --- |
| Chrome / Edge | 60 | 111 |
| Safari | 13.1 | 18.2 |
| Firefox | 63 | 142 |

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
    /** 过渡动画时长（ms），0 表示禁用 default: 250 */
    duration?: number;
    /** 缓动曲线（CSS timing function） default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true` 等价于四个开关全部开启。

### 实现说明

- **FLIP（交换/展开）**：数据变更前测量受影响元素（`tr[data-row-key]`、`th/td[data-col-key]`）的视口位置，重渲染后复测，用 `Element.animate` 播放 `translate3d` 反转补间，结束即落在新布局位，无样式残留。重渲染期间若虚拟滚动窗口或滚动位置发生变化（位移映射不可信），本次自动放弃动画保持瞬时，不会播放错误位移。
- **View Transition（主题）**：过渡期间给根容器 `.stk-table` 临时设置唯一的 `view-transition-name`，并在 `<html>` 上写入 `--stk-vt-duration`，结束后自动清理；动画通过 `types: ['stk-vt']` 门控，不污染页面其他 View Transition。
- 动画进行中再次触发时：FLIP 从当前画面位置续接新动画；主题过渡按浏览器原生语义后发取代前发。
- 多表格实例互不干扰。

## 局限

- FLIP 会对视口内每个受影响单元格逐一创建补间（列交换时 = 可视行 × 位移列数）。超宽超高的可视区（> 4000 元素）会自动跳过动画。
- 主题切换动画依赖 `props.theme` 由外部受控切换；页面级主题联动请同步修改 `theme` prop。
