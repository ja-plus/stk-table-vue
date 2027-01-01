# Custom Cell Reuse <Badge type="tip" text="1.4.0" />

**Can a cell that just displayed row A correctly display row B as soon as its props change?** If it can, and vertical virtual scrolling mounts the component frequently, try `reuseCustomCell` on that column.

## When to enable reuse

| Column | Recommendation |
| --- | --- |
| Prices, percentage changes, status labels and icons | Good candidates when props determine both content and styles. |
| Inputs, open menus and forms | Keep the default to avoid carrying drafts, focus or validation errors into another row. |
| Row-specific requests or subscriptions | Enable only if you switch subscriptions, cancel requests and ignore stale responses when the row changes. |
| Plain text, small tables or mostly horizontal scrolling | Usually unnecessary. Reuse mainly saves mount and unmount work during vertical scrolling. |

## Enable reuse on a display column

```ts
import { reuseCustomCell } from 'stk-table-vue';
import StatusCell from './StatusCell.vue';
import NoteEditor from './NoteEditor.vue';

const columns = [
    { dataIndex: 'status', customCell: reuseCustomCell(StatusCell) },
    { dataIndex: 'note', customCell: NoteEditor },
];
```

Pass a component or function component. Reuse applies to this body column only. Give the table a stable, unique `rowKey`. Other columns can use the same component with its default lifecycle.

## Compare instances

Click **ID 100**, then **ID 0**. Both columns use the same component. The number after `#` identifies an instance. The default column mounts new instances for incoming rows. The right column uses `reuseCustomCell(StatusCell)` to keep instances in the same column and update their props. Instance order can change.

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

## Prevent stale values

When row A leaves the viewport, the table can give its DOM slot to row B. By default, B gets a new cell component. With reuse, Vue updates props without running `setup` or `onMounted` again. Removing the column or unmounting the table still unmounts the component.

`ref(props.row.status)` captures only the initial value. Read `props.cellValue` directly or use `computed(() => props.row.status)`. Store drafts outside the component by `rowKey` if they need to survive scrolling.

With `shallowRef`, replace the changed row and the array so the cell receives a new `row`:

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```

## Performance comparison

| Metric | 1.3.2 default | 1.4.0-beta.4 default | 1.4.0-beta.4 reuse on all columns |
| --- | ---: | ---: | ---: |
| Vertical smooth FPS | 19.15 | 18.50 | **27.55** |
| Vertical 1% low FPS | 8.6 | 10.0 | **20.0** |
| Vertical dropped frames | 68.2% | 69.3% | **54.3%** |
| Horizontal smooth FPS | 33.80 | 40.65 | 40.95 |
| Initial render | 453 ms | 440.5 ms | 446 ms |

On the same beta build, reuse improved vertical smooth FPS by **48.9%** and reduced dropped frames by **15 percentage points**. Horizontal scrolling and initial rendering showed little change. Gains depend on mount cost and the number of visible columns.

We ran `vue-virtual-table-benchmark` separately from the demo: production build, 10,000 rows × 40 custom columns, both axes virtualized, Vue 3.6.0-rc.20, Chromium 160 at 60 Hz. We tested npm 1.3.2 and a locally packed beta.4 in table order, then in reverse. Each run measured initial render once and took the median of five scroll trials per direction after one warm-up. The table averages the two runs.

Related: [Custom cells](/en/main/table/advanced/custom-cell) · [Performance tips](/en/main/other/optimize#reuse-custom-cell)
