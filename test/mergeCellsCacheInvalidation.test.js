/**
 * @vitest-environment happy-dom
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { describe, expect, test } from 'vitest';

function getRowCells(wrapper, rowKey) {
    return wrapper.findAll(`tbody.stk-tbody-main > tr[data-row-key="${rowKey}"] > td`).map(td => ({
        key: td.attributes('data-col-key'),
        rowspan: td.attributes('rowspan'),
        colspan: td.attributes('colspan'),
    }));
}

describe('mergeCells colIndex 缓存失效', () => {
    test('切换 colKey 方案并替换数据源后，隐藏列索引应按新 colKey 重建', async () => {
        const columns = [
            {
                title: 'A',
                key: 'C',
                dataIndex: 'A',
                width: 100,
                mergeCells: ({ row, col }) => (row.mergeCol === col.dataIndex ? { colspan: 2 } : undefined),
            },
            {
                title: 'B',
                key: 'A',
                dataIndex: 'B',
                width: 100,
                mergeCells: ({ row, col }) => (row.mergeCol === col.dataIndex ? { colspan: 2 } : undefined),
            },
            { title: 'C', key: 'B', dataIndex: 'C', width: 100 },
        ];
        const makeRows = mergeCol => [
            { id: '1', A: 'A1', B: 'B1', C: 'C1', mergeCol },
            { id: '2', A: 'A2', B: 'B2', C: 'C2', mergeCol },
        ];

        // colKey='dataIndex'：列键为 A / B / C，A 列合并覆盖 B 列
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', colKey: 'dataIndex', columns, dataSource: makeRows('A') },
        });
        expect(getRowCells(wrapper, '1')).toEqual([
            { key: 'A', rowspan: '1', colspan: '2' },
            { key: 'C', rowspan: undefined, colspan: undefined },
        ]);

        // 同批切换 colKey='key'（列键变为 C / A / B）并替换数据源：B 列（键 A）现在合并覆盖 C 列（键 B）
        await wrapper.setProps({ colKey: 'key', dataSource: makeRows('B') });
        await wrapper.vm.$nextTick();
        expect(getRowCells(wrapper, '1')).toEqual([
            { key: 'C', rowspan: undefined, colspan: undefined },
            { key: 'A', rowspan: '1', colspan: '2' },
        ]);
    });

    test('列切为无 mergeCells、清空数据后再切回，合并渲染应恢复正常', async () => {
        const mergeCols = [
            { title: 'id', dataIndex: 'id', width: 80 },
            {
                title: 'name',
                dataIndex: 'name',
                width: 100,
                mergeCells: ({ row }) => (row.rowspan ? { rowspan: row.rowspan } : undefined),
            },
            { title: 'age', dataIndex: 'age', width: 80 },
        ];
        const plainCols = mergeCols.map(({ mergeCells, ...col }) => col);
        const rows = [
            { id: 1, name: 'a', age: 1, rowspan: 2 },
            { id: 2, name: 'a', age: 2 },
            { id: 3, name: 'c', age: 3 },
        ];
        const wrapper = mount(StkTable, { props: { rowKey: 'id', columns: mergeCols, dataSource: rows } });
        const findNameCell = rowId => wrapper.find(`tbody tr[data-row-key="${rowId}"] > td[data-col-key="name"]`);

        expect(findNameCell(1).attributes('rowspan')).toBe('2');
        expect(findNameCell(2).exists()).toBe(false);

        // 切为无 mergeCells 列：所有单元格重新渲染
        await wrapper.setProps({ columns: plainCols });
        await wrapper.vm.$nextTick();
        expect(findNameCell(2).exists()).toBe(true);

        // 清空数据后切回合并列与原数据
        await wrapper.setProps({ dataSource: [] });
        await wrapper.vm.$nextTick();
        expect(wrapper.findAll('tbody tr[data-row-key]').length).toBe(0);

        await wrapper.setProps({ columns: mergeCols, dataSource: rows });
        await wrapper.vm.$nextTick();
        expect(findNameCell(1).attributes('rowspan')).toBe('2');
        expect(findNameCell(2).exists()).toBe(false);
    });
});
