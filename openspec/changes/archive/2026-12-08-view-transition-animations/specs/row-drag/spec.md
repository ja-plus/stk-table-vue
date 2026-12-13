# row-drag Delta Spec

## ADDED Requirements

### Requirement: 行拖拽换序的可选过渡动画

`props.viewTransition.rowOrderChange` 开启且运行环境支持动画时，行拖拽换序（mode 为 `insert` / `swap`）完成后，受影响的行 SHALL 从旧位置位移动画到新位置；关闭或未开启时行为不变（瞬时换序）。动画不改变 `row-order-change` 事件的触发时机与参数。

#### Scenario: 开启动画的换序

- **WHEN** `viewTransition.rowOrderChange` 为 true，用户拖拽行完成换序
- **THEN** 换序后的行以位移动画滑向新位置，事件正常发出

#### Scenario: 未开启时的换序

- **WHEN** 未配置 `viewTransition`，用户拖拽行完成换序
- **THEN** 瞬时换序，无任何动画相关 DOM 副作用
