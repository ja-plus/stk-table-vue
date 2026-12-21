/**
 * @vitest-environment happy-dom
 *
 * 合并单元格状态改为 shallowRef 后的响应性回归：
 * hoverRowMap / hiddenCellMap 整体替换与同步填充仍能正确驱动渲染，
 * 行悬浮/选中时合并单元格应获得 cell-hover / cell-active 类。
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { expect, test } from 'vitest';

const columns = [
    { title: 'id', dataIndex: 'id', width: 80 },
    { title: 'group', dataIndex: 'group', width: 100, mergeCells: ({ row }) => (row.rowspan ? { rowspan: row.rowspan } : void 0) },
    { title: 'value', dataIndex: 'value', width: 100 },
];

const data = [
    { id: 1, group: 'A', value: 'a', rowspan: 2 },
    { id: 2, group: 'A', value: 'b' },
    { id: 3, group: 'C', value: 'c' },
];

test('合并单元格 hover / active 类随行状态更新', async () => {
    const wrapper = mount(StkTable, {
        props: { rowKey: 'id', columns, dataSource: data, rowHover: true, cellActive: true },
    });
    await wrapper.vm.$nextTick();
    const mergedTd = () => wrapper.find('tbody tr[data-row-key="1"] td[data-col-key="group"]');
    expect(mergedTd().attributes('rowspan')).toBe('2');

    // hover 被合并覆盖的第 2 行，锚点行（第 1 行）的合并单元格应高亮
    const tr2 = wrapper.find('tbody tr[data-row-key="2"]').element;
    tr2.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    await wrapper.vm.$nextTick();
    expect(mergedTd().classes()).toContain('cell-hover');

    // 选中第 2 行，同一合并单元格应带 active 类
    wrapper.vm.setCurrentRow('2');
    await wrapper.vm.$nextTick();
    expect(mergedTd().classes()).toContain('cell-active');
    wrapper.unmount();
});
