/**
 * @vitest-environment happy-dom
 */
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { describe, expect, test, vi } from 'vitest';
import { StkDragHandle, StkTable } from '@/StkTable';

const nameCol = { dataIndex: 'name', title: 'Name', width: '100px' };
const dragCol = { type: 'dragRow', dataIndex: '', key: 'drag', title: '', width: '40px' };

function makeData(n = 10) {
    return Array.from({ length: n }, (_, i) => ({ id: `r${i}`, name: `row-${i}` }));
}

function mountTable(props = {}) {
    return mount(StkTable, {
        props: {
            rowKey: 'id',
            columns: [nameCol],
            dataSource: makeData(),
            ...props,
        },
    });
}

function makeDataTransfer() {
    const dt = new DataTransfer();
    dt.setDragImage = vi.fn();
    return dt;
}

describe('列拖动', () => {
    test('headerDrag 开启时 th 的 draggable 属性为 true，禁用列为 false', async () => {
        const wrapper = mountTable({
            headerDrag: { disabled: col => col.dataIndex === 'name' },
            columns: [nameCol, { dataIndex: 'age', title: 'Age', width: '100px' }],
            dataSource: [{ id: 'r0', name: 'a', age: 1 }],
        });
        const ths = wrapper.findAll('thead th');
        expect(ths[0].attributes('draggable')).toBe('false');
        expect(ths[1].attributes('draggable')).toBe('true');
        wrapper.unmount();
    });

    test('dragover 高亮目标列，dragleave 离开表头后清除，drop 触发一次 col-order-change', async () => {
        const wrapper = mountTable({
            headerDrag: true,
            columns: [nameCol, { dataIndex: 'age', title: 'Age', width: '100px' }],
            dataSource: [{ id: 'r0', name: 'a', age: 1 }],
        });
        const ths = wrapper.findAll('thead th');
        const dt = makeDataTransfer();

        await ths[0].trigger('dragstart', { dataTransfer: dt });
        await ths[1].trigger('dragover', { dataTransfer: dt });
        expect(ths[1].classes()).toContain('col-dragging-over');

        const thead = wrapper.get('thead');
        await thead.trigger('dragleave', { relatedTarget: document.body });
        expect(ths[1].classes()).not.toContain('col-dragging-over');

        await ths[1].trigger('drop', { dataTransfer: dt });
        expect(wrapper.emitted('col-order-change')).toHaveLength(1);
        wrapper.unmount();
    });
});

