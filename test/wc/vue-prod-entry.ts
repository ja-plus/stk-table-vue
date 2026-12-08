/**
 * 生产构建的**光 DOM** 基准入口（仅供 test/wc/perf-compare.mjs 使用）。
 *
 * WHY 不复用 lib/ 的 Vue 产物，也不走 vite dev：
 * - lib/ 的产物把 `vue` 外部化，经 dev server 加载时 Vue 会变成 **development 版**（带全套断言），
 *   与内联了 production Vue 的 WC 产物不可比（实测会把 WC 假性测得更快 ~20%）；
 * - 本入口与 WC 产物共用同一份 `StkTable.vue` + 同一个 production Vue 运行时，
 *   唯一差异就是「有无 Shadow DOM / CE 包装」——这正是 task 1.4 要回答的问题。
 */
import { createApp, h } from 'vue';
import StkTable from '../../src/StkTable/StkTable.vue';
// 以 ?inline 自注入样式：与 WC 产物「样式随 JS 自包含」的形态对齐，避免基准页因 CSS 未加载
// 而容器不可滚动（实测症状：scrollHeight 28 万而 scrollTop 恒为 0，整轮基准测的是空转）。
import componentCss from '../../src/StkTable/style.less?inline';

const styleTag = document.createElement('style');
styleTag.textContent = componentCss;
document.head.appendChild(styleTag);

const ROWS = 10000;
const COLS = [
    { title: 'Name', dataIndex: 'name', width: 200 },
    { title: 'Age', dataIndex: 'age', width: 120 },
    { title: 'Addr', dataIndex: 'addr', width: 260 },
];
const DATA = Array.from({ length: ROWS }, (_, i) => ({ id: i, name: `name-${i}`, age: i % 99, addr: `addr-${i}` }));

window.__t0 = performance.now();
createApp({ setup: () => () => h(StkTable, { class: 'tbl', columns: COLS, dataSource: DATA, rowKey: 'id', virtual: true, rowHeight: 28, bordered: true }) }).mount('#app');

(function poll() {
    const c = document.querySelector('.stk-table');
    if (c && c.querySelectorAll('tbody tr').length > 0) {
        window.__firstRowsAt = performance.now() - window.__t0;
        window.__harness = { mode: 'vue-prod', getContainer: () => document.querySelector('.stk-table') };
        window.__ready = true;
        return;
    }
    requestAnimationFrame(poll);
})();
