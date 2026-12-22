# DOM tbody 渲染器性能实验报告（branch: `perf/dom-renderer`）

> 目标：按「只用 DOM 实现」的要求尝试提升表格性能（不采用 canvas），并对比、迭代、量化收益。
> 结论：**不换 Vue 框架**，在 Vue 组件内部为 tbody 增加一条命令式 DOM 渲染路径，并抽象为可选 feature `src/StkTable/features/useDomBody.ts`（`registerFeature(useDomBody)` + prop `domBody` 启用）；默认 `domBody=false` 保持原有 Vue 模板（vnode）路径不变，保留原有 API、表头/表尾、插槽和高级特性回退。

## 结果摘要

| 场景（真实 Chrome，headless） | Vue 模板路径 | DOM 路径 | 变化 |
|---|---|---|---|
| 非虚拟 500 行 × 20 列 mount | 319.1ms | 204.9ms | **-36%** |
| 非虚拟 500×20 原地更新（10 次，平均帧间隔） | 72.3ms | 21.2ms | **-71%（约 3.4x）** |
| 非虚拟 500×20 原地更新 TaskDuration（10 次累计） | 808.7ms | 230.3ms | **-72%** |
| 10K×10 滚动 120 帧 TaskDuration | 644.3ms | 519.3ms | -19% |
| 10K×30 列（带固定列）滚动 TaskDuration | 1385.2ms | 951.9ms | **-31%** |
| 50K×20 autoRowHeight 滚动 TaskDuration | 677.9ms | 468.0ms | **-31%** |
| 4x CPU 降速：10K×30 列滚动平均帧间隔 | 44.9ms（~22fps） | 28.4ms（~35fps） | **-37%** |
| 4x CPU 降速：10K×30 列 TaskDuration | 5463ms | 3476ms | **-36%** |
| 4x CPU 降速：非虚拟 500×20 更新平均帧间隔 | 263.1ms | 84.2ms | **-68%** |
| 滚动换窗时组件 render 次数（60 帧） | 60 | 0 | **-100%** |
| 滚动换窗每帧 DOM mutation 数（30 列固定列） | 8（含 3 次移除 + 3 次插入） | 4（1 次移除 + 1 次插入 + 2 次占位行 style） | 减半 |

注：正常 CPU 下所有虚拟滚动场景都能跑满 60Hz（rAF 间隔被 16.6ms 封顶），差异主要体现在 CDP `TaskDuration`（主线程总工作量）与高负载/降速下的帧间隔；`domPerf.mjs` 的 JSON 里保存了完整指标。

## 实现方式

1. **模板双分支**：`tbody` 增加 `v-if="domBodyEnabled"` 的空 `<tbody ref="domTbodyRef">`，`v-else` 保留原 Vue 模板分支；事件委托处理器、`class`/`style` 与原路径保持一致。
2. **命令式 DOM 同步**（`useDomBodyRenderer.ts`）
   - 按 `key` 复用行 `tr` / 单元格 `td`（`data-row-key` / `data-col-key` + spacer/ph 键），只更新属性与文本发生变化的节点；
   - 首次渲染用 `DocumentFragment` 批量插入，避免逐行插入；
   - 仍写入 `trRef` 供 `autoRowHeight` 的行高测量使用；
   - `onMounted` 同步完成首屏渲染，后续由 `watchEffect`（pre-flush）在渲染前增量同步。
3. **描述模型与行级缓存**（`StkTable.vue` 的 `buildDomBodyModel`）
   - 复用现有 `getTRProps` / `getTDProps` / `getBodyColumns` / `shouldHideCell` / `getEmptyCellText` 语义，不复制业务规则；
   - 无合并列时按行缓存描述对象：每次仍读取行属性与单元格原始值以维持 Vue 响应式依赖追踪，但未变化时不重新分配描述对象、样式 Map 和文本；
   - 有合并列时关闭行缓存，走逐帧重建以保证合并/隐藏单元格正确。
