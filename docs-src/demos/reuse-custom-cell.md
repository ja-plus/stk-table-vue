# 自定义单元格复用 <Badge type="tip" text="1.4.0" />

点击 **ID 100**，再点击 **ID 0**。两列使用同一个组件；`#` 后的数字是实例创建时分配的编号。默认列换到新行会重新挂载，右列用 `reuseCustomCell(StatusCell)` 保留同列槽位中的实例，状态文本随新行更新。比较两列的编号变化，无需假设每次都按固定顺序分配实例。

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

适合价格、状态等展示列。复用时 `onMounted` 不会再次执行；行标识变化时应取消旧请求，并按 `rowKey` 隔离编辑草稿。需要每行独立生命周期时，直接传入组件。移除列或销毁表格时实例会卸载。

使用 `shallowRef` 时，同时替换变更的行对象和数组，让单元格收到新的 `row`：

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```
