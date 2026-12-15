# Handling Scroll White Screen and Fixed Column Jumping

Brief blank areas (white screens) during fast scrolling or scrollbar dragging, a thumb that loses pointer tracking, or fixed columns jumping usually happen because virtual scrolling redraws row nodes frequently and gets out of sync with native scrollbars and changing content height. Try `props.scrollbar` first, then the other options based on the symptom.

## Built-in scrollbar `props.scrollbar`

Built-in scrollbars solve scrolling white screens (effective only with `virtual`; not on mobile):

- `scrollbar: true` or `mode: 'dom'`: DOM thumb; dragging tracks the pointer 1:1. Good for white screens when dragging native scrollbars or when you need custom thumb styles.
- `mode: 'native-proxy'` (`^1.3.1`): keeps native scrollbar appearance; separate native scroll areas synced with the table in both directions. Recommended first; solves both white screens and fixed columns jumping while dragging scrollbars.

See [Scrollbar Modes](/en/main/table/basic/scrollbar.md#scrollbar-modes) and [Native Scrollbar Proxy (native-proxy)](/en/main/table/basic/scrollbar.md#native-scrollbar-proxy-native-proxy).

## Row-by-row scrolling `props.scrollRowByRow`

Scrolls vertically by whole rows only; `scroll-row-by-row="scrollbar"` applies only while dragging the scrollbar and reduces white screens (`^0.7.2`).

See [Scroll Row by Row](/en/main/table/basic/scroll-row-by-row.md#scroll-row-by-row).

## Wheel scrolling `props.smoothScroll`

Chrome > 85 disables smooth scrolling by default and proxies scrolling with `onwheel` to prevent white screens from fast scrolling; `true` is smoother but may white-screen when scrolling too fast.

See [props.smoothScroll](/en/main/other/optimize.md#props-smoothscroll).

## Styles & rendering

- Do not add a background color to the `.stk-table` element.
- Try compositing-layer promotion for each `tr` (may affect font/background color rendering). See [tr Layering](/en/main/other/optimize.md#tr-layering).
- With `autoRowHeight`, the total height changes while scrolling and native scrollbars lose pointer mapping; enable the built-in scrollbar. If heights can be precomputed, use [Pretext precomputed heights](/en/main/table/advanced/auto-height-virtual.md#pre-calculating-row-height-with-pretext) to avoid scrollbar jitter.
- Fixed columns jumping: besides enabling `scrollbar`, if vertical virtual scrolling is on, horizontal virtual scrolling is off and some columns have no width, avoid [relative fixed](/en/main/other/optimize.md#relative-fixed).

