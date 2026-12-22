# DOM tbody 渲染加速 <Badge type="warning" text="Need Register" />

`domBody` 是一个可选 feature：在 Vue 3 下把表格的 `<tbody>` 改由命令式 DOM 渲染器维护，用于提升虚拟滚动、大表挂载和实时更新性能。默认 `false` 保持原有 Vue 模板（vnode）路径不变；表头、表尾、插槽、事件委托等仍由 Vue 负责。

::: tip 需要注册
该功能需要先调用 `registerFeature(useDomBody)` 注册，再通过 prop `domBody` 启用。
:::

## 启用方式

```ts
import { registerFeature, useDomBody } from 'stk-table-vue';

registerFeature(useDomBody);
```

```vue
<template>
  <StkTable
    row-key="id"
    :columns="columns"
    :data-source="dataSource"
    :dom-body="true"
    virtual
  />
</template>
```

## 生效范围与自动回退

| 场景 | 是否走 DOM 渲染 |
| --- | --- |
| 纯文本列 / `seq` 列 | ✅ |
| Vue 3 `customCell` 列 | ✅（通过 VNode `render(vnode, td)` 挂载/更新，保留组件状态） |
| 树形 `tree-node` / 展开 `expand` / 拖拽行 `dragRow` | 自动回退 Vue 模板 |
| `scrollRowByRow` | 自动回退 Vue 模板 |
| `fixedMode && headless && virtual` | 自动回退 Vue 模板 |
| Vue 2.7 的 `customCell` | 自动回退 Vue 模板（Vue 2.7 无 `render` API） |

其余功能（固定列、合并单元格、`virtualX`、`autoRowHeight`、区域选取、排序/筛选、高亮、列宽调整等）仍沿用既有 DOM 契约，不需要业务代码改动。

## 原理

- **默认 vnode 路径**：滚动或数据变化触发组件重渲染，Vue 为整个 `tbody` 创建 vnode 再 diff/patch（保留行也要重建 vnode）。
- **DOM 路径**：Vue 只负责响应式与表格外壳；`tbody` 由 `watchEffect` 驱动渲染描述模型，按行 key / 列 key 复用 `tr`、`td`，只更新变化的属性与文本。
- **行级缓存**：滚动时保留行仍读取响应式依赖并比对单元格原始值；未变化时返回同一个描述对象，Hook 直接跳过该行的 diff 与 DOM 操作。
- **customCell 桥接**：自定义单元格由 Vue `render(vnode, td)` 挂载和增量 patch；行/单元格移除、回退模板、表格卸载时通过 `render(null, td)` 正确卸载。
- **DOM 契约不变**：保留 `data-row-i` / `data-row-key` / `data-col-key` 等属性，事件委托、区域选取、高亮等既有逻辑直接兼容。

## 注意事项

- 默认 `false`，未注册 feature 时传 `domBody` 会给出提示并回退模板路径；建议在大量数据、高频滚动或实时刷新场景按需开启。
- `customCell` 在 DOM 路径中没有 Vue 父组件链：内置 `FilterCell` / `CheckboxCell` 已通过 `inject` 适配；若自定义单元格自行通过 `getCurrentInstance().parent` 查找 StkTable，请改用 props/事件传递，或暂不开启 `domBody`。
- 参考收益（真实 Chrome，4x CPU 降速）：30 列固定列滚动平均帧间隔 44.9ms → 28.4ms；`customCell` 滚动 32.1ms → 16.6ms；非虚拟 500 行 × 20 列单行更新 72ms → 21ms（正常 CPU）。
- 可运行仓库内 `test/perf/domPerf.mjs`、`test/perf/domEquivalence.mjs` 自行复现，详细记录见 `test/perf/DOM_RENDERER_REPORT.md`。

## Props

- [`domBody`](/main/api/table-props.md#dombody)
