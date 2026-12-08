# column-management Delta Spec

## ADDED Requirements

### Requirement: 表头拖拽换列的可选过渡动画

`props.viewTransition.colOrderChange` 开启且环境支持动画时，表头拖拽换列（`headerDrag`，mode 为 `insert` / `swap`）完成后，被拖列与中间被推移的列（表头与可视区域单元格）SHALL 横向位移动画到新位置；关闭时行为不变（瞬时换列）。`col-order-change` 事件与 `update:columns` 的触发不因动画改变。

#### Scenario: 开启动画的列换序

- **WHEN** `viewTransition.colOrderChange` 为 true，用户拖动表头列到新位置
- **THEN** 相关列（含固定列）以位移动画滑向新位置，`update:columns` 正常更新

#### Scenario: mode 为 none 时不处理

- **WHEN** 开启列交换动画但 `headerDrag.mode = 'none'`，拖拽列
- **THEN** 组件不改变列顺序也不播放动画，仅触发事件
