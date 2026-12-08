# Web Component 验证脚本

WC 形态的行为**只能在真实 Chrome + 真实 Shadow DOM 下成立**，happy-dom 会在几处给出与浏览器不同的结果（见下）。本目录因此分三层：

| 文件 | 跑法 | 作用 |
|---|---|---|
| `webComponent.test.ts` | `pnpm vitest run test/wc/` | 单元层（happy-dom）：注册幂等、attribute→prop 同步、事件 detail 形状、`defineExpose` 代理 |
| `poc.html` + `poc.mjs` | `node test/wc/poc.mjs` | M0 POC 取证（15 项）：渲染 / 虚拟滚动 / 样式内联与隔离 / 焦点重定向 / 键盘 / 拖选 / 高亮 / 事件名 |
| `browser.html` + `wc-browser.mjs` | `node test/wc/wc-browser.mjs` | 常态回归（16 项）：`::part`、静态与作用域插槽、`--stk-*` 穿透、主题、`stk-scroll` 改名、1 万行端到端、样式隔离 |
| `react-harness.html` + `react-harness.tsx` + `react-smoke.mjs` | `node test/wc/react-smoke.mjs` | React 18 无桥接库验收（7 项） |
| `vue-prod-entry.ts` + `vue-harness.html` + `perf-compare.mjs` | `node test/wc/perf-compare.mjs` | WC vs 同源码 production 光 DOM 的 CPU 基准 |
| `probe-event-target.mjs` / `probe-host-height.mjs` | `node test/wc/probe-*.mjs` | 单点归因探针（结论已固化进 design.md，仅在需要复证时跑） |

前置：先 `pnpm build:wc`（`perf-compare` 会自行构建光 DOM 对照产物）。退出码非 0 表示有用例失败，CI 见 `../../.github/workflows/wc-smoke.yml`。

## 两个必须知道的测量陷阱

1. **墙钟帧耗时量不到渲染成本。** 用 rAF 结算的循环，每帧恒等于 vsync 间隔（60Hz 下 2 个 rAF ≈ 33.3ms），"净差 0.1ms"只说明你量的是显示器。性能一律用 CDP `Performance.getMetrics` 的累计 CPU 时间（`ScriptDuration` / `LayoutDuration` / `RecalcStyleDuration`）。
2. **happy-dom 的 `Object.prototype.toString.call(new MouseEvent())` 返回 `[object Object]`**，会让 Vue 的 `isPlainObject(args[0])` 误判、把 `event.detail` 铺平成对象；真实浏览器返回 `[object MouseEvent]` → `detail` 是参数数组。所以数组语义在单测里用首参为 `null` 的 `current-change` 断言，真实形态只在浏览器层验。

## 写用例时的口径

- 插槽是否"真的渲染出来了"看**几何盒**（`getBoundingClientRect()` 非零）：`slot.textContent` 恒包含 fallback 文本，`assignedNodes()` 只说明分配关系，`innerText` 依赖布局（元素 0 尺寸时返回空串）——三者都曾让我误判。
- 状态类断言（行选中 / 高亮）要放在**未排序、非虚拟**的表上：虚拟模式下窗口外的行根本没有 DOM。
- `<stk-table>` 必须显式给宽高，且 `rowKey` 与标量要先于 `dataSource`（见 `docs-src/main/other/web-component.md` 的尺寸契约与赋值顺序）。