4. **阻断窗口变化触发的整表重渲染**：`--row-height` 改为 `rowHeightCss` computed（等值短路），`virtualScroll` 的 `triggerRef` 不再触发根模板重渲染；tbody 更新完全由 DOM 同步完成。
5. **自动回退条件**（`domBodyEnabled`）：存在 `customCell`、`col.type` 非纯文本/`seq`（树形/展开/拖拽行等）、`scrollRowByRow` 激活、`fixedMode && headless && virtual` 时回退 Vue 模板；`areaSelection` 已验证可在 DOM 路径工作。
6. **可选 feature / 基准 A/B 开关**：通过 `registerFeature(useDomBody)` + `domBody=true` 启用 DOM 路径；`domPerf.mjs --vue-body` 将 prop 置为 `false` 走默认 vnode 路径做 A/B 对比。
7. **保持 DOM 输出等价**：`test/perf/domEquivalence.mjs` 对比 5 类场景的 tbody 结构、属性和虚拟窗口状态，全部一致。

## 迭代三：抽象为可选 feature（默认 vnode 路径不变）

- 全部 DOM 渲染逻辑（DOM 描述生成、行级缓存、reconciler、customCell 挂载上下文）从 `StkTable.vue` 抽到 `src/StkTable/features/useDomBody.ts`，按仓库现有 `useAreaSelection` feature 约定导出 `useDomBody`（带 `stkName`，可通过 `registerFeature(useDomBody)` 注册），并在 `src/StkTable/index.ts` 公开导出。
- 新增 prop `domBody?: boolean`（默认 `false`）。未注册 feature 或 `domBody=false` 时走 `ON_DEMAND_FEATURE` 的 stub，`domBodyEnabled` 恒为 false，原 Vue 模板（vnode）tbody 路径与之前完全一致；`--row-height` 在 vnode 路径也保留原始表达式。
- 启用方式：

```ts
import { StkTable, registerFeature, useDomBody } from 'stk-table-vue';
registerFeature(useDomBody);
// <StkTable :dom-body="true" ... />
```

- 基准脚本 `browser-app` 启动时注册 feature，DOM 路径场景传 `domBody: true`，`--vue-body` 走默认 vnode 路径；`test/domBodyRenderer.test.js` 显式 opt-in 并新增渲染次数为 0 的断言；`test/silentScroll.test.js` 恢复原 vnode 路径 canary。
- 未注册 feature 时 `useDomBody` 实现不进入默认包产物（`@__PURE__` + 条件注册，与 areaSelection 相同约定）。

## 迭代二：支持 customCell（以及内置自定义单元格）

第一版对带 `customCell` 的列回退模板路径；第二轮让命令式 DOM 渲染器也接管自定义单元格列（Vue 3）：

- **挂载方式**：复用 Vue 3 的 `render(vnode, td)` 将组件直接挂载到 `td` 单元格（不是 `createApp`，避免额外应用实例开销）；保留原有 `class="table-cell-wrapper"`、`tabindex="-1"`、props 与 `stkFoldIcon/stkTreeIndent/stkDragIcon` 插槽语义。组件实例在 DOM 路径中随单元格复用，滚动保留行时不重建、不丢失内部状态；行/单元格移除、回退模板、表格卸载时统一 `render(null, td)` 卸载，避免泄漏。
- **组件上下文兼容**：命令式挂载的组件没有 Vue 父组件链，内置 `FilterCell` / `CheckboxCell` 通过 `getCurrentInstance().parent` 查找 StkTable 会失效。新增内部注入键 `STK_TABLE_INSTANCE_KEY`（`src/StkTable/context.ts`）：
  - StkTable setup 里 `provide` 自身实例；
  - 命令式挂载的 vnode 使用扩展后的 `appContext.provides`（`Object.create(appContext.provides)` 继承应用级 provide）注入实例；
  - 内置 FilterCell / CheckboxCell 查找实例时优先 `inject`，再回退 parent 链（模板路径行为不变）。
  - 注：用户自定义单元格若自行通过 `getCurrentInstance().parent` 链查找 StkTable，在 DOM 路径中不可用；内置自定义单元格已适配。
- **响应式更新**：行级缓存的原始值对比范围包含 customCell 列的 `row[col.dataIndex]`；值变化时重建该行描述并通过 `render(newVnode, td)` 增量更新组件 props，而不是卸载重建。
- **Vue 2.7 兼容**：通过 `import * as VueRuntime from 'vue'` 动态检测 `render` 是否存在；Vue 2.7 没有该 API 时 `domBodyEnabled=false` 自动回退模板路径。`h/getCurrentInstance/provide/inject` 均已在源码现有 Vue 2.7 兼容用法范围内。
- **其他**：空数据提示改为 `noDataVisible` computed（等值短路，避免内部 `dataSourceCopy` 变化时无意义重渲染）；`domPerf.mjs` / `domEquivalence.mjs` 增加 customCell 场景；`test/domBodyRenderer.test.js` 增加自定义组件 props 更新、内部状态保持、卸载/回退卸载等回归用例。

