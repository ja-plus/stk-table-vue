// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { h, markRaw, nextTick } from 'vue';
import { describe, expect, test } from 'vitest';
import { StkTable, registerFeature, reuseCustomCell, useFlash } from '@/StkTable';

registerFeature(useFlash);

describe.each([false, true])('reuseCustomCell flash=%s', flash => {
    test('同一组件按列选择复用；换行更新内容，切换策略、删列和销毁时释放实例', async () => {
        let mounted = 0;
        let unmounted = 0;
        const Cell = markRaw({
            props: ['row', 'rowIndex', 'cellValue'],
            setup(props) {
                const id = ++mounted;
                return () => h('span', { 'data-instance': id }, `${props.row.id}/${props.rowIndex}/${props.cellValue}`);
            },
            unmounted() {
                unmounted++;
            },
        });
        const columns = [
            { dataIndex: 'name', width: 120, customCell: reuseCustomCell(Cell) },
            { dataIndex: 'id', width: 120, customCell: Cell },
            { dataIndex: 'fn', width: 120, customCell: reuseCustomCell(({ row }) => h('span', row.name)) },
        ];
        const dataSource = Array.from({ length: 200 }, (_, id) => ({ id, name: `n${id}` }));
        const wrapper = mount(StkTable, { props: { flash, columns, dataSource, virtual: true, rowKey: 'id', rowHeight: 28 } });
        Object.defineProperty(wrapper.element, 'clientHeight', { configurable: true, value: 280 });
        wrapper.vm.initVirtualScrollY();
        await nextTick();
        const nodes = key => wrapper.findAll(`tbody td[data-col-key="${key}"] span`).map(el => el.element);
        const before = nodes('name');
        const normal = nodes('id');
        expect(before.length).toBeGreaterThan(0);
        const starts = mounted;
        wrapper.element.scrollTop = 2800;
        await wrapper.trigger('scroll');
        await new Promise(resolve => setTimeout(resolve, 40));
        expect(nodes('name')[0].textContent).toBe('100/100/n100');
        expect(nodes('fn')[0].textContent).toBe('n100');
        expect(nodes('name').every(node => before.includes(node))).toBe(true);
        expect(nodes('id').some(node => normal.includes(node))).toBe(false);
        expect(mounted - starts).toBe(normal.length);
        await wrapper.setProps({ columns: [{ ...columns[0], customCell: Cell }] });
        expect(nodes('name').some(node => before.includes(node))).toBe(false);
        await wrapper.setProps({ columns });
        await wrapper.setProps({ columns: columns.slice(1) });
        expect(mounted - unmounted).toBe(nodes('id').length);
        await wrapper.setProps({ columns });
        wrapper.unmount();
        expect(unmounted).toBe(mounted);
    });
});
