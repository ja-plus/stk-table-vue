# 自定义单元格复用 <Badge type="tip" text="1.4.0" />

**判断一列能否复用，先问：同一个组件刚显示完 A 行，直接把 `row` 换成 B 行，它能立刻正确显示 B 吗？** 如果可以，并且纵向虚拟滚动时频繁创建组件，就值得在这一列试试 `reuseCustomCell`。

## 哪些列适合开启？

| 场景 | 建议 |
| --- | --- |
| 价格、涨跌幅、状态标签、图标组合 | 如果内容和样式都由 props 决定，优先在这些列试用。 |
| 输入框、展开中的菜单、带校验的表单 | 保持默认。复用可能让下一行继承草稿、焦点或错误提示。 |
| 按行请求详情、订阅行情的组件 | 仅在能按行标识切换订阅、取消旧请求并丢弃过期结果时开启。 |
| 普通文本、很少换行的小表格、主要横向滚动的表格 | 通常无需开启。复用主要节省纵向换行时的组件挂载和卸载开销。 |

## 只对展示列开启

```ts
import { reuseCustomCell } from 'stk-table-vue';
import StatusCell from './StatusCell.vue';
import NoteEditor from './NoteEditor.vue';

const columns = [
    { dataIndex: 'status', customCell: reuseCustomCell(StatusCell) },
    { dataIndex: 'note', customCell: NoteEditor },
];
```

`reuseCustomCell` 接受组件或函数式组件，作用于当前表体列。请为表格配置稳定、唯一的 `rowKey`。同一个组件在其他列仍可使用默认生命周期。

## 观察实例如何复用

点击 **ID 100**，再点击 **ID 0**。两列使用同一个组件；`#` 后的数字是实例创建时分配的编号。默认列换到新行会重新挂载，右列用 `reuseCustomCell(StatusCell)` 保留同列槽位中的实例，状态文本随新行更新。比较两列的编号变化，无需假设每次都按固定顺序分配实例。

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

## 避免显示上一行的数据

当 A 行离开可视区，表格可以把它的 DOM 位置分配给 B 行。默认模式会为 B 创建新的单元格组件。开启复用后，同列组件只更新 props，`setup` 和 `onMounted` 不会重新执行。移除列或销毁表格仍会卸载实例。

例如，`ref(props.row.status)` 只读取首次挂载时的值。展示状态时直接读取 `props.cellValue`，或用 `computed(() => props.row.status)`。如果需要跨滚动保留草稿，请按 `rowKey` 存在组件外部，避免把草稿绑定到可复用的实例上。

使用 `shallowRef` 时，同时替换变更的行对象和数组，让单元格收到新的 `row`：

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```

## 性能对比

| 指标 | 1.3.2 默认 | 1.4.0-beta.4 默认 | 1.4.0-beta.4 全列复用 |
| --- | ---: | ---: | ---: |
| 纵向平滑 FPS | 19.15 | 18.50 | **27.55** |
| 纵向 1% Low FPS | 8.6 | 10.0 | **20.0** |
| 纵向掉帧率 | 68.2% | 69.3% | **54.3%** |
| 横向平滑 FPS | 33.80 | 40.65 | 40.95 |
| 首次渲染耗时 | 453 ms | 440.5 ms | 446 ms |

同一版开启复用后，纵向平滑 FPS 提升 **48.9%**，掉帧率降低 **15 个百分点**。横向滚动和首次渲染没有明显收益。实际效果取决于可见列数和组件挂载成本。

测试使用 `vue-virtual-table-benchmark` 生产构建（1 万行 × 40 列，全部使用自定义组件，开启双向虚拟滚动），与上方演示分开运行。环境为 Vue 3.6.0-rc.20、Chromium 160、60 Hz。三组按表头顺序正反各跑一次，使用 npm 1.3.2 和本地打包的 beta.4。每次首次渲染测一次；各方向预热 1 轮、测 5 轮取中位数，表中为两次结果的平均值。

相关文档：[自定义单元格](/main/table/advanced/custom-cell) · [更多优化](/main/other/optimize#reuse-custom-cell)