### 迭代二结果（真实 Chrome）

| 场景 | Vue 模板 | DOM 路径 | 变化 |
|---|---|---|---|
| 10K×10 customCell 滚动 TaskDuration（正常 CPU） | 849ms | 708ms | -17% |
| 非虚拟 500×20 原地更新 TaskDuration（正常 CPU，迭代一数据） | 808.7ms | 230.3ms | 约 -72% |
| 4x CPU 降速：10K×10 customCell 滚动平均帧间隔 | 32.1ms（~31fps） | 16.6ms（~60fps） | **约 -48%** |
| 4x CPU 降速：10K×10 customCell 滚动 TaskDuration | 3893ms | 1547ms | **-60%** |
| 4x CPU 降速：10K×10 customCell 更新平均帧间隔 | 25.8ms | 16.5ms | -36% |
| 4x CPU 降速：10K×10 customCell 更新 TaskDuration | 802ms | 336ms | **-58%** |

验证：`npx vitest run` 36 文件 / **386 用例全部通过**；`pnpm test:types` 通过；`domEquivalence.mjs` 6 个场景（含 customCell）DOM/模板输出等价；`browserPerf.mjs` 通过。

## 迭代记录

- **v1（正确性优先）**：初版命令式 DOM 渲染器跑通 380/381 单测（唯一失败是旧 canary 断言「窗口变化必须触发组件重渲染」，已按新架构更新）。
  - 发现 `watchEffect(..., { flush: 'post' })` 在该路径上会带来明显更高的 TaskDuration（同一任务被推迟到 post 队列后，渲染管线多付成本）；改为默认 pre-flush + `onMounted` 同步首屏后，`TaskDuration` 和 CPU 降速下的帧间隔明显改善。
- **v2（消除每帧分配）**：Profile 显示每帧都为约 220 个单元格重建描述对象与属性 Map（`syncCells`、`patchContent`、`getTDProps` 占主要时间）。加入行级描述缓存 + 原始值比较后，120 帧采样中 `syncCells` 9.4→1.1ms、`patchContent` 7.8→1.9ms、`getTDProps` 6.4→0.6ms。
  - 缓存必须保留响应式依赖读取，已加单测覆盖「原地修改 `reactive` 行数据后单元格文本更新」。
- **v3（挂载/变更批量优化）**：`DocumentFragment` 批量插入 + 新建行直接创建单元格；非虚拟 mount/update 收益进一步稳定。
- **对比与验证**：
  - `node test/perf/domPerf.mjs --label=final-dom` / `--label=final-vue --vue-body` / `--cpu=4`
  - `node test/perf/domEquivalence.mjs` 通过
  - `node test/perf/browserPerf.mjs` 通过（滚动换窗 render 次数从 60 降为 0）
  - `npx vitest run`：36 文件 / 384 用例全部通过（新增 `test/domBodyRenderer.test.js` 3 例）
  - `pnpm test:types` 通过

## 已知边界与后续方向

- 树形/展开/拖拽行（`type: 'tree-node' | 'expand' | 'dragRow'`）与 `scrollRowByRow` 仍走 Vue 模板；Vue 2.7 消费方存在 `customCell` 列时也自动回退模板路径。自定义单元格在 Vue 3 已由 DOM 渲染器接管；若需要 Vue 2.7 的 customCell DOM 路径，需要额外实现 Vue 2.7 的组件挂载适配。
- 原生 `<table>` 的布局/绘制仍是剩余主成本（非虚拟表尤其明显，单靠 JS 无法消除）；进一步优化需从减少参与布局的单元格（虚拟滚动/固定行高）、真实浏览器下验证 `contain`/`content-visibility` 或改成 div/grid 渲染方向入手，canvas 方案按要求不采用。
- 只有在明确要做「跨框架渲染内核」产品时才考虑拆 headless core + Web Component/vanilla 适配层；本次实验不需要承担该重写成本。

## 复现命令

```bash
node test/perf/domPerf.mjs --label=final-dom
node test/perf/domPerf.mjs --label=final-vue --vue-body
node test/perf/domPerf.mjs --label=final-dom-cpu4 --cpu=4
node test/perf/domPerf.mjs --label=final-vue-cpu4 --vue-body --cpu=4
node test/perf/domEquivalence.mjs
node test/perf/browserPerf.mjs
```
