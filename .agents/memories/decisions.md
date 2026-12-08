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
- `getTRProps`/`getTHProps`/`getTFProps`/`getTDProps`：全部改为直接字符串拼接，消除 `filter(Boolean).join(' ')` 的临时数组
  - 拼接模式：`cls += (cls && ' ') + 'foo'`（`'' && ' '` → `''`，`'a' && ' '` → `' '`）
- `getTDProps` 新增快速路径：无 `align`/`mergeCells`/`type`/`cellActive` 的普通列直接返回，跳过 `cellKeyGen` 计算
- `useFixedCol`：无固定列时返回模块级 `FIXED_COL_EMPTY_CLASS_MAP`，提前 return 不读取 `fixedShadowCols`，横向滚动不再触发 computed 重算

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
