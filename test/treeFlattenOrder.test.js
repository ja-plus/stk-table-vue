/**
 * @vitest-environment happy-dom
 *
 * 树形展平/展开顺序回归：recursionFlat 与 expandNode 改为共享结果数组 push，
 * 避免逐层 concat 导致的 O(n²) 复制，同时保持先序遍历顺序与展开层级语义不变。
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { describe, expect, test } from 'vitest';

const columns = [
    { type: 'tree-node', dataIndex: 'name', title: 'Name', width: 200 },
    { dataIndex: 'id', title: 'ID', width: 100 },
];

function createTree() {
    return [
        {
            id: 'a',
            name: 'a',
            children: [
                {
                    id: 'a1',
                    name: 'a1',
                    children: [
                        { id: 'a1x', name: 'a1x' },
                        { id: 'a1y', name: 'a1y' },
                    ],
                },
                { id: 'a2', name: 'a2' },
            ],
        },
        {
            id: 'b',
            name: 'b',
            children: [{ id: 'b1', name: 'b1' }],
        },
        { id: 'c', name: 'c' },
    ];
}

function mountTable(treeConfig = {}) {
    return mount(StkTable, {
        props: { rowKey: 'id', columns, dataSource: createTree(), treeConfig },
    });
}

describe('树形展平与展开顺序', () => {
    test('defaultExpandAll 时按先序展平全部节点', () => {
        const wrapper = mountTable({ defaultExpandAll: true });
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'a1', 'a1x', 'a1y', 'a2', 'b', 'b1', 'c']);
        expect(wrapper.vm.getTableData().map(it => it.__T_LV__)).toEqual([0, 1, 2, 2, 1, 0, 1, 0]);
    });

    test('expand all 时 expandNode 递归收集已展开后代并保持顺序', async () => {
        const wrapper = mountTable();
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'b', 'c']);

        wrapper.vm.setTreeExpand('a', { expand: true, all: true });
        await wrapper.vm.$nextTick();
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'a1', 'a1x', 'a1y', 'a2', 'b', 'c']);

        wrapper.vm.setTreeExpand('b', { expand: true, all: true });
        await wrapper.vm.$nextTick();
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'a1', 'a1x', 'a1y', 'a2', 'b', 'b1', 'c']);
    });
});
