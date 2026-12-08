# View Transition Animations <Badge type="tip" text="^1.3.0" />

Transition animations for discrete table state changes, replacing hard jumps:

- **Column drag reorder / row drag reorder / expand-collapse**: FLIP position animations — affected rows and columns (including intermediate shifted columns and rows pushed down by an expansion) actually **slide** from their old positions to their new ones; newly appearing expanded rows additionally fade in. Built on the Web Animations API, with no View Transitions compatibility floor.
- **Theme switch**: whole-table cross-fade based on the native [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transitions_API).

- **Opt-in**: disabled by default. When off, the component never calls `startViewTransition` nor creates animations — behavior is identical to previous versions.
- **Graceful fallback**: when the system prefers reduced motion (`prefers-reduced-motion`) or the environment lacks the APIs, updates apply instantly without animation. Functionality is unaffected.

## Compatibility

| Browser | Element.animate (FLIP) | View Transitions (theme) |
| --- | --- | --- |
| Chrome / Edge | 60 | 125 |
| Safari | 13.1 | 18.2 |
| Firefox | 63 | 147 |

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
    /** Transition duration in ms. Non-positive or non-finite values disable animation. default: 250 */
    duration?: number;
    /** Easing curve (CSS timing function). default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- `true` enables all four switches.

## Implementation notes

- **FLIP (reorder / expand)**: positions of `tr[data-row-key]` and `th/td[data-col-key]` elements are measured before the data change, re-measured after re-render, and `Element.animate` plays the `translateX` / `translateY` inverse tween. Elements settle at their new layout positions with no leftover styles. If the scroll position or vertical virtual spacers change during re-render, the animation is skipped. When a dragged row or column reappears after crossing the virtual window, it slides a short distance into place in the drag direction.
- **View Transition (theme)**: the root container gets a unique temporary `view-transition-name` and `--stk-vt-duration` is set on `<html>` during the transition; both are cleaned up afterwards. The transition styles apply only while the `stk-vt` type is active.
- Re-triggering mid-animation: FLIP continues from the current visual position; a new theme transition replaces the running one per native semantics.

## Limitations

- FLIP creates one tween per affected cell (rows × shifted columns for a column reorder). Above 4000 animated elements the animation is skipped automatically.
- The theme transition applies when `props.theme` is changed on the component. For site-level theme toggling, update the `theme` prop accordingly.
