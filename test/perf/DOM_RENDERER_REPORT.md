# DOM tbody 渲染器性能实验报告（branch: `perf/dom-renderer`）

> 目标：按「只用 DOM 实现」的要求尝试提升表格性能（不采用 canvas），并对比、迭代、量化收益。
> 结论：**不换 Vue 框架**，在 Vue 组件内部为 tbody 增加一条命令式 DOM 渲染路径（`src/StkTable/useDomBodyRenderer.ts`），保留原有 Vue API、表头/表尾、插槽和高级特性回退。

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
6. **基准 A/B 开关**：`window.__STK_FORCE_VUE_BODY__ = true` 可强制模板路径（仅测试页设置，不是公共 API）。
7. **保持 DOM 输出等价**：`test/perf/domEquivalence.mjs` 对比 5 类场景的 tbody 结构、属性和虚拟窗口状态，全部一致。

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

- 自定义单元格（`customCell`）、树形/展开/拖拽行仍走 Vue 模板，这类表暂时拿不到本次收益；后续若需要，可在 DOM 单元格内桥接 Vue 组件挂载（需同时兼容 Vue 3 与 2.7），或做混合渲染。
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
