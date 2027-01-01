## 1.4.0
* Performance
  - Fixed-height virtual tables with plain columns can update individual reactive rows without re-rendering the entire table. This optimization skips tables with `virtualX`, automatic row heights, cell selection, merged cells, special column types or `customCell`.
  - In `cellFixedMode: 'sticky'`, scrolling within the same virtual column window and fixed-column state avoids table re-renders. Mounted custom cells with unchanged props can skip updates (#93).
  - Use `customCell: reuseCustomCell(StatusCell)` to opt into instance reuse for a display column. Local state survives row changes. Keep editors keyed by business row or use the default lifecycle. See the [interactive comparison](https://ja-plus.github.io/stk-table-vue/en/demos/reuse-custom-cell.html).
* Fixes
  - Keep highlights and expanded detail components isolated by business row when DOM nodes are recycled.
  - Preserve virtual column widths with striped rows and merged cells, distinguish empty filter values from zero, and cancel pending auto-resize work on unmount.
  - Fix strict TypeScript checks of the published declarations and Vue 2.7 compilation of the table source.
* Breaking changes and migration from 1.3.x
  - `customCell` now renders directly without injected slots. Import the following components from `stk-table-vue` inside your cell. Top-level table slots are unchanged.
  - Replace `stkTreeIndent` with `<StkTreeIndent :level="level" :show-guide="showGuide" />`.
  - Replace `stkFoldIcon` with `<StkTreeFoldIcon :expandable="expandable" :loading="treeLoading" :expanded="treeExpanded" />` for tree nodes or `<StkTreeFoldIcon expandable :expanded="!!expanded" />` for a single expand column. Custom expand controls still use `data-stk-fold`.
  - Replace `stkDragIcon` with `<StkDragHandle />` or add `data-stk-drag draggable="true"` to your own handle. Let `dragstart` bubble to the table body.
  - Reactive properties and changed props still update cells. For non-reactive data in a `shallowRef`, replace both the changed row or column object and its outer array. Replacing only the array may leave cells with unchanged props displaying stale values.
* Migration from the betas
  - Removed the experimental Flash renderer introduced in `1.4.0-beta.2`. Remove the `useFlash` import, the `registerFeature(useFlash)` call, and the `flash` prop from `<StkTable>`. The Vue template renderer is used automatically.

## 1.4.0-beta.3
* Bugfix
  - fix: prevent empty stripe rows from stretching columns and hiding content during vertical scrolling with `virtualX`, in both the template and Flash renderers.
  - fix: keep body cells aligned with headers across extended `colspan` ranges so `virtualX` tables retain their width when scrolling.
  - fix: avoid the deprecated `onChange` listener on Naive UI checkboxes that use `update:checked`.

## 1.4.0-beta.2
* Optimize
  - perf: improve fixed-height vertical-only Flash scrolling with native scrollbars, and fill the row window early when a fast scroll would expose missing rows.
  - perf: Flash no longer injects the legacy `customCell` slots removed in 1.4.0, matching the template path. Vue can now skip updates for retained custom cells whose props are unchanged when the horizontal virtual window moves.
  - perf: new optional `useFlash` feature (register with `registerFeature(useFlash)` and pass `flash`) enables an imperative DOM tbody renderer for plain-text / `seq` / `customCell` columns, while the default Vue template (vnode) path stays unchanged. It incrementally reuses rows & cells and caches row descriptors; window changes no longer trigger a full component vnode re-render and scrolling DOM mutations drop to one row remove/add plus spacer height updates. Custom cells are mounted/updated with Vue 3 `render(vnode, td)` (Vue 2.7 falls back to the template path); tree/expand/dragRow columns and scrollRowByRow automatically fall back to the Vue template path. Built-in FilterCell / CheckboxCell now resolve the StkTable instance via `inject` as well as the parent chain. Non-virtual mount ~30% faster; non-virtual single-row updates ~3x faster; CPU-throttled 30-column scroll frame time ~35% lower; CPU-throttled customCell scroll/update task work ~60% lower.
* Bugfix (filter)
  - fix: distinguish empty cells from zero when filtering.
  - fix: unify default filter value comparison (`1` still matches `'1'`, while empty strings, booleans, arrays and objects no longer coerce).
* Bugfix (autoResize)
  - fix: clear the pending `autoResize` debounce timer when the table unmounts, avoiding an uncaught error from accessing the cleared table container.

## 1.3.2
* Bugfix (merge-cells)
  - fix: replacing `dataSource` or `columns` while live merging/splitting (same row object references, new array reference) could let `hiddenCellMap` recompute before the mergeCells result cache was cleared, leaving stale hidden cells and spans; the cache is now cleared synchronously.
  - fix: switching the `colKey` scheme (e.g. `dataIndex` → `key`) together with replacing `dataSource` could look up hidden-column indices in a stale column-key map and merge the wrong column; the column-key → index map is now derived reactively from the headers and `colKey` and rebuilds automatically.
  - fix: `clearMergeCellsCache()` explicitly clears the mergeCells result cache before rebuilding `dataSourceCopy`, so invalidation still happens if a user sort/filter callback throws.
* Bugfix (scrollbar)
  - fix: preserve the row offset and scroll range when using the native vertical scrollbar with `scrollRowByRow: 'scrollbar'` on fixed-height virtual tables (#90).

## 1.3.1
* Features (scrollbar)
  - feat: new `scrollbar.mode` option: `'native'` (the table's own scrollbars, the default), `'dom'` (the existing thumbs used by `scrollbar: true`) and `'native-proxy'` (separate browser-native scrollbars synchronized with the table, opt-in). `true` still means `'dom'` and `false` still means `'native'`. A single proxy spans the full edge; with both axes present, classic scrollbars meet at a filled bottom-right corner.
* Bugfix (style)
  - fix: the built-in scrollbars (`.stk-sb-thumb` and the `native-proxy` native scroll areas) painted above external overlays such as the docs site navbar, because their high `z-index` escaped the table's stacking context. `.stk-table` now creates its own stacking context via `isolation: isolate`.
* Bugfix (scrollbar)
  - fix: dragging the `native-proxy` scrollbars still showed a brief white screen (and fixed columns could jump). The proxy wrote the offset to the main table container first, while the virtual window was only recalculated in the next rAF after the container's `scroll` event, so the browser painted one frame with the old row/column window. The virtual scroll window is now updated synchronously before writing the container offset; `onTableScroll` tracks the last processed DOM scroll position so the main `scroll` / `scroll-x` events are still emitted once.
* Bugfix (col-resize)
  - fix: with `colResizable`, dragging the left handle of a `fixed: 'right'` column resized that column itself (in reverse) even when the columns did not fill the container and the column was not actually pinned — its left edge borders the previous column, so the handle now resizes the previous column like any other column. Columns that really are pinned to the right edge keep resizing themselves.

## 1.3.0
* Features
  - feat: new `viewTransition` prop (`boolean | ViewTransitionConfig`, enabled by default; pass `false` to turn everything off). Header drag column reorder (`colOrderChange`), row drag reorder (`rowOrderChange`) and expand-row / tree-node toggle (`rowExpand`) now animate with FLIP position tweens — affected rows/columns visibly slide from their old positions to the new ones (newly expanded rows also fade in) — built on the Web Animations API with a virtual-window/scroll-drift guard. Each switch is independent, with configurable `duration` (default 250ms) and `easing`. Silently falls back to instant updates on unsupported browsers and when `prefers-reduced-motion` is set. Enabled by default; pass `false` (or turn individual switches off) to restore the previous instant behavior.
* Features (viewTransition)
  - feat: `viewTransition.colResize` animates a column resize: the width is applied on mouse up, and the columns pushed aside slide from their old positions to the new ones (FLIP, same guard as the other kinds). Off by default and must be enabled explicitly — `viewTransition: true` does not turn it on. The resized column itself takes its new width immediately without a tween.
* Features (viewTransition)
  - feat: `viewTransition.theme` is back as a switch for the CSS theme transition, on by default. Turning it off (`viewTransition: false` or `{ theme: false }`) writes `--stk-theme-duration: 0s` on the root, so the theme switches instantly; when on, no inline variable is written and the duration / easing still come from the `--stk-theme-duration` / `--stk-theme-easing` CSS variables.
* Features (drag)
  - feat: dragging a column by its header now grabs the whole column — the drag image is the header plus the cells inside the visible area — and the source / target feedback follows the same unit: the dragged column is dimmed and the column under the pointer is highlighted, on both its header and cells. The highlight clears when the pointer leaves the header area (into the body or outside the table) or hovers a header that cannot be dropped on; the ghost is assembled from measured cell rects (`utils/dragGhost`) and removed on dragend / drop.
  - feat: the row drag image is clipped to the visible area (table box intersected with the viewport), so a wide table no longer produces a drag image as wide as the whole row. The grab point keeps the pointer's horizontal position and centers vertically.
* Breaking (viewTransition)
  - BREAKING: the View Transitions API is no longer used for theme switching. Theme switching is now animated by CSS alone — the themed color custom properties are registered with `@property` and interpolated by `transition`, so background colors, gradient borders, shadows and `currentColor` all follow — and no longer needs `document.startViewTransition`, which also removes the previous Chrome 125 / Safari 18.2 / Firefox 147 floor (`@property` needs Chrome 85 / Safari 16.4 / Firefox 128; older browsers switch instantly with no detection). Tune it with the `--stk-theme-duration` / `--stk-theme-easing` CSS variables; `prefers-reduced-motion` disables it. `duration` / `easing` of the prop now apply to FLIP only. Colors hard-coded inside custom cells (not driven by the CSS variables) no longer cross-fade and switch instantly.
* Bugfix (scrollbar)
  - fix: dragging the custom scrollbar in `autoRowHeight` mode could neither track the pointer nor reach the bottom in one drag: the pointer-to-scroll mapping was anchored on the total height captured at drag start while row measurements kept changing that total mid-drag, so the thumb drifted from the pointer and, on release, snapped back toward the middle (one drag could not reach the live bottom). The thumb is now driven 1:1 by the pointer and its length follows the live total; the content position is derived from the thumb's fraction of the track × the live total height, so dragging to the track end reaches the live bottom. On release the final pointer position is mapped once more against the latest geometry (instead of recomputing the thumb from the lagging scroll store), so the thumb stays put. The Agent chat demo now enables `scrollbar`: Chromium's native scrollbar drag loses its pointer mapping whenever virtual scrolling rewrites the placeholder DOM mid-drag, which no page-side scroll math can fix.
* Bugfix (drag)
  - fix: dragging a row over the header no longer highlights the header row (`thead`); the header is a valid drop target and drops the row at index 0, and its `drop` is ignored by header-drag handling so it no longer fires a spurious `col-order-change`.
  - fix: a nested draggable element inside a custom header no longer starts a whole-column drag; a column drag now only starts when the `dragstart` target is the `<th>` itself, and non-draggable columns are skipped.
* Docs (demo)
  - fix: in the Pretext precomputed-height demo, `setAutoHeight` wrote heights based on a hard-coded `14px system-ui`, `line-height: 20px` and a `+16px` cell padding, while the actual table uses the page font and `--cell-padding-y: 0`. Those rows are authoritative (never re-measured), so the total height drifted above the real content height and the last row(s) could not be scrolled into view (the scrollbar reached the end while the content did not). The demo now reads font / line height / vertical padding via `getComputedStyle` (style-level values, no layout) and takes the real text width from a `ResizeObserver` `contentRect` — the table's auto layout stretches the 200px column well beyond its configured width, so deriving it from the column config overestimated row heights and left a gap below the viewport. It also sets `--cell-padding-y: 8px` to keep its intended look. These reads run once on init/resize, not in a scroll frame.
* Optimize
  - perf: `getTRProps` / `getTHProps` / `getTFProps` / `getTDProps` build class strings by concatenation instead of array `filter` / `join`, with a fast path for plain cells; tables without fixed columns reuse a stable empty `fixedColClassMap`, so horizontal scrolling no longer recomputes it every frame.

## 1.2.8
* Feat (checkbox)
  - feat: `createCheckboxCell({ cascade: true })` enables tree checkbox cascade. Checking a parent recursively writes all descendants; the parent checked state is derived from descendants (checked only when all descendants are checked, indeterminate when partially checked); the header select-all/indeterminate counts leaf rows only (rows without `children`; lazy-unloaded rows count as leaves). `cascade` defaults to `false`, keeping row states independent (backward compatible).
  - feat: `CheckboxCell` / `CheckboxAllCell` can be embedded in a `type: 'tree-node'` column through a composition `customCell` (check / indeterminate / cascade logic unchanged; indent and fold arrow come from the `stkTreeIndent` / `stkFoldIcon` slots). The `.stk-checkbox-cell` container no longer stretches to `width/height: 100%`, so it sits inline next to the sibling content; centered placement inside a dedicated checkbox column is unaffected.
* Bugfix (fixed-col)
  - fix: fixed columns flickered/jumped for a frame during horizontal scroll. `position: sticky` (and the fixed-cell z-index) was gated on the `fixed-cell--active` class, which Vue patched one frame after the native scroll. Fixed cells are now always sticky — always `position: relative` in `cellFixedMode: 'relative'` — so pinning is handled by the browser with no JS-timing gap.
* Bugfix (tree)
  - fix: the tree fold arrow (`.stk-fold-icon`) could be squeezed narrower than `--tree-indent-width` by a long cell label, misaligning tree labels. `.stk-tree-cell` is a flex container and the icon lacked `flex-shrink: 0` (the indent and leaf holder already had it); the arrow now keeps its declared width.
* Bugfix (checkbox)
  - fix: after a cascade or select-all write changed a row's checked state externally, the next click on that row's checkbox was swallowed by the multi-event dedup (`_lastValue`), leaving the DOM out of sync with the data — e.g. uncheck a parent, then check a child: the child stayed unchecked in data and the parent never became indeterminate. The dedup baseline now re-syncs whenever the `checked` prop changes.
  - fix: with `cascade`, lazy-loading children under a checked parent left the parent showing checked while the new children were unchecked. A parent's checked state is now derived live from its descendants, and the stored `field` is recalculated when children load (also on append/reload), keeping the "parent checked ⇔ all descendants checked" invariant.

## 1.2.7
* Feat (tree)
  - feat: export `StkTreeCell` / `StkTreeIndent` / `StkTreeFoldIcon` for reusable tree custom cells. Fold icon state comes from `expandable` / `loading` / `expanded` props; `offset` shifts the guide lines to align with a custom expand icon.
  - feat: lazy load tree children via `treeConfig.lazy` + `treeConfig.loadMethod(row, col)`. Successful loads are cached; a failed load keeps the row collapsed and fires `treeConfig.onLoadError`. New `reloadTreeNode(rowKeyOrRow)`. Defaults to `false`.
  - feat: per-level indent guide lines via `treeConfig.showGuide` (default `false`); style via `--tree-guide-color` / `--tree-guide-width` / `--tree-guide-mask`.
  - feat: `customCell` can now fully render tree / expand columns. The built-in indent + guide lines and the fold icon are handed back through the `stkTreeIndent` / `stkFoldIcon` slots, and `CustomCellProps` gains `level` / `expandable` / `treeLoading`; a self-drawn control is recognized by `data-stk-fold`. Indent pitch via `--tree-indent-width` (default `16px`).
* Bugfix (tree)
  - fix: a custom cell that rendered the built-in `stkFoldIcon` slot toggled the row twice per click; toggling is now driven solely by delegation.
* Feat (a11y)
  - feat: keyboard accessibility. Keyboard scrolling works by focusing the table; the scroll container and sortable `<th>` get `tabindex="0"`, **Enter**/**Space** sorts, with `:focus-visible` outlines.

## 1.2.6
* Bugfix
  - fix: the custom horizontal scrollbar thumb length did not update after an auto-resize. The resize handler refreshed `containerWidth` in the store but never re-ran `updateCustomScrollbar`; it is now called after `initVirtualScroll`.

## 1.2.5
* Bugfix
  - fix: `--row-height` kept its mount-time value after `row-height` changed, so rows rendered with the old height while virtual-scroll math used the new one (blank bands / misaligned rows). The store now re-syncs the base row height, which also fixes `scroll-row-by-row` total height and area-selection keyboard scrolling.
  - fix: changing `row-height` / `header-row-height` / `footer-row-height` / `expand-config.height` did not recalculate `pageSize`; the watcher also passed the row height into `initVirtualScrollY` as the container height, leaving about 1 rendered row. Row-height props are now watched together and recomputed after the new styles are applied.

## 1.2.4
* Bugfix:
  - fix: #86 mac scroll x

## 1.2.3
* Bugfix
  - fix: fixed column class names were comma-joined instead of space-separated after the class-string optimization, causing `position: sticky` to never activate.

## 1.2.2
* Optimize
  - perf: intra-window scrolling no longer triggers full re-render (silent `scrollTop`/`scrollLeft` writes); `useFixedStyle` skips scroll reads in sticky mode; `getTHProps`/`getTFProps`/`getTDProps` return class strings; `mergeCellsWrapper` memoized per row/column.
* Chore
  - chore: stop publishing `lib/test/**` and `.bak.ts` (141 → 125 files).
* Bugfix
  - fix: virtual-scroll window now recalculates after local filter/sort (#80), fixing stale `startIndex`/`endIndex` rendering; `mergeCells` rowspan follows new row order; `startIndex` fallback clamped to `0`.

## 1.2.1
* Bugfix:
  - fix: `sideEffects` now includes `"./lib/**/*.css"`, preventing webpack from tree-shaking CSS imports in production builds.

## 1.2.0
* Feature
  - feat: `scrollTo` gains an options overload `scrollTo({ top, left, behavior })` — each axis accepts a pixel number or a `{ index, key, px }` target (row by index/rowKey, column by index/dataIndex), supports `behavior: 'smooth'`; the legacy `scrollTo(top, left)` form is unchanged.
  - feat: add instance method `clearMergeCellsCache` to clear the `mergeCells` result cache and force recalculation.
  - feat: `mergeCells` supports huge `rowspan` in `virtual` mode — rows covered by an off-viewport rowspan anchor are compressed into placeholder rows to keep DOM size proportional to the viewport.
  - feat: `mergeCells` supports huge `colspan` in `virtualX` mode — the visible column range is expanded so merged cells anchored off-viewport stay fully rendered.
* Optimize
  - perf: `autoRowHeight` virtual scrolling row location is now O(log n) via a Fenwick tree; `scrollHeight` is the precise sum of per-row heights instead of an estimation.
  - perf: `useAreaSelection` is tree-shakable (~6KB gzipped dropped when unused); `package.json` declares `"sideEffects"` for proper tree-shaking.
  - perf: reduced DOM node count in merged scenarios and eliminated the double rendering of merged rows.
  - perf: `virtualScroll` / `virtualScrollX` switched to `shallowRef` with explicit `triggerRef`, reducing deep Proxy overhead in the scroll hot path.
  - perf: fixed a regression from the `shallowRef` switch — `triggerRef` now fires only when a store value actually changed (instead of unconditionally), so a scroll that leaves the viewport unchanged no longer forces a full re-render; scroll recalculation is back to 0.02ms level (scrollX 1.7→0.01ms, setAutoHeight 2.6→0.3ms).
* Bugfix:
  - fix: `autoRowHeight` + `virtual` + `stripe` — rows outside the viewport had their `td` stripped and collapsed; the td-stripping optimization now only applies to fixed row height.
  - fix: remove `contain: paint` from tbody `tr` — it clipped cells to a zero-height row box, causing cells to disappear.

## 1.1.0
* Feature
  - feat: `setTreeExpand` add `parents` option, pass a child node's rowKey to expand/collapse all its ancestors (the target node itself is also expanded when expanding if it has children), making the target row visible/hidden (e.g. locating a row).
  - feat: `mergeCells` colspan now works with `virtualX` (horizontal virtual list). When the anchor column of a merged cell scrolls out of the viewport, the visible column range is automatically expanded so that the merged cell is fully rendered (also works with multi-level headers and vertical virtual list).

## 1.0.4
* Feature
  - feat: `setTreeExpand` add `all` option, expand/collapse all descendants of a node.
  - feat: `setTreeExpand` add `level` option, expand/collapse descendants to a specific level.
* Bugfix:
  - fix: `setTreeExpand` & `setRowExpand` not working when `rowKey` is a `number`, now correctly handles both `string` and `number` types.

## 1.0.3
* Bugfix:
  - fix: `props.fixedMode` in multi-header.

## 1.0.2
* Bugfix:
  - fix: `autoResize` now recalculates fixed columns state (active/shadow) on container resize, not only virtual scroll.
  - fix: right fixed column not work properly.
  - fix: right fixed column missing left border in `bordered` mode. A cell's left border is provided by the `border-right` of its left sibling, which gets covered once the right fixed column sticks, so the column now draws its own left border via the `fixed-cell--border-left` class.

## 1.0.1
* Feature
  - feat: add `NumberCell` & `ChangeCell`
* Bugfix:
  - fix: table border-left not effected by `--border-width`
  - fix: `useAreaSelection` apply selection styles via `data-*` attributes instead of `classList`, so Vue's class patching on merged cells (`cell-hover`/`cell-active`) no longer wipes the selection highlight and border.
  - fix: `useAreaSelection` expand the range to fully cover merged cells on `mousedown` and during dragging (previously only on `mouseup`), fixing the incorrect border on merged cells and the range not reaching the merged cell boundary while dragging.
  - fix: `useAreaSelection` selection background is no longer overridden by the hover/active background on merged cells.

## 1.0.0
* Feature
  - feat: Multi-level headers support horizontal virtual list (`props.virtualX`).
  - feat: `HighlightDimBaseOption` add `ignoreInvisible` option. When set to `true`, if the corresponding DOM cannot be obtained, it will be discarded directly and not put into the store for loop calculation. If the key already exists in the store, it will also be deleted.
  - feat `createFilterCell`
    - feat: `createFilterCell` add `onChange` callback in `CreateFilterCellOption`, triggered when filter status changes with `{ colKey, status }` parameters.
    - feat: `setFilter` add `silent` option. When set to `true`, the `filter-change` event will not be triggered.
    - feat: add `filter-change` emit event, triggered when filter status changes via `setFilter`.
  - feat `createEditableCell`
  - feat `createCheckboxCell`
- Optimize:
  - Improved the start/end position algorithm for virtualX, now more precise.
- Change
  - `useAreaSelection` use js to add cell class.
  

## 0.11.15
* Bugfix:
  - fix: if value is null ,not show emptyCellText `--`.

## 0.11.14
* Bugfix
  - fix: `insertToOrderedArray` a new record will insert to the top when the value is NaN.

## 0.11.13
* Bugfix
  - fix: remove outline from `.table-cell-wrapper` since it has `tabindex="-1"`.
* Performance
  - perf: delegate `cell-mouseenter` / `cell-mouseleave` to `tbody` via `mouseover` / `mouseout`, eliminating per-td event listeners.
  - perf: delegate triangle/fold icon click to `tbody` via `click` bubbling, removing per-row `@click` on `TreeNodeCell` and `TriangleIcon`.
  - perf: delegate `@drop` and `mouseleave` from each `tr` to `tbody` via `drop` bubbling and `mouseout` simulation.
  

## 0.11.12
* Feature
  - feat: Add `EditableCell` component for cell editing. Double click to edit, Enter to confirm, Esc to cancel.
  - feat: Add `setAreaSelection` API to programmatically set cell selection range.
  - feat: Add `getRowIndex` and `getColumnIndex` utility APIs.
  - `createFilterCell`
    - support `autoOptions` to auto extract options from data.
    - support `filter` function to custom filter logic.
    - dropdown position auto adjust to avoid overflow viewport.
* Bugfix
  - fix: blur when use area selection moved by keyboard.
  - fix: area selection input focus issue.
* Change
  - areaSelection: press esc will not clear selection area.
  - `useFilter` rename to `createFilterCell` (Beta).
  - `useAreaSelection` internal code refactored for better performance.
* Optimize
  - optimize `getColPosition` and `getFixedColOffset` calculation in area selection.
  - optimize `handleTabWrap` and keyboard navigation logic.

## 0.11.11
* Feature
  - feat: `AreaSelectionRange.index` add `begin` and `end` fields. `begin` is the drag start point (anchor), `end` is the drag end point. Both are `{ row: number; col: number }`. The previous `x` / `y` tuples are kept and still populated, but marked as `@deprecated`.
* Optimize
  - optimize: when `dataSource` rows or columns shrink, `areaSelection` ranges and the keyboard anchor are automatically clamped to the new bounds (or cleared when row/col count becomes 0) to avoid out-of-bounds indices.
  - register `userAreaSelection` will be warn when `props.useAreaSelection` not provide
* Bugfix
  - fix: `highlightDimCell` can not remove className when in css method.
  - footer z-index to 2. To prevent fixed cell over the footer tr.

## 0.11.10
* Feature
  - feat: `AreaSelectionConfig` add `highlight` config. `highlight.cell` controls cell highlight and border (default: true), `highlight.row` controls row highlight (default: false).
  - feat: `AreaSelectionConfig` add `ctrl` and `shift` config. `ctrl` enables Ctrl/Cmd multi-selection (default: true), `shift` enables Shift extend selection (default: true).
* Bugfix
  - fix: tree expand not work correctly when virtual mode.
  - vue2 support fix
* Breaking Changes
  - `propps.areaSelection`
    - **AreaSelectionRange type structure changed**: Changed `AreaSelectionRange` from `{ startRowIndex, startColIndex, endRowIndex, endColIndex }` to `{ index: { x: [number, number], y: [number, number] } }` for more intuitive coordinate representation. 
    - The `area-selection-change` event now emits the new structure.
    - The `area-selection-change` remove the second value in callback.

## 0.11.9
* Optimize
  - optimize `updateVirtualScrollY`.
  - use cache to optimize `useMergeCells`.
  - optimize `StkTable` v-bind style value object to string.
* Bugfix
  - fix: virtual-x endIndex calculate error when it has sticky left fixed columns;

## 0.11.8
* Change
  - All enum types in TypeScript replaced with const. ("erasableSyntaxOnly": true)
  - If dataSource is empty, clear selected area.
* Bugfix
  - Scrollbar prevent memory leaks.
* Optimize
  - optimize useHighlight code.
  - optimize virtual-x performance in huge columns.

## 0.11.7
* Change:
  - change: `AreaSelectionConfig['enabled']` default set `true`.
* Bugfix：
  - fix: `useAreaSelection` not tree shaking.
  - fix: `props.sortConfig.defaultSort`  will cause default sort column's header not be clicked when the order set `asc`.

## 0.11.6
* Change:
  - change: add `AreaSelectionConfig``enabled` attribute 
* Bugfix：
  - fix: `scrollTo` not work correctly when `expertimeltal.scrollY`(`scrollbar`& `scroll-row-by-row`) be set. 
  - fix:  scroll to bottom will cause lag when `expertimeltal.scrollY` enabled

## 0.11.5
* Bugfix:
  - fix: virtual scroll lag.

## 0.11.4
* Bugfix
  - fix: `seq` error, when dataSource changed from more to less in virtual mode.
  - fix: Tree Node Deep Sorting.
  - fix: horizontal scroll will cause vertical scrollbar init

## 0.11.3
* Feature
  - Add: `props.footerConfig.position` which can be set footer to top. 
  - Add: `props.sortConfig.multiSort`
  - Add: `props.sortConfig.multiSortLimit`

## 0.11.2
* Bugfix:
  - fix: areaSelection keyboard left right not work correctly when table has fixed sticky column
  - fix(#30): horizontal scrollbar has wrong position when `props.scrollbar` && `props.scrollRowByRow` be set. 
  
## 0.11.1
* Bugfix
  - fix: areaSelection keyboard not work correctly when `props.footerData` is set.

## 0.11.0
* Feature
  - Add: `areaSelection['keyboard']` to allow keyboard to select cell.
  - Add: export `useFilter` (Beta)
  - Add: `StkTableColumn['hidden']` to hide column.
  - Add: `props.footerData`
    - Add: `StkTableColumn['customFooterCell']` to custom footer cell.
    - Add: `StkTableColumn['footerRowHeight']` to custom footer row height.
* BreakChange
  - Before use `areaSelection`, need register this feature.
    - Add: export `registerFeature` & `useAreaSelection` from 'stk-table-vue'

## 0.10.0
* Feature
  - Add: `areaSelection` prop to enable cell drag selection.
    - Add: `getSelectedArea` method to get selected cells information.
    - Add: `clearSelectedArea` method to clear selected cells.
    - Add: `copySelectedArea` method to copy selected cells.
    - Add: emit `area-selection-change` event when selected cells changed.
  - Add: `experimental` prop to group experimental features.
    - Add: `experimental.scrollY` to enable transform-based scrolling.
* Optimize
  - Use Qoder to optimize code.
  - Refactor: Extract column processing logic into `useTableColumns` hook.
* Bugfix
  - `props.scrollbar` not work correctly common mode(not in virtual mode) .Now change to: `props.scrollbar` only take effect in `virtual` mode.
  - row hover background-color change to opaque color

## 0.9.2
* Optimize
  - optimize: td v-if
  - optimize: custom scrollbar. Reduce reflow.
  - optimize td render
* Bugfix
  - fix: when drag fixed right column, and the column is fixing, and drag the th right resize handle, the column width changed not correct.
  - fix: `minWidth` `maxWidth` not work when `props.colResizable` is true.

## 0.9.1
* Feature
  - `props.scrollbar` reactive.
* Bugfix
  - fix: slot `customBottom` position.
  - fix: scrollbar active style.
  - fix: when use props.scrollbar. Can not scroll parent element when mouse over table .
* Change
  - remove: `.stk-table-main-wrapper`

## 0.9.0
* Feature
  - Add: Custom scrollbar support. 
    - `props.scrollbar` to enable and configure custom scrollbar. 
    - It can resolve the white screen problem when dragging vanilla scrollbar.

## 0.8.15
* Bugfix
  - fix: header drag not work.
  - fix: inner drag handle no in vertical center.
* Change
  - enlarge drag row handle size to 20px.


## 0.8.14
* Optimize 
  - optimize: `scrollRowByRow='scrollbar'` performance.
  - optimize: table row attribute code.
  - optimize: add `vt-x-right` td.
  - optimize: proxy tr,td mouse events to ancestor element to improve performance.
* Bugfix
  - fix: rowspan merged cells hover & active background color exception.
  - fix: rowspan merged cells active background could not be canceled by other row.
* Change
  - remove td attribute `data-cell-key`, you can get cell element by `[data-row-key="${rowKeyValue}"] [data-col-key="${colKeyValue}"]`.

## 0.8.13
* Optimize
  - optimize: hover row performance when merged cells only has colspan.
* Bugfix
   - fix: `props.bordered` type define. Add `body-h`.
   - fix: `props.rowActive` default value change to `{ enabled: true, revokable: true }`.

## 0.8.12
* Feature
  - Add `bordered` prop `body-h`.
* Bugfix
  - fix: customCell -> `CustomCellProps['expanded']` always return undefined
  - fix: type CustomCellProps['expanded'] and CustomCellProps['treeExpanded'] to be optional.
  - fix: If set props['headerDrag'] an object, it will cause warning, which is validated by vue. Same as `autoRowHeight` , `rowActive`, `colResizable`.
  - fix: `props.treeConfig.defaultExpandAll` will take effect only in first load. Because when sorting table will trigger effect.

## 0.8.11
* Change
  - customCell 
    - slot `stkFoldIcon` implements default event; 
    - always provide `expanded` and `treeExpanded` props.
    - `props.rowKeyGen` default value change to `Math.random().toString(36).slice(2)`.
* Optimize 
  - optimize col.type === 'expand' || col.type === 'tree-node' template DOM level.

## 0.8.10
* Feature
  - In virtual scroll mode: Scroll with `shift` key pressed ,will scroll column.
* Bugfix
  - fix: `props.rowActive` default value change to `{ enabled: true, revokable: true }`.

## 0.8.9
* Feature
  - `props.rowActive` support `disabled`.
    - `rowActive.enabled` default value is `true`.
    - `rowActive.disabled` default value is `() => false`.
    - `rowActive.revokable` default value is `true`.
* Change
  - `props.rowCurrentRevokable` is deprecated. Please use `rowActive.revokable`.
* Bugfix
  - fix: `setCurrentRow` 
    - not work correct in `rowspan` table.
    - cancel current row will return `undefined`, now it will return the last selected row.


## 0.8.8
* Feature
  - `SortConfig`  add `sortChildren` property. If set `true`, will sort children when sort. Default value is `false`.
  - `setCurrentRow` support `option.deep` search in children. Default value is `false`.
* Bugfix
  - fix: sort will cause the expanded tree's children collapse.

## 0.8.7
* Bugfix
  - fix: Missing some data from dataSource tail. when `props.scrollRowByRow` is true. And `props.headerRowHeight` be set.
* Optimize
  - `scroll-row-by-row`: If (tableHeight / rowHeight) is not integer, will append blank area to table's tail when scroll to the bottom. To enhance user experience.

## 0.8.6
* Bugfix:
  - fix: wheel scroll not work when table data source is empty.

## 0.8.5
* Bugfix
  - fix: `@scroll` startIndex and endIndex not correct.
* Optimize
  - StkTable remove template comments

## 0.8.4
* Feature
  - virtual mode support merge-cells.

## 0.8.3
* Change
  - expose `setRowExpanded` function: the second param `expand` if set null, will toggle expand row.

## 0.8.2
* Change
  - stk-table class `.border` to `.bordered`. To prevent conflict with `.border` class defined by `tailwindcss`.
  - `props.rowClassName` support return undefined.

## 0.8.1
* Bugfix
  - `lib/stk-table-vue.css` revert name to `lib/style.css`
  
## 0.8.0
* Feature
  - add: `StkTableColumn['mergeCells']` support cell merge.
* Bugfix
  - fix: `props.scrollRowByRow` support param: `scrollbar`. If scroll horizontal scrollbar should not trigger scrollRowByRow

## 0.7.2
* Feature
  - `props.scrollRowByRow` support param: `scrollbar`. Dealing the problem: if we drag scrollbar very fast ,and the table container show empty area shortly.
* Performance
  - highlight: `Date.now()` change to `performance.now()`
* Bugfix
  - fix: if set `props.sortRemote`, will not trigger sort when `props.dataSource` changed.
  
## 0.7.1
* Feature
  - `insertToOrderedArray` support `customCompare` 
  
## 0.7.0
* Feature:
  - add: TreeTable
  - `props.highlightConfig` support reactive
* Change:
  - type `SortState` add `sortField` property, and `insertToOrderedArray` function priority use `sortField` property.
  - colKey priority use `StkTableColumn['key']` property.
* Deprecate:
  - `setHighlightDimRow` not support method `js`

## 0.6.18
* Bugfix
  - fix: `props.rowHeight` changed, but row height not change.
  
## 0.6.17
* Bugfix
  - fix: function `insertToOrderedArray()` if `sortConfig.emptyToBottom` is true, empty value should be insert to the bottom.

## 0.6.16
* Bugfix:
  - fix: `autoRowHeight` offsetBottom calculation error.
  - fix: `autoRowHeight` pageSize should be dynamic.

## 0.6.15
* Optimize
  - autoRowHeight scroll behavior. If all rows height has got, virtual list offset bottom will be calculated
* Bugfix:
  - fix: autoRowHeight not work property, when rowKey is number. Now if rowKey is number,  deal as string
  
## 0.6.14
* Change
  - `virtual_on` policy changed: if props.dataSource length > pageSize, `virtual_on` will set true.
  
## 0.6.13
* Feature
  - emits : `row-click` `current-change` `row-dblclick` `row-menu` `cell-click` `cell-mousedown` add `rowIndex` param
* fix
  - expandRow error: `dataIndex` of undefined

## ~~0.6.11~~ 0.6.12
* Feature
  - add: Support `Home` `End` key to scroll table.
* Bugfix
  - fix: theme `light`, not append class `light` to stk-table root element.
  - fix: `.at(-1)` syntax to `.slice(-1)[0]` to support old browser.
  - fix: `defaultSort` not work correctly when `sortConfig.defaultSort.order` is `asc`.

## 0.6.10
* Optimize 
  - Optimize scroll performance.(Fix: Execute code branches that do not meet expectations, when scrolling y)
  - Optimize code performance(Array shallow copy)
* Change
  - Change th background-color in `light` theme.

## 0.6.9
* Feature
  - add: `emits['cell-mousedown']`
  - add: `props.scrollRowByRow` to support scroll row by row.

## 0.6.8
* Bugfix
  - fix: StkTable emit function's type definition.

## 0.6.7
* Feature
  - add: css var `--cell-padding-y` to change td padding y.
* Bugfix
  - fix: `:hover` style cover the `.active` style.

## 0.6.6
* Feature
  - export `binarySearch` function.
  - add: `customBottom` slots.
  
## 0.6.5
* Feature
  - support expand row in virtual mode.
  - `props.colResizable` support `{disable: (col:StkTableColumn) => boolean}`
* ⭐**Break Change**:
  - remove the table width style `!important` when colResizable is true. Support user set `props.width` to cover it.
  - row hover & row active: background-color +1 css selector weight for custom row style.
  - empty string "" not trade as empty value. It will be sort.
* Bugfix
  - fix: `StkTableColumn['width']` not work correctly.
  - fix: when props.showHeaderOverflow not set, the header row height not work correctly in virtual mode .
  - fix: when `props.border=false`, the border still shown.
  - fix: `StkTableColumn['fixed']` column not work correctly in multi header table in some situation.
  - fix: dataIndex == "" column not be dragged to switch columns.

## 0.6.4
* Feature
  - Add: `StkTableColumn['sortConfig']` to support column localeCompare.
  - `StkTableColumn['minWidth']` Can affect the minimum width of column width adjustment.
* Optimize
  - `StkTableColumn['width']` if set number string, auto append `px`.
* Bugfix
   - fix vue2 compiler template parse error cause by vue-loader.

## 0.6.3
* Change: old key `dataIndex` replace to `props.colKey` result.
  - th attribute `key` & `data-col-key` replace to `props.colKey`.
  - `props.hideHeaderTitle` callback support `colKey`.
  - exposed function `setSorter` , first params `dataIndex` support `colKey`.
  - `props.sortConfig.defaultSort` add new attribute `key`.
* ⭐**Break Change**:
  - exposed function `getSortColumns` return key `dataIndex` to `key` 
* Bugfix: 
  - incorrect table th sticky top when use multi header, because it use `props.rowHeight` to calculate top.(quick resolve: add `props.headerRowHeight` to fix).
  - multi header fixed left error. 
  - fix th draggable always be true.

## 0.6.2
* Bugfix: Click the sort triggered by the header. If the col.sorter is false, it will not be processed. Sorting triggered by setSorter remains popular.
 - 
## 0.6.1
* Bugfix: 
  - fix: `props.headerDrag = true` not work.

## 0.6.0

* Feature:
  - Support variable row height virtual scroll.
    - Add: `props.autoRowHeight`.
    - Add: `props.rowHeight` means expected row height.
    - expose `setAutoHeight` & `clearAllAutoHeight` function.
  - Export `setHighlightDimRow` & `setHighlightDimCell` option types.
* Bugfix: 
  - `DragRow` not work in firefox, because firefox not support `dataTransfer.clearData()`.
* ⭐**Break Change**:
  - `--header-row-height` will not extends `props.rowHeight`
  - `sortConfig.stringLocaleCompare` default value change to `false`.
  - remove deprecated `stkTableRef.setHighlightDimRow` param of `option.useCss`


## 0.5.0

* Feature: 
  - Support expand row:
    - Add: Expose `setRowExpand`.
    - Add: Emit `toggle-row-expand`.
    - Add: `StkTableColumn['type']` `expand`.
    - Add: Slot `expand`.
    - Add: `StkTableColumn.customCell` new prop `expanded`.
    - Add: `props.expandConfig`.
    - Add: `props.headerDrag.mode` `props.headerDrag.disabled`.
  - Support drag row switch order:
    - Add: `StkTableColumn['type']` `dragRow`.
    - Add: `props.dragRowConfig`.
* Change: 
  - Remove deprecated type `CustomHeaderCellFunc` & `CustomCellFunc`.
  - change th drag dataTransfer.effectAllowed to `move`.
* ⭐**Break Change**
  - If `props.headerDrag` is `true`, in this version, you needn't set `@col-order-change` to change columns order. Only set props.columns to `v-model:columns` will work.
  - `props.headerDrag` not support function. Use `{disabled: func}` instead;
* Fix: 
  - Invalid th height in virtual mode.
  - Error seq in virtual mode.
  - Error `rowIndex` in `StkTableColumn['customCell']` props when in virtual mode.


## 0.4.15

* fix: `props.cellActive` not effective.

## 0.4.14

* optimize: optimize defineExpose function comment.(use jsdoc @see & @link)
* feature: `props.cellActive[false]` Control whether to highlight **Selected** cells.
  - `props.selectedCellRevokable[true]` click selected cell to cancel select
  - emit `cell-selected` 
  - expose `setSelectedCell` set default selected cell 
* fix: `setCurrentRow` when set option.silent = false, `@current-change` third param select always true

## 0.4.13

* feat: `StkTable` emit `col-resize` when drag col width change.

## 0.4.12

* feat: `StkTable` expose `setCurrentRow` function. First param support row object.
* fix: table stripe color error in virtual mode.

## 0.4.11

* feat: export strCompare from './utils';
* feat: new `props.smoothScroll` default: chrome < 85 ? true : false.
* optimize: if not virtual table, need not do auto resize function.
* fix: `StkTable.setHighlightDimCell` first parameter type accept number.
* fix: `insertToOrderedArray` emptyToBottom bugfix.

## 0.4.10

* optimize: the experience drag resize fixed right cols
* fix: error when sort with null row
* fix: `StkTable.setCurrentRow` param accept `undefined` to clear currentRow
* change: `emit('sort-change')` col will return null, when defaultSorter.dataIndex cannot find in props.columns
* change: `props.sortConfig.defaultSort` add prop `sortField` `sortType` `sorter` consistent with `StkTableColumns` fields related to sorting.

## 0.4.9 

* fix: hover, active style in stripe mode.
* fix: defaultSort cause  `sort-change` callback param: 'col' not right.

## ~~0.4.7~~ 0.4.8

* fix: virtualScrollY calculate error. which cause error load when props.stripe is true.
* fix: multi header. `th>div` max-height error.
* fix: `PageUp`&`PageDown` key function in simple table(not virtual).
* feature: watch props.virtual.
* revert: `0.3.7-fix-1` virtual padding in independent tbody -> now revert in main tbody. Because it's not worked property in old vue version or old browser version.
  -  use `vt-on` to resolve the stripe color problem.
* change: class name : `virtual-x-left`& `virtual-x-right` rename -> `vt-x-left`&`vt-x-right`

## 0.4.6

* revert: StkTableColumn&lt;DT&gt;, DT type to any.

## ~~0.4.4~~ 0.4.5

* fix: `StkTableColumns["customCell"]/StkTableColumns["customHeaderCell"]` prop optional。
* fix: not set `props.fixedColShadow` fixed column scroll error.

## 0.4.3

* feature: `props.rowHover[true]` 控制是否高亮**悬浮**的行。
* feature: `props.rowActive[true]` 控制是否高亮**选中**的行。
* feature: `props.rowCurrentRevokable[true]` 控制选中的行再次点击是否可以取消。

## 0.4.2

* feature: `CustomHeaderCellProps` 新增 `rowIndex/colIndex`。
* fix: 虚拟滚动，滚动条不在顶部时，表格数据变少导致滚动条位置计算错误。
* fix: rowKey 为 `undefined` 异常高亮行。
* fix: row not object 时的兜底。
* fix: `StkTableColumn.customCell / customHeaderCell` 类型修改，解决 customCell 入参被推断为any的问题。
* fix: 滚动虚拟滚动表格滚动条到边界情况时，继续滚动不会触发祖先容器的滚动事件。
* fix: `SortState["dataIndex"]` type should be `keyof T`
* fix: `emit(e:'current-change')` row type DT => DT | undefined

## 0.4.1

* optimize: 优化滚动体验。使用 `wheel` 事件进行滚动，以防止滚轮滚动过快导致短暂白屏。
* fix: `firefox` 兼容。

## 0.4.0

* feature: 固定列阴影支持 fixed sticky 动态变化。
  - fix: 固定列层级调整。防止左侧固定列覆盖在右侧固定列上。
  - change: 现在列不处于固定状态时，不会为其添加z-index。
  - change: 固定列z-index由行内定于变为css定义。
* change: 添加三个tbody的class类名。
* change: `cellFixedMode` 为relative下，固定列都放在两侧。
* fix: 调整z-index ，解决固定列阴影纵向滚动时与表头阴影叠加的问题。


## 0.3.7

* fix: 新增tbody用于实现虚拟滚动上下距离，解决`props.stripe` 在虚拟滚动是否开启时表现不同的问题。
* fix: td `line-height` 为 1 导致英文基线下方部分被截断。现设置为默认值。
* fix: `highlightDim` 方法，修复高亮不返回当前背景颜色的问题。

## 0.3.6

* fix: 列数从多变少时，virtualScrollX.endIndex 超出数组长度的问题。

## 0.3.5

* fix: `initVirtualScrollY` 入参为 0 时应当去获取容器高度。
* change: `StkTableColumn.customCell` 当传入函数式组件，其 props 命名更改为 camelCase。（cell-value => cellValue）

## 0.3.4

* feature: `setHighlightDimRow`/`setHighlightDimCell` 参数 `options.method`在 `animation` 的情况下支持控制帧率。
* change: `setHighlightDimRow` / `setHighlightDimCell` 默认参数 `options.method` 调整为 `animation`。
* optimize: 横向虚拟滚动时，最右侧预渲染列是否出现算法更精准。
* fix: 修复非虚拟滚动时，设置 `props.rowHeight` 与 `props.headerRowHeight` 无效的问题。但仍会被内容撑开。
* fix: 修复 `props.stripe` 为true时，autoResize 有时会失效的问题。

## 0.3.3

* feature: 新增`props.cellFixedMode` 配置，设置为`relative` 时，将使用 `position:relative` 实现固定列固定头。
* optimize: 滚动条在最左边或最右边时，对应的固定列不分层。去除 `position:sticky`
* change: 非固定列单元格 `z-index` 原为 1 调整为 不设置。

## 0.3.2

* feature: 单元格事件
  - `props.cellHover`启用td hover状态
  - 新增 `cell-mouseenter` `cell-mouseleave` `cell-mouseover` 事件。
* change: 点击行后，再次点击取消噶奥良。
  - current-change 新增参数，{select: boolean} 表示是否选中。
* change: 减少css选择器层级。th background-color 变更为inherit。
* change: `tr` 移除 `transform:translateZ(0)` 进行分层。有需要时用户可以手动添加样式分层。
* change: remove `tbody` `position:relative`。
* fix: 高亮行时，有概率不触发高亮的问题。
* fix: 修复 legacy 模式下固定表头固定列问题。

## 0.3.1

* fix: `.highlight-row` `.highlight-cell` class 浏览器兼容。
* fix: 纵向滚动预渲染1行。，防止特殊高度情况，表格滚动下方有空白。

## 0.3.0

* feature: `StkTableColumn` 新增 `type`字段，配置 `seq` 表示为序号列。
  - 新增 `props.seqConfig.startIndex` 控制序号列开始序号。
* feature: `setHighlightDimRow`/`setHighlightDimCell`。
  - ⭐**break change**:最后参数option，deprecated -> `option.useCss`，使用 `option.method` 代替。
  - 新增 `option.method`
    - 取值 `animation` 时使用 [Animation API](https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API) 实现。
  - 新增 `option.keyframe`：使用 Animation Api设置动画 `option.method` = `animation` 时生效。
  - 新增 `option.duration`: 动画持续时间。
  - 新增 `option.className`: 用于自定义高亮类。`option.method` = `css` 时生效。
* optimize: 不合适的 td z-index
* optimize: `tr` 添加 `transform:translateZ(0)`, 用于提升合成层，提升高亮行性能。
* optimize: `setHighlightDimRow` 使用 `document.getElementById` 实现。优化渲染性能。
* optimize: StkTable.vue 中 变量`tableHeader`/`tableHeaderLast` 转为 `shallowRef` 优化
* change: 移除`props.highlightConfig.color`，用于可自行通过css改变颜色。新增的 Animation API，可实现颜色修改。
* change: 虚拟滚动下，默认高亮帧率 10 -> 30。
* fix: **非**虚拟滚动时，键盘上下按键及`PageUp`/`PageDown`无法滚动问题。
* fix: **非**横向虚拟滚动时，列宽不设置为变为默认列宽的问题。
* fix: **非**虚拟滚动时，列固定计算应优先使用 `minWidth` 计算，非 `width`。

## 0.2.9

* feature: 新增`props.highlightConfig` 支持配置高亮参数（持续时间，颜色，频率（虚拟滚动））。
* feature: `highlightDimRow` `highlightDimCell` 方法增加参数`option.className` 用于自定义高亮类。
* optimize: 横向虚拟滚动计算优化。在有左侧固定列时，横向虚拟区间范围缩小。

## 0.2.8

* fix: 多级表头 `fixedColClassMap` 异常

## 0.2.7

* feature: `setHighlightDimRow` 新增第二参数 options.useCss 表示强制使用css 关键帧动画。否则在虚拟滚动情况下，默认js计算高亮。
* optimize: 使用 computed 优化 `getCellStyle`。
* optimize: 使用 computed 优化 `getFixedColClass`。
* fix: 高亮开始值不应设置为空。

## 0.2.6

* feature: `props.emptyCellText` 支持传入函数 ({row, col}) => string;
* feature: `props.sortConfig.defaultSort` 添加 `silent` 属性，表示是否触发 `sort-change`事件。默认false。表示触发。
  - fix: 此配置用于修复defaultSort不触发sort-change 的问题。
* fix: package.json types
* fix: `highlightDimRow` 在 vue2.7 不生效的问题。

## 0.2.5

* feature: `props.sortConfig.stringLocaleCompare` 控制是否使用 Array.prototype.localeCompare 排序字符串。默认true。
* feature: `props.hideHeaderTitle` 控制th的 title 属性是否展示。
* optimize: 优化虚拟滚动 pageSize(减去表头高度)
* optimize: `StkTableColumn` 中的 `width`,`minWidth`,`maxWidth` 支持配置数字。
* fix: `PageUp`/`PageDown` 按键翻页会大于一页的情况。
* fix: `props.stripe` 时，虚拟滚动导致斑马纹错位问题。
* fix: `props.theme` 改变时，高亮颜色有误的问题。
* fix: 多级表头，父级表头设置 `fixed` 也可以固定。
* change: `insertToOrderedArray` 新增参数 `sortConfig`对齐 `tableSort` 方法。

## 0.2.3

* feature: `props.sortConfig.defaultSort` 控制默认排序。
* fix: 修复 `props.dataSource` 为 `shallowRef` 时，高亮行异常的问题。

## 0.2.2

* feature: `props.sortConfig` 配置排序规则排序。
  - `props.sortConfig.emptyToBottom`可配置空数据是否参与排序。
  - `tableSort` 方法新增 `sortConfig` 参数。

## 0.2.1

* feature: 多级表头固定列阴影。
* feature: `StkTable` expose `getSortColumns`，用于获取当前排序信息。
* feature: `props.headerDrag` 支持传函数，配置那些列可以被拖动。
* change: `auto-resize` debounce  `500ms` -> `200ms`
* optimize: `StkTable.vue` 文件script 中 lang `tsx` -> `ts`。方便vue2.7引入使用。
* fix: `headerDarg` 拖动文字节点，控制台报错的问题
* change: `stk-table` border,`headless` border-top

## 0.2.0

* optimize: 新增 `props.optimizeVue2Scroll` 优化vue2滚动流畅度。
* optimize: 减少 css 一些选择器层级。
* change: 表格border-left 不再由最左侧单元格提供。而由外层容器提供。
* fix: `@scroll` 事件返回的 startIndex , endIndex 不正确的问题。
* fix: watch `props.fixedColShadow` 响应。
* fix: `current-change` 在 `props.dataSource` 不用ref包的情况下。判断相等有误，导致重复触发的问题。使用rowKey判断解决。
* fix: 横向虚拟滚动右侧列会在视口加载的问题。

## 0.1.0

* feature: 固定列阴影。通过`props.fixedColShadow` 开启。出于与旧版行为保持一致，默认关闭。
* feature: `PageUp`/`PageDown` 滚动表格。
* change: `slot.tableHeader` props `column` -> `col`。
* change: 排序箭头css `arrow-up/arrow-down` id选择器 -> class选择器。
* feature: 新增 `props.headerRowHeight` 控制表头行高。
* optimize: virtualX_on 计算规则更改位超出容器宽度 + 100时开启。(之前为超出容器宽度*1.5)。

## 0.0.2

* fix: 2级表头滚动问题。
* feature: 支持任意多级表头。
* change: th z-index 3 -> 4, fixed时 4 -> 5

## 0.0.1

* feature: `props.stripe` 表格斑马条纹。
* feature: 新增`@scroll-x` 事件，用于区分横向滚动和纵向滚动。原scroll事件只响应纵向滚动事件。
* fix: `virtual-x` 右侧有固定列时，宽度计算有问题。
* update: `auto-resize` prop 支持传回调方法。用于resize后执行。
* feature: `props.rowHeight` 控制行高。

## 0.0.1-beta.9

* revert: 添加.stk-table-main width相关的默认值。
* fix: 为兼容vue2.7，不能将props放在单独文件。只能放在.vue中。
* revert: 为方便直接引用src的源码使用，style.css要求用户环境安装postcss，现替换为style.less。

## 0.0.1-beta.8

* revert: 取消.stk-table-main width相关的默认值。
* fix: col resizable

## 0.0.1-beta.7

* remove less, use css + postcss instead
* add: 鼠标悬浮在表格上时，键盘按下箭头滚动虚拟滚动列表
* 增强 StkTableColumns["sorter"] 的类型

## 0.0.1-beta.6

* 优化 StkTableColumn fixed 遍历。
* expose sortCol 用于判断表格是否在排序状态。
* fix: `tableSort` 入参dataSource 为空时报错的问题。
* fix: `autoResize` scrollTo 问题。
* feature: `autoResize` 使用 `ResizeObserver`
* fix: `stk-table-main` 样式兼容 min-width: 100%, width: fit-content;

## 0.0.1-beta.5

* expose initVirtualScroll
* remove vue style scope
* 默认不展示排序按钮。点击表头排序后显示箭头。
* 增加 props.autoResize 当window 触发 resize 时，自动重新计算虚拟滚动。

## 0.0.1-beta.4

* 修改props.border 为 props.bordered 取值 "h" | "v" | "body-v"

## 0.0.1-beta.3

* 优化 Order 类型
* 增加props.border = horizontal 表示仅展示横向边框。

## 0.0.1-beta.2

* customCell 入参增加 cellValue。
* props.fixedMode 控制表格 table-layout 为fixed
* expose 方法 scrollTo 调整参数。接收null时，不设置位置，而非原来的默认为0.

## before 1.5.0

* 转换 CompositionApi
* webpack -> vite
* 多级表头列宽拖动。

## before 1.4.0

* 实现 fixed: 'right'.存在fixed: 'left' 列，覆盖fixed: 'right'列的问题。

## before 1.3.1

* v-bind.props 有问题。移除。
* 移除不需要的v-if判断

## before 1.3.0

* 列宽拖动，列默认不铺满容器。
  * 移动量不小于最小列宽。指示器逻辑更新。

## before

* tableSort 参数 order, dataSource 位置互换
* 1.3.0 列宽拖动，列默认不铺满容器
* 1.2.3 v-bind.prop 优化, col.prop row.prop
* 1.2.2 td th style 优化
* 1.2.1 高亮单元格优化
* 1.2.0 props.rowClassName,td line-height
* 1.1.1 使td 背景为透明，fixed td背景继承tr背景
* 1.1.0 基于性能问题，不支持customCell传递函数，
