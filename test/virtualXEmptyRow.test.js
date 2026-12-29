/**
 * @vitest-environment happy-dom
 *
 * virtualX + stripe 虚拟滚动：视口上方保留行没有任何可渲染单元格时，
 * 不能再渲染 vt-x-left / vt-x-right 占位 td，否则 table auto layout 会把
 * 右占位宽度放进普通列槽位，列宽暴涨把表格内容挤出视口（表现为滚动后表格空白）。
 */
import { mount } from '@vue/test-utils';
import { StkTable, registerFeature, useFlash } from '@/StkTable';
import { describe, expect, test } from 'vitest';

registerFeature(useFlash);

const ROW_HEIGHT = 28;
const columns = Array.from({ length: 6 }, (_, i) => ({ title: `Col ${i}`, dataIndex: `c${i}`, width: 100 }));
const data = Array.from({ length: 200 }, (_, i) => ({
    id: i,
    c0: `r${i}c0`,
    c1: `r${i}c1`,
    c2: `r${i}c2`,
    c3: `r${i}c3`,
    c4: `r${i}c4`,
    c5: `r${i}c5`,
}));

function nextFrame() {
    return new Promise(resolve => setTimeout(resolve, 35));
}

async function scrollYTo(wrapper, top) {
    const container = wrapper.element;
    container.scrollTop = top;
    container.dispatchEvent(new Event('scroll'));
    await nextFrame();
    await wrapper.vm.$nextTick();
}

function mockContainerHeight(wrapper, height) {
    Object.defineProperty(wrapper.element, 'clientHeight', { configurable: true, value: height });
    wrapper.vm.initVirtualScrollY();
}

describe.each([false, true])('virtualX 空视口上方保留行（flash=%s）', flash => {
    test('stripe 修正产生的视口上方空行不渲染占位 td，且不破坏后续行渲染', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', virtual: true, virtualX: true, stripe: true, flash, columns, dataSource: data, rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);

        // scrollTop=154：startIndex 原始为 5（奇数），stripe 修正为 4，行 4 成为视口上方保留行
        await scrollYTo(wrapper, 154);

        const aboveRow = wrapper.find('tbody.stk-tbody-main > tr[data-row-key="4"]');
        expect(aboveRow.exists()).toBe(true);
        expect(aboveRow.findAll('td').length, '全空保留行不应渲染 vt-x-left/vt-x-right 占位 td').toBe(0);

        // 视口内正常行仍需要左右占位 td 与实际单元格
        const viewportRow = wrapper.find('tbody.stk-tbody-main > tr[data-row-key="5"]');
        expect(viewportRow.exists()).toBe(true);
        expect(viewportRow.find('td.vt-x-left').exists()).toBe(true);
        expect(viewportRow.find('td.vt-x-right').exists()).toBe(true);
        expect(viewportRow.findAll('td[data-col-key]').length).toBeGreaterThan(0);

        wrapper.unmount();
    });
});
