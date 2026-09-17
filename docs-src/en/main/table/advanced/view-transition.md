# View Transition Animations

Based on the native browser [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API), discrete table state changes (column drag reorder, row drag reorder, expand/collapse, theme switch) get a cross-fade transition instead of a hard jump.

- **Opt-in**: disabled by default. When off, the component never calls `startViewTransition` and adds no DOM/style overhead — behavior is identical to previous versions.
- **Graceful fallback**: on unsupported browsers or when the system prefers reduced motion (`prefers-reduced-motion`), updates apply instantly without animation. Functionality is unaffected.

## Compatibility

| Browser | Min version |
| --- | --- |
| Chrome / Edge | 111 |
| Safari | 18.2 |
| Firefox | 142 |

## Example

Toggle the switches, then drag a header to reorder columns, drag the handle in the first column to reorder rows, click the expand icon, or switch the theme:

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
    /** Transition when columns are reordered by header drag. default: false */
    colOrderChange?: boolean;
    /** Transition when rows are reordered by drag. default: false */
    rowOrderChange?: boolean;
    /** Transition on expand row / tree node toggle. default: false */
    rowExpand?: boolean;
    /** Transition when props.theme changes. default: false */
    theme?: boolean;
    /** Transition duration in ms. default: 250 */
    duration?: number;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true` enables all four switches.
- The animation is a **container-level cross-fade**: the whole table fades from the old frame to the new one. Individual rows/cells do not fly to their new positions.

## Limitations

- Internal table boxes (`tr` / `td`) cannot reliably serve as `view-transition-name` morph targets in some browsers, so per-row/per-column slide animations are intentionally not provided; the whole container cross-fades instead.
- The theme transition applies when `props.theme` is changed on the component. For site-level theme toggling, update the `theme` prop accordingly.
