/**
 * @vitest-environment happy-dom
 *
 * 横向滚动时，只有虚拟窗口或固定列状态变化才需要重渲染表格。
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { expect, test } from 'vitest';
import { h, nextTick, reactive } from 'vue';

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
