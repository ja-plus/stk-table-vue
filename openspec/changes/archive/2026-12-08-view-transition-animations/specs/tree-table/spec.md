# tree-table Delta Spec

## ADDED Requirements

### Requirement: 展开/收起的可选过渡动画

`props.viewTransition.rowExpand` 开启且环境支持动画时，行展开（expand 列）与树形节点开合 SHALL 播放过渡动画：因行增删而推移的行做纵向位移，新增出现的行附加淡入；关闭时行为不变（瞬时开合）。`toggle-row-expand` / `toggle-tree-expand` 事件的触发时机与参数不因动画改变。

#### Scenario: 开启动画的树开合

- **WHEN** `viewTransition.rowExpand` 为 true，点击树节点折叠图标收起子树
- **THEN** 被移除区域下方的行向上推移至新位置，事件正常发出

#### Scenario: 批量展开共用一次动画

- **WHEN** 开启动画后调用 `setTreeExpand` 批量展开多个节点
- **THEN** 该次调用产生的全部布局变化共用一次过渡动画完成
