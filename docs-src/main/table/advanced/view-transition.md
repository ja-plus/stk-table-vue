# 过渡动画 <Badge type="tip" text="^1.3.0" />

为表格的离散状态切换提供过渡动画，消除硬跳变：

- **拖动换列 / 拖动换行 / 展开收起**：FLIP 位移动画——受影响的行、列（含中间被推移的列、展开后下方被推移的行）从旧位置**真实滑动**到新位置，展开新增行附加淡入。基于 Web Animations API。
- **主题切换**：纯 CSS 实现——颜色变量经 [`@property`](https://developer.mozilla.org/en-US/docs/Web/CSS/@property) 注册后由 `transition` 插值，无需任何 JS 参与。

- **默认开启**：列交换 / 行交换 / 展开收起的 FLIP 位移动画默认生效；传 `:view-transition="false"` 全部关闭，传配置对象则只播放显式开启的项（见下方「默认值一览」）。主题过渡始终生效。
- **自动降级**：系统开启「减少动态效果」（`prefers-reduced-motion`）或环境不支持相应 API 时，静默退化为无动画的直接切换，功能不受影响。

## 默认值一览

| 动画 | 未配置 / `true` | 传配置对象时 |
| --- | --- | --- |
| 列交换 `colOrderChange` | 开启 | 需显式 `colOrderChange: true` |
| 行交换 `rowOrderChange` | 开启 | 需显式 `rowOrderChange: true` |
| 展开收起 `rowExpand` | 开启 | 需显式 `rowExpand: true` |
| 列宽调整 `colResize` | **关闭** | 需显式 `colResize: true` |
| 主题切换 `theme` | 开启 | 需显式 `theme: true` |

- `viewTransition` 默认为 `true`，等价于前三个开关全开；传 `false` 全部关闭。
- 传配置对象时是**白名单**：只有显式写 `true` 的项会播放，未列出的项视为关闭。例如只想关掉列交换：`{ colOrderChange: false, rowOrderChange: true, rowExpand: true }`。
- `duration`（默认 250ms）与 `easing` 只作用于 FLIP 位移，不影响主题过渡。
- 主题过渡由 CSS 完成，默认开启；关闭用 `viewTransition: false` 或 `{ theme: false }`，也可把 `--stk-theme-duration` 设为 `0s`；系统开启「减少动态效果」时不过渡。
- 主题过渡由 CSS `transition` 驱动，因此全局的 `transition: none !important` 也会连同它一起禁用（例如 VueUse `useDark` 默认启用 `disableTransition`，VitePress 的主题切换即如此）。需要保留表格主题过渡时，传入 `useDark({ disableTransition: false })`。

## 兼容性

| 浏览器 | Element.animate（FLIP） | `@property`（主题） |
| --- | --- | --- |
| Chrome / Edge | 60 | 85 |
| Safari | 13.1 | 16.4 |
| Firefox | 63 | 128 |

不支持 `@property` 的浏览器上，`transition` 对未注册的自定义属性静默失效，主题直接硬切，无需特性探测。

## 示例

<demo vue="advanced/view-transition/ViewTransition.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/view-transition/ViewTransition.vue"></demo>

```js
<StkTable
    header-drag
    :view-transition="{ colOrderChange: true, rowOrderChange: true, rowExpand: true, duration: 250 }"
    :columns="columns"
    :data-source="data"
></StkTable>
```

## API

### props.viewTransition

```ts
type ViewTransitionConfig = {
    /** 表头拖动交换列时的过渡动画 default: true */
    colOrderChange?: boolean;
    /** 拖动交换行时的过渡动画 default: true */
    rowOrderChange?: boolean;
    /** 行展开/收起、树形节点开合时的过渡动画 default: true */
    rowExpand?: boolean;
    /** 列宽调整松手后被推移的列滑向新位置 default: false */
    colResize?: boolean;
    /** props.theme 切换时的过渡动画（CSS 实现） default: true */
    theme?: boolean;
    /** 过渡动画时长（ms），非正数或非有限数禁用 default: 250 */
    duration?: number;
    /** 缓动曲线（CSS timing function），作用于 FLIP 位移 default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- 默认 `true`，等价于三个开关全部开启；传 `false` 关闭全部。
- `colResize` 默认关闭，需显式开启（`viewTransition: true` 不会打开它）。
- 主题过渡不受此配置控制，见下方 CSS 变量。

### 主题过渡的 CSS 变量

主题过渡的开关由 `viewTransition.theme` 控制（默认开启），时长与缓动用 CSS 变量调整：

```css
.stk-table {
    /* 主题过渡时长 */
    --stk-theme-duration: 250ms;
    /* 主题过渡缓动 */
    --stk-theme-easing: ease;
}
```

## 实现说明

- **FLIP（交换/展开/列宽）**：数据变更前测量受影响元素（`tr[data-row-key]`、`th/td[data-col-key]`）的视口位置，重渲染后复测，用 `Element.animate` 播放 `translateX` / `translateY` 反转补间，结束即落在新布局位，无样式残留。重渲染期间若滚动位置或纵向虚拟占位变化，本次跳过动画。跨虚拟窗口拖动时，重新渲染的行或列沿拖动方向短距离滑入。列宽调整在松手时才应用宽度，此时被推移的列从旧位置滑到新位置；被拖动的那一列自身宽度直接生效，不做补间。
- **主题（CSS）**：明暗差异全部来自 `.dark` 覆盖的颜色自定义属性，因此过渡的是「变量本身」——注册为 `<color>` 后可插值，依赖它们的 `background-color`、gradient 边框、阴影、`currentColor` 全部随之平滑变化。过渡只在变量值本身变化时播放，hover / 选区 / 高亮等「换用另一个变量」的场景不会被拖慢。
- 动画进行中再次触发时：FLIP 从当前画面位置续接新动画。

## 局限

- FLIP 会对视口内每个受影响单元格逐一创建补间（列交换时 = 可视行 × 位移列数）。超宽超高的可视区（> 4000 元素）会自动跳过动画。
- 主题过渡只覆盖走 CSS 变量的颜色。自定义单元格里硬编码的颜色值不会过渡，会随主题硬切。
- 注册为 `<color>` 后，这些变量若被赋以非颜色值，会回退到各自的 `initial-value`（即亮色默认值）。