describe('行拖动', () => {
    test('虚拟滚动复用源行后清除拖拽样式，放下时仍移动原始行', async () => {
        const wrapper = mountTable({ columns: [dragCol, nameCol], virtual: true, rowHeight: 28, dataSource: makeData(200) });
        Object.defineProperty(wrapper.element, 'clientHeight', { configurable: true, value: 280 });
        wrapper.vm.initVirtualScrollY();
        await nextTick();
        const dt = makeDataTransfer();
        const source = wrapper.get('tr[data-row-key="r0"]');
        await source.get('.drag-row-handle').trigger('dragstart', { dataTransfer: dt });
        await wrapper.get('tr[data-row-key="r1"]').trigger('dragenter', { dataTransfer: dt });
        expect(source.classes()).toContain('tr-dragging');
        wrapper.element.scrollTop = 2800;
        await wrapper.trigger('scroll');
        await vi.waitFor(() => expect(source.attributes('data-row-key')).toBe('r100'));
        expect(wrapper.find('.tr-dragging, .tr-dragging-over').exists()).toBe(false);
        await source.trigger('drop', { dataTransfer: dt });
        expect(wrapper.emitted('row-order-change')).toEqual([[0, 100]]);
        wrapper.unmount();
    });

    test('拖行进入表头会清掉数据行高亮，drop 到表头插入到第 0 行', async () => {
        const wrapper = mountTable({
            columns: [dragCol, nameCol],
            dataSource: makeData(10),
        });
        const dt = makeDataTransfer();
        const handle = wrapper.get('tr[data-row-i="5"] .drag-row-handle');
        await handle.trigger('dragstart', { dataTransfer: dt });

        const row6 = wrapper.get('tr[data-row-i="6"]');
        await row6.trigger('dragenter', { dataTransfer: dt });
        expect(row6.classes()).toContain('tr-dragging-over');

        const headTh = wrapper.get('thead th');
        await headTh.trigger('dragenter', { dataTransfer: dt });
        expect(row6.classes()).not.toContain('tr-dragging-over');

        await headTh.trigger('drop', { dataTransfer: dt });
        await nextTick();
        expect(wrapper.emitted('row-order-change')).toEqual([[5, 0]]);
        expect(wrapper.vm.getTableData()[0].id).toBe('r5');
        wrapper.unmount();
    });

    test('customCell 的拖拽把手使用排序后的当前行号', async () => {
        const DragCell = () => h('div', [h(StkDragHandle)]);
        const rows = makeData(4);
        const wrapper = mountTable({ columns: [{ ...dragCol, customCell: DragCell }, nameCol], dataSource: rows });
        const handle = wrapper.get('tr[data-row-key="r0"] .drag-row-handle');

        await wrapper.setProps({ dataSource: [...rows].reverse() });
        expect(wrapper.get('tr[data-row-i="3"] .drag-row-handle').element).toBe(handle.element);

        const dt = makeDataTransfer();
        await handle.trigger('dragstart', { dataTransfer: dt });
        await wrapper.get('thead th').trigger('drop', { dataTransfer: dt });
        expect(wrapper.emitted('row-order-change')).toEqual([[3, 0]]);
        expect(wrapper.vm.getTableData()[0].id).toBe('r0');
        wrapper.unmount();
    });

    test('仅接管本表 data-stk-drag 把手，支持从内部图标启动拖拽', async () => {
        const customCell = () =>
            h('div', [
                h('span', { class: 'other', draggable: true }),
                h('span', { 'data-stk-drag': '', draggable: true }, [h('i')]),
                h('table', [h('tbody', [h('tr', { 'data-row-i': 2 }, [h('td', [h(StkDragHandle)])])])]),
            ]);
        const wrapper = mountTable({ columns: [{ ...nameCol, customCell }] });
        const row = wrapper.get('tr[data-row-i="0"]');
        const dt = makeDataTransfer();
        await row.get('.other').trigger('dragstart', { dataTransfer: dt });
        await row.get('.drag-row-handle').trigger('dragstart', { dataTransfer: dt });
        expect(dt.getData('text/plain')).toBe('');
        await row.get('i').trigger('dragstart', { dataTransfer: dt });
        expect(dt.getData('text/plain')).toBe('0');
        await wrapper.get('tr[data-row-i="1"]').trigger('drop', { dataTransfer: dt });
        expect(wrapper.emitted('row-order-change')).toEqual([[0, 1]]);
        wrapper.unmount();
    });
});

describe('表头拖拽与自定义表头冲突', () => {
    test('自定义表头内嵌 draggable 元素拖动时，不会冒泡启动整列拖动', async () => {
        const Nested = defineComponent({
            render() {
                return h('span', { class: 'nested-drag', draggable: 'true' }, 'x');
            },
        });
        const wrapper = mountTable({
            headerDrag: true,
            columns: [{ dataIndex: 'name', title: 'Name', width: '100px', customHeaderCell: Nested }],
            dataSource: [{ id: 'r0', name: 'a' }],
        });
        const dt = makeDataTransfer();
        await wrapper.get('.nested-drag').trigger('dragstart', { dataTransfer: dt });
        expect(wrapper.emitted('th-drag-start')).toBeUndefined();
        expect(wrapper.find('th.col-dragging').exists()).toBe(false);
        wrapper.unmount();
    });

    test('表头禁用拖拽时 dragstart 不启动列拖动', async () => {
        const wrapper = mountTable({
            headerDrag: { disabled: () => true },
            columns: [nameCol],
            dataSource: [{ id: 'r0', name: 'a' }],
        });
        const dt = makeDataTransfer();
        await wrapper.get('thead th').trigger('dragstart', { dataTransfer: dt });
        expect(wrapper.emitted('th-drag-start')).toBeUndefined();
        wrapper.unmount();
    });
});
