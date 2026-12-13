# Tasks: view-transition-animations

## 1. 类型与核心 hook

- [x] 1.1 `src/StkTable/types/index.ts` 新增 `ViewTransitionConfig` 类型（中文 JSDoc），`src/StkTable/index.ts` 导出该类型，验证：`pnpm build` 通过、`lib/**/*.d.ts` 类型可见
- [x] 1.2 实现 `src/StkTable/useViewTransition.ts`：配置归一化、`runVT(key, mutate)`（开关判定 → 环境检测/reduced-motion 降级 → 同步命名根容器 + html 激活类 + 时长变量 → `startViewTransition(async () => { await mutate(); await nextTick() })` → finished/abort 幂等清理 + 所有权判定防连触发误清 → 卸载 skip/cancel）、`sanitizeIdent()`、受控主题 `appliedTheme`（flush:'sync' watcher 内经 runVT 变更），验证：1.4 单测通过
- [x] 1.3 `StkTable.vue` 接入 prop：类型声明 + 默认 `undefined`；模板 light/dark class 与 `provide('stkTheme')` 改绑 `appliedTheme`；实例化 hook，验证：dev 下主题切换行为不回退（关闭动画时与现状一致）
- [x] 1.4 单元测试 `test/viewTransition.test.js`：(a) `withViewTransition` 无 startViewTransition 直接执行、(b) reduced-motion 命中直接执行、(c) 开关关闭直接执行不调用 VT、(d) sanitizeIdent 非法字符、(e) happy-dom 挂载：未配置/关闭时 `setRowExpand` 不调用 startViewTransition，开启时调用且过渡后无 `view-transition-name` 残留，验证：`pnpm test` 通过

## 2. 交互接入（统一模式：整个变更体包进 runVT 回调）

- [x] 2.1 接入 `useThDrag`：`handleColOrderChange` 的列数组合并 + `emits('update:columns')` 包进 `runVT('colOrderChange')`（mode='none' 分支保持原样），验证：demo 中拖拽换列出现交叉淡化，关闭时与现状一致
- [x] 2.2 接入 `useTrDrag`：`onTrDrop` 的数据源替换 + `row-order-change` 发出包进 `runVT('rowOrderChange')`，验证：demo 中拖拽换行出现交叉淡化
- [x] 2.3 接入 `useRowExpand.setRowExpand`（tempData 构建、splice、`__EXP__` 写入整体入回调）与 `useTree.privateSetTreeExpand`（循环体整体入回调，支持批量多行一次过渡），验证：demo 中展开/收起出现淡入淡出
- [x] 2.4 主题切换：`theme` 开关开启时切换经 `appliedTheme` 过渡生效（见 1.2），验证：demo 中切换暗/亮主题出现整表交叉淡化；不支持环境直接切换

## 3. 样式

- [x] 3.1 `style.less` 增加规则：`html.stk-vt-active .stk-table` 设 `view-transition-name: var(--stk-vt-name)`；`::view-transition-group/old/new` 动画时长 `var(--stk-vt-duration, 250ms)` ease；`::view-transition-old/new(stk-vt-<实例>)` 自定义为 opacity 交叉淡化（屏蔽 root 默认 mix-scale 位移）；`:root::view-transition-*` 保持 none 避免 root 双层淡化，验证：浏览器 devtools Animation 面板确认只有分组交叉淡化、无 root 闪白

## 4. 文档同步（与代码同一改动）

- [x] 4.1 `docs-src/main/api/table-props.md` 新增 `viewTransition` 条目（中文），验证：`pnpm docs:dev` 页面可见
- [x] 4.2 新增 `docs-demo/view-transition.vue` 示例（四开关 + duration 可调）并在高级教程页引用（中）
- [x] 4.3 en/ja/ko 镜像文档同步（`docs-src/en|ja|ko/...` 对应页面）
- [x] 4.4 `AI-API-REFERENCE.md` 补充 prop 说明；`CHANGELOG.md` 新增 Unreleased 条目

## 5. 验证与收尾

- [x] 5.1 运行 `pnpm test` 与 `pnpm docs:build` 全部通过
- [x] 5.2 集成回归：4 个场景 × {开启/关闭/不支持环境} 手工过一遍 docs demo；确认关闭路径 DOM 无任何 `view-transition-name` 残留（devtools 检查）
- [x] 5.3 快速连拖压力测试：确认所有权清理正确（后触发过渡正常播放、无 html 激活类残留）、无重名报错泄漏到控制台

## 6. v2 修订：FLIP 真实位移（验收反馈"交叉淡化体现不出位移"）

- [x] 6.1 新增 `src/StkTable/useFlip.ts`：测位/守卫/WAAPI transform 反转动画/连发 cancel；单测重写为 FLIP + VT 双轨（182 通过）
- [x] 6.2 四个交互 hook 从 `runVT` 切到 `runFlip`；主题保留 VT；`ViewTransitionConfig` 增 `easing`（两路径统一消费，VT 经 `--stk-vt-easing`）
- [x] 6.3 浏览器回归：行交换 48+ 元素 translate3d 滑移、列交换 204 单元格横向位移（中间列 100px、被拖列 -340px 与几何精确一致）、展开 49 行推移 + 新行淡入、动画后零 transform 残留、开关关闭零动画调用
- [x] 6.4 design/spec/proposal 与四语言文档同步 FLIP 形态与 easing/兼容性表格
