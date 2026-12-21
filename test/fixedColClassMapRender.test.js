/**
 * @vitest-environment happy-dom
 *
 * 横向滚动时，只有虚拟窗口或固定列状态变化才需要重渲染表格。
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { expect, test } from 'vitest';
import { h, nextTick, reactive, toRaw } from 'vue';

const ROW_HEIGHT = 28;

function nextFrame() {
    return new Promise(resolve => setTimeout(resolve, 35));
}

async function scrollXTo(wrapper, left) {
    const container = wrapper.element;
    container.scrollLeft = left;
    container.dispatchEvent(new Event('scroll'));
    await nextFrame();
    await wrapper.vm.$nextTick();
}

/** 包裹组件 render 函数统计重渲染次数 */
function countRenders(wrapper) {
    const instance = wrapper.vm.$;
    const original = instance.render;
    let count = 0;
    instance.render = function (...args) {
        count++;
        return original.apply(this, args);
    };
    return () => count;
}

function genColumns(count) {
    return Array.from({ length: count }, (_, i) => ({
        dataIndex: `col${i}`,
        title: `Col${i}`,
        width: 150,
    }));
}

const data = new Array(200).fill(0).map((_, i) => ({
    id: i,
    ...Object.fromEntries(Array.from({ length: 8 }, (_, j) => [`col${j}`, `r${i}c${j}`])),
}));

test('无固定列：横向滚动帧不触发组件重渲染', async () => {
    const wrapper = mount(StkTable, {
        props: {
            rowKey: 'id',
            virtual: true,
            columns: genColumns(8),
            dataSource: data,
            rowHeight: ROW_HEIGHT,
        },
    });

    // 初始渲染后开始计数
    await wrapper.vm.$nextTick();
    const getRenderCount = countRenders(wrapper);

    await scrollXTo(wrapper, 100);
    await scrollXTo(wrapper, 250);
    await scrollXTo(wrapper, 400);

    // 横向滚动（无纵向变化、无 X 虚拟窗口变化）不应触发任何重渲染
    expect(getRenderCount()).toBe(0);
});

test('带固定列：横向滚动跨越边界时重渲染正常发生（计数器有效性金丝雀）', async () => {
    const cols = genColumns(8);
    cols[0].fixed = 'left';
    cols[7].fixed = 'right';

    const wrapper = mount(StkTable, {
        props: {
            rowKey: 'id',
            virtual: true,
            columns: cols,
            dataSource: data,
            rowHeight: ROW_HEIGHT,
        },
    });

    await wrapper.vm.$nextTick();
    const getRenderCount = countRenders(wrapper);

    // 跨过固定列遮挡边界，阴影状态变化应触发重渲染
    await scrollXTo(wrapper, 300);

    expect(getRenderCount()).toBeGreaterThan(0);
});

test('横向虚拟滚动：同窗滚动不重渲染，换列只渲染新进入的 customCell', async () => {
    const calls = [];
    const cols = genColumns(8).map(col => ({
        ...col,
        customCell: ({ col, cellValue }) => {
            calls.push(col.dataIndex);
            return h('span', { 'data-cell': col.dataIndex }, cellValue);
        },
    }));
    cols[0].fixed = 'left';
    cols[7].fixed = 'right';
    const row = reactive({ ...data[0] });
    const wrapper = mount(StkTable, {
        props: { rowKey: 'id', columns: cols, dataSource: [row], virtualX: true, fixedMode: true, fixedColShadow: true },
    });

    try {
        Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: 580 });
        wrapper.vm.initVirtualScrollX();
        await scrollXTo(wrapper, 10);
        const getRenderCount = countRenders(wrapper);
        calls.length = 0;

        await scrollXTo(wrapper, 11);
        expect(getRenderCount()).toBe(0);
        expect(calls).toEqual([]);

        const retainedCell = wrapper.get('[data-cell="col2"]').element;
        await scrollXTo(wrapper, 160);
        expect(getRenderCount()).toBeGreaterThan(0);
        expect(calls).toEqual(['col4']);
        expect(wrapper.get('[data-cell="col2"]').element).toBe(retainedCell);

        calls.length = 0;
        row.col2 = 'updated';
        await nextTick();
        expect(wrapper.get('[data-cell="col2"]').text()).toBe('updated');
        expect(calls).toEqual(['col2']);
    } finally {
        wrapper.unmount();
    }
});

