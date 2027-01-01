# Custom Cell Reuse <Badge type="tip" text="1.4.0" />

Click **ID 100**, then **ID 0**. Both columns use the same component. The number after `#` identifies an instance. The default column mounts new instances for incoming rows. The right column uses `reuseCustomCell(StatusCell)` to keep instances in the same column and update their props. Instance order can change.

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

Use this for prices and status labels. `onMounted` does not run again on reuse. Cancel pending requests when the row changes and store drafts by `rowKey`. Pass the component directly for an independent lifecycle per row. Removing a column or unmounting the table releases its instances.

With `shallowRef`, replace the changed row and the array so the cell receives a new `row`:

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```
