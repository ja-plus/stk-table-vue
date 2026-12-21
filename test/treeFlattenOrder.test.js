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

function mountTable(treeConfig = {}, dataSource = createTree()) {
    return mount(StkTable, {
        props: { rowKey: 'id', columns, dataSource, treeConfig },
    });
}

describe('树形展平与展开顺序', () => {
    test('defaultExpandAll 时按先序展平全部节点', () => {
        const wrapper = mountTable({ defaultExpandAll: true });
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'a1', 'a1x', 'a1y', 'a2', 'b', 'b1', 'c']);
        expect(wrapper.vm.getTableData().map(it => it.__T_LV__)).toEqual([0, 1, 2, 2, 1, 0, 1, 0]);
    });

    test('稀疏 children 在默认展开、重新展开和批量展开时均跳过空槽', () => {
        const data = createTree();
        delete data[0].children[0].children[0];
        const wrapper = mountTable({ defaultExpandAll: true }, data);
        const ids = () => wrapper.vm.getTableData().map(it => it.id);
        const expected = ['a', 'a1', 'a1y', 'a2', 'b', 'b1', 'c'];
        expect(ids()).toEqual(expected);

        wrapper.vm.setTreeExpand('a', { expand: false });
        wrapper.vm.setTreeExpand('a', { expand: true });
        expect(ids()).toEqual(expected);
        wrapper.vm.setTreeExpand('a', { expand: true, all: true });
        expect(ids()).toEqual(expected);
    });

    test.each([false, true])('parents 查找路径时跳过 children 空槽（lazy=%s）', async lazy => {
        const data = createTree();
        delete data[0].children[0];
        data[0].children[1].children = [{ id: 'target', name: 'target' }];
        const wrapper = mountTable({ lazy }, data);
        await wrapper.vm.setTreeExpand('target', { parents: true });
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'a2', 'target', 'b', 'c']);
    });

    test('已展开子树移至更深层后，展开新父节点应更新层级并能完整收起', async () => {
        const data = createTree();
        const wrapper = mountTable({}, data);
        wrapper.vm.setTreeExpand('a', { expand: true, all: true });
        await wrapper.setProps({ dataSource: [{ id: 'root', name: 'root', children: [data[0]] }, data[2]] });
        wrapper.vm.setTreeExpand('root', { expand: true });
        expect(wrapper.vm.getTableData().map(it => it.__T_LV__)).toEqual([0, 1, 2, 3, 3, 2, 0]);
        wrapper.vm.setTreeExpand('root', { expand: false });
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['root', 'c']);
    });

    test('首次渲染为空数组时，异步数据不应用默认展开，可通过 setTreeExpand 控制', async () => {
        const wrapper = mountTable({ defaultExpandAll: true }, []);
        await wrapper.setProps({ dataSource: createTree() });
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'b', 'c']);
        wrapper.vm.setTreeExpand('a', { expand: true });
        expect(wrapper.vm.getTableData().map(it => it.id)).toEqual(['a', 'a1', 'a2', 'b', 'c']);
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
