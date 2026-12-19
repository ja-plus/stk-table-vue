/**
 * @vitest-environment happy-dom
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { describe, expect, test } from 'vitest';

/**
 * 实时合并/拆分场景：mergeCells 结果来自外部可变状态（Map），
 * 行对象引用不变，仅替换 dataSource 数组引用触发表格刷新。
 * 回归：数据变化时 buildHiddenCellMap 可能先于 mergeCellsCache 清理执行，
 * 导致拆分后仍残留旧的隐藏单元格/rowspan/colspan。
 */
describe('mergeCells 实时合并/拆分（行引用不变，仅替换数组引用）', () => {
    const colDefs = [
        { title: 'ID', dataIndex: 'id', width: 60 },
        { title: 'Name', dataIndex: 'name', width: 100 },
        { title: 'Age', dataIndex: 'age', width: 100 },
        { title: 'City', dataIndex: 'city', width: 100 },
    ];
    let mergeMap;
    let columns;

    function setup() {
        mergeMap = new Map();
        columns = colDefs.map(col => ({
            ...col,
            mergeCells: ({ row, col: c }) => {
                const colIndex = colDefs.findIndex(item => item.dataIndex === c.dataIndex);
                return mergeMap.get(`${row.id}__${colIndex}`);
            },
        }));
        const rows = Array.from({ length: 20 }, (_, i) => ({
            id: i + 1,
            name: `User${i + 1}`,
            age: 20 + i,
            city: 'Beijing',
        }));
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                virtual: true,
                columns,
                dataSource: rows,
            },
        });
        return { wrapper, rows };
    }

    const getRowCells = (wrapper, rowKey) =>
        wrapper.findAll(`tbody.stk-tbody-main > tr[data-row-key="${rowKey}"] > td[data-col-key]`).map(td => ({
            key: td.attributes('data-col-key'),
            rowspan: td.attributes('rowspan'),
            colspan: td.attributes('colspan'),
        }));

    test('合并后拆分应恢复被隐藏的单元格与跨度', async () => {
        const { wrapper, rows } = setup();

        // 合并第 1~3 行、前 3 列
        mergeMap.set(`${rows[0].id}__0`, { rowspan: 3, colspan: 3 });
        // 与业务中一致：行对象引用不变，仅替换数组引用刷新
        await wrapper.setProps({ dataSource: rows.slice() });
        await wrapper.vm.$nextTick();

        let row0 = getRowCells(wrapper, rows[0].id);
        const mergedCell = row0.find(c => c.key === 'id');
        expect(mergedCell.rowspan).toBe('3');
        expect(mergedCell.colspan).toBe('3');
        // 第 2、3 行的前 3 列被隐藏
        expect(getRowCells(wrapper, rows[1].id).map(c => c.key)).toEqual(['city']);
        expect(getRowCells(wrapper, rows[2].id).map(c => c.key)).toEqual(['city']);

        // 拆分（清除合并状态）并刷新
        mergeMap.clear();
        await wrapper.setProps({ dataSource: rows.slice() });
        await wrapper.vm.$nextTick();

        for (let r = 0; r < 3; r++) {
            const cells = getRowCells(wrapper, rows[r].id);
            expect(cells.map(c => c.key)).toEqual(['id', 'name', 'age', 'city']);
            for (const cell of cells) {
                expect(cell.rowspan).toBeUndefined();
                expect(cell.colspan).toBeUndefined();
            }
        }
        wrapper.unmount();
    });
});
