/**
 * @vitest-environment happy-dom
 *
 * 命令式 DOM tbody 渲染器回归用例：
 * - 纵向滚动复用保留行 tr/td，不重建 DOM；
 * - 响应式原地修改行数据能触发单元格文本更新（行级缓存不丢依赖跟踪）；
 * - 切到自定义单元格列时自动回退模板渲染，切回后恢复 DOM 渲染。
 */
import { mount } from '@vue/test-utils';
import { h, nextTick, reactive } from 'vue';
import { StkTable } from '@/StkTable';
import { describe, expect, test } from 'vitest';

const ROW_HEIGHT = 28;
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

const columns = [
    { title: 'id', dataIndex: 'id', width: 100 },
    { title: 'name', dataIndex: 'name', width: 120 },
];
const makeData = n => new Array(n).fill(0).map((_, i) => ({ id: i, name: `name-${i}` }));

describe('DOM tbody renderer', () => {
    test('滚动跨行：保留行的 tr/td 元素复用', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', virtual: true, columns, dataSource: makeData(200), rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await scrollYTo(wrapper, 5 * ROW_HEIGHT);

        const beforeRows = new Map();
        const beforeFirstTd = new Map();
        wrapper.findAll('tbody.stk-tbody-main > tr[data-row-key]').forEach(tr => {
            const key = tr.attributes('data-row-key');
            beforeRows.set(key, tr.element);
            beforeFirstTd.set(key, tr.element.querySelector('td'));
        });

        await scrollYTo(wrapper, 6 * ROW_HEIGHT);

        let reusedRows = 0;
        wrapper.findAll('tbody.stk-tbody-main > tr[data-row-key]').forEach(tr => {
            const key = tr.attributes('data-row-key');
            if (beforeRows.get(key) === tr.element) {
                reusedRows++;
                expect(beforeFirstTd.get(key) === tr.element.querySelector('td')).toBe(true);
            }
        });
        expect(reusedRows).toBeGreaterThan(0);
        expect(wrapper.find('tbody.stk-tbody-main > tr[data-row-key="5"]').exists()).toBe(false);
        expect(wrapper.find('tbody.stk-tbody-main > tr[data-row-key="6"]').exists()).toBe(true);
    });

    test('原地修改响应式行数据：单元格文本更新（缓存不丢依赖）', async () => {
        const data = reactive(makeData(100));
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', virtual: true, columns, dataSource: data, rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await nextTick();

        const getCell = key => wrapper.find(`tbody tr[data-row-key="${key}"] td[data-col-key="name"] .table-cell-wrapper`);
        expect(getCell(2).text()).toBe('name-2');

        data[2].name = 'changed-2';
        await nextTick();
        expect(getCell(2).text()).toBe('changed-2');

        data[2].name = 'changed-again';
        await nextTick();
        expect(getCell(2).text()).toBe('changed-again');
    });

    test('存在 customCell 列时回退模板渲染，切回纯文本列恢复 DOM 渲染', async () => {
        const CustomCell = {
            render() {
                return h('span', { class: 'custom-cell-marker' }, 'custom');
            },
        };
        const data = makeData(20);
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                virtual: true,
                columns: [...columns, { title: 'op', dataIndex: 'op', width: 80, customCell: CustomCell }],
                dataSource: data,
                rowHeight: ROW_HEIGHT,
            },
        });
        await nextTick();
        expect(wrapper.findAll('.custom-cell-marker').length).toBeGreaterThan(0);

        await wrapper.setProps({ columns });
        await nextTick();
        expect(wrapper.find('.custom-cell-marker').exists()).toBe(false);
        expect(wrapper.find('tbody tr[data-row-key="0"] td[data-col-key="name"] .table-cell-wrapper').text()).toBe('name-0');

        await wrapper.setProps({ columns: [...columns, { title: 'op', dataIndex: 'op', width: 80, customCell: CustomCell }] });
        await nextTick();
        expect(wrapper.findAll('.custom-cell-marker').length).toBeGreaterThan(0);
    });
});
