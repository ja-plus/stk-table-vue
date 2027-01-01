# Flash Rendering Acceleration <Badge type="warning" text="Need Register" /> <Badge type="warning" text="Experimental" /> <Badge type="tip" text="^1.4.0" />

`flash` enables the optional `useFlash` feature: on Vue 3 it renders the table `<tbody>` with an imperative DOM renderer, improving virtual scrolling, large-table mount and realtime update performance. The default `false` keeps the original Vue template (vnode) path unchanged; headers, footers, slots and delegated events are still handled by Vue.

::: tip Registration required
Register the feature with `registerFeature(useFlash)` first, then enable it with the `flash` prop.
:::

## Usage

```ts
import { registerFeature, useFlash } from 'stk-table-vue';

registerFeature(useFlash);
```

```vue
<template>
  <StkTable
    row-key="id"
    :columns="columns"
    :data-source="dataSource"
    :flash="true"
    virtual
  />
</template>
```

## Coverage and fallback

| Scenario | DOM renderer |
| --- | --- |
| Plain-text / `seq` columns | ✅ |
| Vue 3 `customCell` columns | ✅ (mounted/updated via Vue `render(vnode, td)`, component state preserved) |
| `tree-node` / `expand` / `dragRow` column types | Falls back to the Vue template |
| `scrollRowByRow` | Falls back to the Vue template |
| `fixedMode && headless && virtual` | Falls back to the Vue template |
| Vue 2.7 | Falls back to the Vue template (no Vue 3 `render` API) |

Other features (fixed columns, merged cells, `virtualX`, `autoRowHeight`, area selection, sorting/filtering, highlight, column resize, etc.) keep their existing behavior and DOM contract.

## How it works

- **Default vnode path**: scrolling or data changes re-render the component; Vue creates vnodes for the whole `tbody` and diffs/patches them (retained rows still create vnodes).
- **DOM path**: Vue keeps reactivity and the table shell; a `watchEffect` drives a lightweight descriptor model for `tbody`, reusing `tr`/`td` by row/column key and only patching changed attributes and text.
- **Row cache**: retained rows still read reactive dependencies and compare raw cell values; when unchanged the same descriptor object is returned and the hook skips the whole row.
- **customCell bridge**: like the template path, Flash does not inject the legacy slots. During horizontal virtualization, Vue can skip updates for retained cells whose props have not changed. Removed cells/rows, template fallback, and unmount call `render(null, td)`.
- **Same DOM contract**: `data-row-i` / `data-row-key` / `data-col-key` and delegated events remain compatible with area selection, highlight and existing logic.

## Notes

- Default `false`; if the feature is not registered, `flash` warns and falls back to the template path. Enable it selectively for large datasets or high-frequency scrolling/realtime updates.
- Custom cells rendered through the DOM path have no Vue parent chain: built-in `FilterCell` / `CheckboxCell` are adapted via `inject`; if your custom cell walks `getCurrentInstance().parent` to find StkTable, pass props/events instead or keep `flash` off.
- Reference results (real Chrome, 4x CPU throttle): 30-column fixed scroll average frame interval 44.9ms → 28.4ms; `customCell` scroll 32.1ms → 16.6ms; non-virtual 500×20 single-row update 72ms → 21ms (normal CPU).
- Reproduce with `test/perf/domPerf.mjs` and `test/perf/domEquivalence.mjs`; see `test/perf/DOM_RENDERER_REPORT.md` for details.

## Props

- [`flash`](/en/main/api/table-props.md#flash)
