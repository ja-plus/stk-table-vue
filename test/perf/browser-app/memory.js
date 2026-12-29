import { createApp, getCurrentInstance, h, nextTick, onUnmounted, shallowRef } from 'vue';
import { registerFeature, StkTable, useFlash } from '../../../src/StkTable/index';

registerFeature(useFlash);
const stats = { mounted: 0, unmounted: 0, updates: 0, frames: 0, sorts: 0, filters: 0, flash: null };
const Cell = {
    props: ['cellValue'],
    setup(props) {
        // Flash 使用独立的 Vue 根实例挂载 customCell。
        stats.flash ??= !getCurrentInstance().parent;
        stats.mounted++;
        onUnmounted(() => stats.unmounted++);
        return () => h('span', { class: 'table-cell-wrapper' }, props.cellValue);
    },
};

// 只保留弱引用，避免测量代码阻止回收。
const samples = [];
window.measure = () => ({
    ...stats,
    live: stats.mounted - stats.unmounted,
    detached: samples.filter(ref => ref.deref()?.isConnected === false).length,
});
window.start = async flash => {
    const columns = Array.from({ length: 30 }, (_, i) => ({
        dataIndex: `c${i}`,
        title: `C${i}`,
        width: 120,
        fixed: i === 0 ? 'left' : i === 29 ? 'right' : undefined,
        customCell: i % 5 === 0 ? Cell : undefined,
        sorter: i === 1,
    }));
    let data = Array.from({ length: 50000 }, (_, id) => {
        const row = { id };
        for (let i = 0; i < columns.length; i++) row[`c${i}`] = id * 30 + i;
        return row;
    });
    const rows = shallowRef(data);
    const table = shallowRef();
    const app = createApp({
        render: () =>
            h(StkTable, {
                ref: table,
                flash,
                columns,
                dataSource: rows.value,
                rowKey: 'id',
                virtual: true,
                virtualX: true,
                stripe: true,
                rowHeight: 28,
                style: 'height:600px',
            }),
    });
    app.mount('#app');
    await nextTick();
    const el = document.querySelector('.stk-table');
    let frame;
    const start = performance.now();
    function scroll(now) {
        const seconds = (now - start) / 1000;
        el.scrollTop = (seconds * 2800) % (el.scrollHeight - el.clientHeight);
        el.scrollLeft = (Math.abs((seconds % 12) - 6) / 6) * (el.scrollWidth - el.clientWidth);
        stats.frames++;
        frame = requestAnimationFrame(scroll);
    }
    frame = requestAnimationFrame(scroll);
    // 每 200ms 一批，替换行对象和外层数组，交替升降序。
    const timer = setInterval(() => {
        const next = data.slice();
        const first = Number(el.querySelector('tbody tr[data-row-key]')?.dataset.rowKey ?? 0);
        for (let i = 0; i < 20; i++) {
            const id = (first + (stats.sorts % 2 ? -i : i) + next.length) % next.length;
            next[id] = { ...next[id], c0: ++stats.updates };
        }
        data = next;
        // 每 15 秒切换一次业务侧筛选，保留原始行 ID。
        if (stats.updates % 1500 === 0) stats.filters++;
        rows.value = stats.filters % 2 ? data.filter(row => row.id % 5 !== 0) : data;
        if (stats.updates % 100 === 0) {
            samples[(stats.updates / 100) % 120] = new WeakRef(el.querySelector('tbody td[data-col-key]'));
            table.value.setHighlightDimRow([first]);
        }
        if (stats.updates % 3000 === 0) table.value.setSorter('c1', stats.sorts++ % 2 ? 'asc' : 'desc');
    }, 200);
    window.stopTest = () => {
        clearInterval(timer);
        cancelAnimationFrame(frame);
        app.unmount();
        delete window.stopTest;
    };
};
