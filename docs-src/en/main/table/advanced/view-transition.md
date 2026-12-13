# View Transition Animations <Badge type="tip" text="^1.3.0" />

Transition animations for discrete table state changes, replacing hard jumps:

- **Column drag reorder / row drag reorder / expand-collapse**: FLIP position animations — affected rows and columns (including intermediate shifted columns and rows pushed down by an expansion) actually **slide** from their old positions to their new ones; newly appearing expanded rows additionally fade in. Built on the Web Animations API.
- **Theme switch**: pure CSS — the color custom properties are registered with [`@property`](https://developer.mozilla.org/en-US/docs/Web/CSS/@property) and interpolated by `transition`, with no JS involved.

- **Enabled by default**: the FLIP position animations for column / row reorder and expand-collapse are active by default; pass `:view-transition="false"` to disable all of them, or pass a config object to play only the switches you list (see "Defaults at a glance" below). The theme transition is always active.
- **Graceful fallback**: when the system prefers reduced motion (`prefers-reduced-motion`) or the environment lacks the APIs, updates apply instantly without animation. Functionality is unaffected.

## Defaults at a glance

| Animation | Not configured / `true` | With a config object |
| --- | --- | --- |
| Column reorder `colOrderChange` | on | needs `colOrderChange: true` |
| Row reorder `rowOrderChange` | on | needs `rowOrderChange: true` |
| Expand / collapse `rowExpand` | on | needs `rowExpand: true` |
| Column resize `colResize` | **off** | needs `colResize: true` |
| Theme switch `theme` | on | needs `theme: true` |

- `viewTransition` defaults to `true`, which is equivalent to the first three switches being on; pass `false` to disable all of them.
- A config object is a **whitelist**: only the switches explicitly set to `true` play, everything else counts as off. To turn off just column reorder: `{ colOrderChange: false, rowOrderChange: true, rowExpand: true }`.
- `duration` (default 250ms) and `easing` apply to FLIP position tweens only, not to the theme transition.
- The theme transition is done in CSS and is on by default; turn it off with `viewTransition: false` or `{ theme: false }`, or by setting `--stk-theme-duration` to `0s`; it does not run when "reduce motion" is enabled in the system.
- The theme transition is driven by CSS `transition`, so a global `transition: none !important` disables it too (e.g. VueUse `useDark` enables `disableTransition` by default, which VitePress's theme switch does). Pass `useDark({ disableTransition: false })` to keep the table's theme transition.

## Compatibility

| Browser | Element.animate (FLIP) | `@property` (theme) |
| --- | --- | --- |
| Chrome / Edge | 60 | 85 |
| Safari | 13.1 | 16.4 |
| Firefox | 63 | 128 |

In browsers without `@property`, `transition` on an unregistered custom property silently does nothing, so the theme switches instantly — no feature detection required.

## Example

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
    /** Transition when columns are reordered by header drag. default: true */
    colOrderChange?: boolean;
    /** Transition when rows are reordered by drag. default: true */
    rowOrderChange?: boolean;
    /** Transition on expand row / tree node toggle. default: true */
    rowExpand?: boolean;
    /** Columns pushed aside slide to their new positions after a column resize. default: false */
    colResize?: boolean;
    /** Transition when props.theme changes (CSS based). default: true */
    theme?: boolean;
    /** Transition duration in ms. Non-positive or non-finite values disable animation. default: 250 */
    duration?: number;
    /** Easing curve (CSS timing function), applies to FLIP position tweens. default: 'cubic-bezier(0.2, 0, 0.2, 1)' */
    easing?: string;
};

viewTransition?: boolean | ViewTransitionConfig;
```

- Defaults to `true`, which enables all three switches; pass `false` to disable all of them.
- `colResize` is off by default and must be enabled explicitly (`viewTransition: true` does not turn it on).
- The theme transition is not controlled by this config; see the CSS variables below.

### CSS variables for the theme transition

The theme transition is switched by `viewTransition.theme` (on by default); its duration and easing are tuned with CSS variables:

```css
.stk-table {
    /* Theme transition duration */
    --stk-theme-duration: 250ms;
    /* Theme transition easing */
    --stk-theme-easing: ease;
}
```

## Implementation notes

- **FLIP (reorder / expand / resize)**: positions of `tr[data-row-key]` and `th/td[data-col-key]` elements are measured before the data change, re-measured after re-render, and `Element.animate` plays the `translateX` / `translateY` inverse tween. Elements settle at their new layout positions with no leftover styles. If the scroll position or vertical virtual spacers change during re-render, the animation is skipped. When a dragged row or column reappears after crossing the virtual window, it slides a short distance into place in the drag direction. A column resize applies its width on mouse up, so the pushed-aside columns slide from their old positions to the new ones; the resized column itself takes the new width immediately without a tween.
- **Theme (CSS)**: every light/dark difference comes from the color custom properties overridden by `.dark`, so what transitions is the variable itself — once registered as `<color>` it interpolates, and the `background-color`, gradient borders, shadows and `currentColor` that depend on it all follow smoothly. The transition only plays when a variable's own value changes; hover / selection / highlight states that merely switch to another variable are not slowed down.
- Re-triggering mid-animation: FLIP continues from the current visual position.

## Limitations

- FLIP creates one tween per affected cell (rows × shifted columns for a column reorder). Above 4000 animated elements the animation is skipped automatically.
- The theme transition only covers colors driven by CSS variables. Hard-coded color values inside custom cells do not transition and switch instantly with the theme.
- Once registered as `<color>`, assigning a non-color value to one of these variables falls back to its `initial-value` (the light default).
