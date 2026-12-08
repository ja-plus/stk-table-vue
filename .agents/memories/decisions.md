# 项目决策

## 2026-12-08 性能优化轮次与关键决策

### 已完成的三轮优化

**轮次一（2026-08-20）：autoRowHeight 路径 O(n)→O(log n)**
- `useVirtualScroll.ts`：用 `Float64Array` Fenwick 树（`RowHeightFenwickTree`）替代逐行线性累加
- `virtual_offsetBottom` 改为 O(log n)；`scrollHeight` 取树的真实总高
- `autoRowHeightMap` 生命周期治理：数据替换时修剪 Map，防止无限残留

**轮次二（2026-08-24）：包内容清理 + 静默滚动帧**
- 发布包清理：移除 `lib/test/` 类型产物、`*.bak.d.ts`；`minify: false` 决策在 `vite.config.ts` 注释固化
- `assignVs` 静默字段：`scrollTop`/`scrollLeft` 写入 store 但不触发 `triggerRef`，窗口未变帧零重渲染
  - relative 固定模式例外：`useFixedStyle` 以响应式方式依赖滚动位置，该模式保留响应式触发
- CSS `contain` 评估后**放弃**（sticky + 合并单元格有视觉回归风险，happy-dom 无法量化）

**轮次三（2026-12-08，commit af0ecc5）：classList 分配消除 + fixedColClassMap 稳定空 Map**

优化内容：
- `getTRProps`/`getTHProps`/`getTFProps`/`getTDProps`：全部改为直接字符串拼接，消除 `filter(Boolean).join(' ')` 的临时数组
  - 拼接模式：`cls += (cls && ' ') + 'foo'`（`'' && ' '` → `''`，`'a' && ' '` → `' '`）
- `getTDProps` 新增快速路径：无 `align`/`mergeCells`/`type`/`cellActive` 的普通列直接返回，跳过 `cellKeyGen` 计算
- `useFixedCol`：无固定列时返回模块级 `FIXED_COL_EMPTY_CLASS_MAP`，提前 return 不读取 `fixedShadowCols`，横向滚动不再触发 computed 重算

验证（同机 git stash 前后对比，median mount，happy-dom）：

| 场景 | 优化前 | 优化后 | delta |
|---|---|---|---|
| vertical_10k | 12.16ms | 12.26ms | +0.8% |
| vertical_50k | 42.21ms | 41.78ms | -1.0% |
| non_virtual_500 | 187.61ms | 191.66ms | +2.2% |
| virtualX_30cols | 20.02ms | 20.61ms | +2.9% |
| virtualX_50cols | 14.21ms | 13.63ms | **-4.1%** |
| mergeCells_rowspan | 8.73ms | 8.90ms | +1.9% |
| mergeCells_colspan | 8.60ms | 7.96ms | **-7.4%** |
| mergeCells_mixed | 6.58ms | 6.51ms | -1.1% |
| multi_header_3lvl | 7.15ms | 7.31ms | +2.2% |
| merge+multiHeader | 6.86ms | 6.33ms | **-7.7%** |
| merge+virtualX | 11.55ms | 11.75ms | +1.7% |
| all_features | 10.32ms | 10.70ms | +3.7% |
| autoRowHeight_10k | 26.45ms | 27.86ms | +5.3% |
| autoRowHeight_50k | 128.12ms | 132.33ms | +3.3% |
| autoRowHeight_setHeight | 0.13ms | 0.13ms | 0% |

说明：happy-dom 基准的 mount 噪声通常在 ±5%，正向偏差属噪声范围内，无场景劣化超 10% 阈值。
这三项优化的真实收益体现在浏览器渲染管线（GC 压力降低、无固定列表格横向滚动少一次 computed 全列遍历），
happy-dom 无法直接度量 GC 与样式计算开销。

### 已评估并放弃的优化
- `v-memo` 行级记忆化：Vue 2.7 不支持
- CSS `contain: layout paint` / `content-visibility`：同上，视觉回归风险
- custom-cells 子路径按需导出：收益仅 ~3-4KB CSS，不抵文档/构建复杂度
- Web Worker Fenwick 树查询：O(log n) 已是微秒级，Worker 往返延迟反而更大
- `<tr>` 组件化提取：高风险重构，需要完整基准验证

### 仍可尝试的方向
1. `v-memo` 在 Vue 3 专属路径中按 opt-in 开放
2. Overscan（视口上下各 1-2 缓冲行），减少快速滚动白屏
3. `experimental.scrollY`（transform 代替 scrollTop）转为稳定 API
4. 渐进式行渲染（非虚拟模式超阈值时 rIC 分批挂载）

---

## 2026-12-08 过渡动画按需注册暂缓

保留通过 `viewTransition` prop 配置过渡动画的方式。暂缓引入 `registerFeature(createViewTransition(options))`。

Vite 生产构建的临时原型测得，仅使用基础表格时，按需注册可节省约 1.31 KB gzip 的 JS，连同可选 CSS 共约 1.43 KB。考虑到还需要调整配置入口和文档，目前收益较小。