test('普通定高虚拟行独立更新，并在换窗和数据源刷新后保留原本的渲染行为', async () => {
    const columns = genColumns(3);
    columns[0].fixed = 'left';
    columns[0].align = 'right';
    columns[0].className = 'price';
    const rows = data.map(row => reactive({ ...row, col0: 0, col1: null }));
    const wrapper = mount(StkTable, {
        attachTo: document.body,
        props: {
            rowKey: 'id',
            columns,
            dataSource: rows,
            virtual: true,
            rowHeight: ROW_HEIGHT,
            emptyCellText: ({ row }) => `empty-${row.id}`,
        },
    });

    try {
        wrapper.vm.initVirtualScrollY(ROW_HEIGHT * 8);
        await nextTick();
        const getRenderCount = countRenders(wrapper);
        const getCell = (rowKey, colKey = 'col0') => wrapper.get(`tbody tr[data-row-key="${rowKey}"] td[data-col-key="${colKey}"]`);
        const originalCell = getCell(1).element;
        expect(getCell(1).text()).toBe('0');
        expect(getCell(1).classes()).toEqual(expect.arrayContaining(['price', 'text-r', 'fixed-cell']));
        expect(getCell(1, 'col1').text()).toBe('empty-1');

        rows[1].col0 = 11;
        await nextTick();
        expect(getCell(1).text()).toBe('11');
        expect(getCell(1).get('.table-cell-wrapper').attributes('title')).toBe('11');
        expect(getRenderCount()).toBe(0);

        const container = wrapper.element;
        container.scrollTop = ROW_HEIGHT;
        container.dispatchEvent(new Event('scroll'));
        await nextFrame();
        expect(wrapper.find('tbody tr[data-row-key="0"]').exists()).toBe(false);
        expect(getCell(1).element).toBe(originalCell);
        await getCell(1).get('.table-cell-wrapper').trigger('click');
        expect(wrapper.emitted('cell-click').at(-1).slice(1)).toEqual([rows[1], columns[0], { rowIndex: 1 }]);

        toRaw(rows[1]).col0 = 12;
        await wrapper.setProps({ dataSource: rows.slice() });
        expect(getCell(1).text()).toBe('12');
        expect(getCell(1).element).toBe(originalCell);

        const nextRows = rows.slice();
        nextRows[1] = reactive({ ...nextRows[1], col0: 13 });
        await wrapper.setProps({ dataSource: nextRows });
        expect(getCell(1).text()).toBe('13');
        expect(getCell(1).element).toBe(originalCell);

        await wrapper.setProps({ columns: [{ ...columns[0], className: 'updated-price', align: 'center', width: 180 }, ...columns.slice(1)] });
        await nextTick();
        expect(getCell(1).classes()).toEqual(expect.arrayContaining(['updated-price', 'text-c', 'fixed-cell']));
        expect(getCell(1).classes()).not.toContain('text-r');
        expect(getCell(1).element.style.getPropertyValue('--cw')).toBe('180px');
    } finally {
        wrapper.unmount();
    }
});

test('混合自定义列和自动行高沿用通用行渲染', async () => {
    const rows = data.map(row => reactive({ ...row }));
    const columns = genColumns(3);
    const customCell = ({ cellValue }) => h('b', { 'data-custom': '' }, cellValue);
    const wrapper = mount(StkTable, {
        props: { rowKey: 'id', columns, dataSource: rows, virtual: true, autoRowHeight: true },
    });

    try {
        wrapper.vm.initVirtualScrollY(ROW_HEIGHT * 8);
        await nextTick();
        const getRenderCount = countRenders(wrapper);
        rows[0].col0 = 'auto';
        await nextTick();
        expect(wrapper.get('tbody td[data-col-key="col0"]').text()).toBe('auto');
        expect(getRenderCount()).toBeGreaterThan(0);

        await wrapper.setProps({ autoRowHeight: false, columns: [columns[0], { ...columns[1], customCell }, columns[2]] });
        await nextTick();
        const rendersBefore = getRenderCount();
        rows[0].col0 = 'mixed';
        rows[0].col1 = 'custom';
        await nextTick();
        expect(wrapper.get('tbody td[data-col-key="col0"]').text()).toBe('mixed');
        expect(wrapper.get('tbody [data-custom]').text()).toBe('custom');
        expect(getRenderCount()).toBeGreaterThan(rendersBefore);
    } finally {
        wrapper.unmount();
    }
});

test('带固定列：横向滚动未跨过固定列边界时不触发组件重渲染', async () => {
    const cols = genColumns(8);
    cols[0].fixed = 'left';
    cols[7].fixed = 'right';

    const wrapper = mount(StkTable, {
        props: {
            rowKey: 'id',
            virtual: true,
            columns: cols,
            dataSource: data,
            rowHeight: ROW_HEIGHT,
        },
    });

    await wrapper.vm.$nextTick();

    // 第一次滚到 100px：左固定列从未激活变为激活，阴影/固定集合变化，允许重渲染
    await scrollXTo(wrapper, 100);

    const getRenderCount = countRenders(wrapper);
    // 继续滚动但未跨过新的固定列边界：三个固定列相关 ref 内容不变，不应重渲染
    await scrollXTo(wrapper, 200);
    await scrollXTo(wrapper, 300);

    expect(getRenderCount()).toBe(0);
});
