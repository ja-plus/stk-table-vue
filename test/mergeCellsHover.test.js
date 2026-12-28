/**
 * @vitest-environment happy-dom
 *
 * 合并映射不依赖深层响应式：行悬浮、选中或合并关系变化时，
 * 锚点单元格应按当前行键更新 cell-hover / cell-active 类。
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
    wrapper.vm.setCurrentRow(data[1]);
    await wrapper.vm.$nextTick();
    expect(mergedTd().classes()).toContain('cell-active');

    // 选中未参与合并的行，不能沿用悬浮行的合并高亮。
    wrapper.vm.setCurrentRow(data[2]);
    await wrapper.vm.$nextTick();
    expect(mergedTd().classes()).not.toContain('cell-active');
    expect(mergedTd().classes()).toContain('cell-hover');

    // 数据更新后，第 3 行也被合并覆盖，无需重新选中。
    await wrapper.setProps({ dataSource: [{ ...data[0], rowspan: 3 }, ...data.slice(1)] });
    expect(mergedTd().classes()).toContain('cell-active');
    wrapper.vm.setCurrentRow();
    await wrapper.vm.$nextTick();
    expect(mergedTd().classes()).not.toContain('cell-active');
    wrapper.unmount();
});

test('重复 rowKey 的合并行保留最大 rowspan', async () => {
    const wrapper = mount(StkTable, {
        props: {
            rowKey: 'id',
            virtual: true,
            columns: [
                { title: 'id', dataIndex: 'id', width: 80 },
                { title: 'group', dataIndex: 'group', width: 100, mergeCells: ({ row }) => ({ rowspan: row.span }) },
            ],
            dataSource: [
                { id: 1, group: 'A', span: 3 },
                { id: 1, group: 'A', span: 2 },
                { id: 2, group: 'B', span: 1 },
            ],
        },
    });
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.$.setupState.maxRowSpan.get(1)).toBe(3);
    wrapper.unmount();
});
