/**
 * @vitest-environment happy-dom
 *
 * createCheckboxCell cascade（树形勾选级联）行为测试：
 * 1. 勾选父行 → 递归写入全部子孙行；
 * 2. 勾选子行 → 自底向上重算祖先（全勾才勾、部分勾显示半选）；
 * 3. 表头全选/半选按叶子行（无 children 的行）统计，父行不重复计数；
 * 4. cascade=false 保持既有行为（互不影响、表头只看顶层）。
 */
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, reactive } from 'vue';
import { StkTable, StkTreeFoldIcon, StkTreeIndent, createCheckboxCell } from '@/StkTable';
import { describe, expect, test, vi } from 'vitest';

/**
 * 树结构（defaultExpandAll 后展平顺序）：
 * p1 ├ c1
 *    └ c2 ├ g1
 *         └ g2
 * p2 └ c3
 * 叶子行：c1 / g1 / g2 / c3，共 4 行。
 * 行对象会被写入 __T_EXP__ 等私有状态，每次 mount 需使用全新数据。
 */
function createTree() {
    return [
        {
            id: 'p1',
            name: 'p1',
            children: [
                { id: 'c1', name: 'c1' },
                {
                    id: 'c2',
                    name: 'c2',
                    children: [
                        { id: 'g1', name: 'g1' },
                        { id: 'g2', name: 'g2' },
                    ],
                },
            ],
        },
        { id: 'p2', name: 'p2', children: [{ id: 'c3', name: 'c3' }] },
    ];
}

const onChangeSpy = vi.fn();

function mountTable(cascade: boolean, tree: Record<string, any>[]) {
    const { CheckboxCell, CheckboxAllCell } = createCheckboxCell({ cascade, onChange: onChangeSpy });
    const columns = [
        { dataIndex: 'checkbox', align: 'center', width: 60, customCell: CheckboxCell(), customHeaderCell: CheckboxAllCell() },
        { type: 'tree-node', dataIndex: 'name', title: 'Name', width: 200 },
    ] as any;
    return mount(StkTable as any, {
        props: {
            rowKey: 'id',
            columns,
            // reactive 保证级联写入行 field 后，父行/子孙行/表头的 computed 能响应更新
            dataSource: reactive(tree),
            treeConfig: { defaultExpandAll: true },
        },
    });
}

/** 取某行的 checkbox input（thead 内为表头全选框） */
function findCheckbox(wrapper: ReturnType<typeof mountTable>, rowId: string) {
    return wrapper.find(`tbody tr[data-row-key="${rowId}"] input`);
}

function headerCheckbox(wrapper: ReturnType<typeof mountTable>) {
    return wrapper.find('thead input');
}

describe('createCheckboxCell cascade', () => {
    test('勾选父行递归勾选全部子孙；取消父行递归取消', async () => {
        const tree = createTree();
        const wrapper = mountTable(true, tree);

        await findCheckbox(wrapper, 'p1').setValue(true);
        for (const id of ['p1', 'c1', 'c2', 'g1', 'g2']) {
            expect((findCheckbox(wrapper, id).element as HTMLInputElement).checked, `${id} 应被级联勾选`).toBe(true);
        }
        expect((findCheckbox(wrapper, 'c3').element as HTMLInputElement).checked).toBe(false);

        await findCheckbox(wrapper, 'p1').setValue(false);
        for (const id of ['p1', 'c1', 'c2', 'g1', 'g2']) {
            expect((findCheckbox(wrapper, id).element as HTMLInputElement).checked, `${id} 应被级联取消`).toBe(false);
        }
    });

    test('勾选叶子行：祖先逐级半选 → 全部子孙勾选后父行转为勾选', async () => {
        const tree = createTree();
        const wrapper = mountTable(true, tree);

        // 勾 c1：p1 半选（部分子孙勾选）
        await findCheckbox(wrapper, 'c1').setValue(true);
        const p1 = findCheckbox(wrapper, 'p1').element as HTMLInputElement;
        expect(p1.checked).toBe(false);
        expect(p1.indeterminate).toBe(true);

        // 取消 c1：半选可逆，回到全不选
        await findCheckbox(wrapper, 'c1').setValue(false);
        const p1Reset = findCheckbox(wrapper, 'p1').element as HTMLInputElement;
        expect(p1Reset.checked).toBe(false);
        expect(p1Reset.indeterminate).toBe(false);

        // 勾孙子 g1：c2 半选，p1 逐级半选
        await findCheckbox(wrapper, 'g1').setValue(true);
        const c2 = findCheckbox(wrapper, 'c2').element as HTMLInputElement;
        expect(c2.checked).toBe(false);
        expect(c2.indeterminate).toBe(true);
        expect((findCheckbox(wrapper, 'p1').element as HTMLInputElement).indeterminate).toBe(true);

        // 勾 g2：c2 转为勾选；p1 因 c1 未勾仍为半选
        await findCheckbox(wrapper, 'g2').setValue(true);
        const c2Full = findCheckbox(wrapper, 'c2').element as HTMLInputElement;
        expect(c2Full.checked).toBe(true);
        expect(c2Full.indeterminate).toBe(false);
        expect((findCheckbox(wrapper, 'p1').element as HTMLInputElement).indeterminate).toBe(true);

        // 勾 c1：p1 全部子孙勾选 → 转为勾选
        await findCheckbox(wrapper, 'c1').setValue(true);
        const p1After = findCheckbox(wrapper, 'p1').element as HTMLInputElement;
        expect(p1After.checked).toBe(true);
        expect(p1After.indeterminate).toBe(false);
    });

    test('表头按叶子行统计：部分叶子勾选半选、全部勾选转全选（父行不重复计数）', async () => {
        const tree = createTree();
        const wrapper = mountTable(true, tree);

        // 勾 p1 级联勾 3 个叶子（c1/g1/g2），共 4 叶子：部分勾选 → 半选
        await findCheckbox(wrapper, 'p1').setValue(true);
        let header = headerCheckbox(wrapper).element as HTMLInputElement;
        expect(header.checked).toBe(false);
        expect(header.indeterminate).toBe(true);

        // 勾 p2 级联勾 c3：4/4 叶子全部勾选 → 表头全选
        await findCheckbox(wrapper, 'p2').setValue(true);
        header = headerCheckbox(wrapper).element as HTMLInputElement;
        expect(header.checked).toBe(true);
        expect(header.indeterminate).toBe(false);
    });

    test('表头全选递归写全树（含父行 field），取消全选清空', async () => {
        const tree = createTree();
        const wrapper = mountTable(true, tree);

        await headerCheckbox(wrapper).setValue(true);
        for (const id of ['p1', 'c1', 'c2', 'g1', 'g2', 'p2', 'c3']) {
            expect((findCheckbox(wrapper, id).element as HTMLInputElement).checked, `${id} 应被全选写入`).toBe(true);
        }
        // 数据层父行 field 也为 true（维持「父勾 ⇔ 全部子孙勾」不变量）
        expect(tree[0]._isChecked).toBe(true);

        await headerCheckbox(wrapper).setValue(false);
        for (const id of ['p1', 'c1', 'c2', 'g1', 'g2', 'p2', 'c3']) {
            expect((findCheckbox(wrapper, id).element as HTMLInputElement).checked, `${id} 应被取消全选`).toBe(false);
        }
    });

    test('onChange 回调收到的是用户实际点击的行（级联行不单独回调）', async () => {
        onChangeSpy.mockClear();
        const tree = createTree();
        const wrapper = mountTable(true, tree);

        await findCheckbox(wrapper, 'p1').setValue(true);
        expect(onChangeSpy).toHaveBeenCalledTimes(1);
        expect(onChangeSpy).toHaveBeenCalledWith(true, expect.objectContaining({ id: 'p1' }));
        expect((onChangeSpy.mock.calls[0][1] as any)._isChecked).toBe(true);
    });

    test('cascade=false 向后兼容：勾选不级联、表头只统计顶层行', async () => {
        const tree = createTree();
        const wrapper = mountTable(false, tree);

        await findCheckbox(wrapper, 'p1').setValue(true);
        expect((findCheckbox(wrapper, 'c1').element as HTMLInputElement).checked).toBe(false);
        // 顶层 2 行勾了 1 行 → 半选
        let header = headerCheckbox(wrapper).element as HTMLInputElement;
        expect(header.checked).toBe(false);
        expect(header.indeterminate).toBe(true);

        await findCheckbox(wrapper, 'p2').setValue(true);
        header = headerCheckbox(wrapper).element as HTMLInputElement;
        expect(header.checked).toBe(true);
    });

    test('checkbox 内嵌 tree-node 列：customCell 组合单元格复用 CheckboxCell 组件，级联与内置箭头不受影响', async () => {
        const tree = createTree();
        const { CheckboxCell, CheckboxAllCell } = createCheckboxCell({ cascade: true, onChange: onChangeSpy });
        // 组件定义只创建一次：render 内重复生成新组件类型会导致整格重挂（Vue 按组件类型 diff）
        const checkboxCellComp = CheckboxCell();

        /** 树列组合单元格：缩进 + 箭头 + checkbox + 名称（与 CheckboxCascadeCell.vue demo 同构） */
        const TreeCheckCell = defineComponent({
            name: 'TreeCheckCell',
            props: ['row', 'col', 'cellValue', 'rowIndex', 'colIndex', 'expanded', 'treeExpanded', 'level', 'expandable', 'treeLoading', 'showGuide'],
            setup(props: any) {
                return () =>
                    h('div', { class: 'tree-check-cell' }, [
                        h(StkTreeIndent, { level: props.level, showGuide: props.showGuide }),
                        h(StkTreeFoldIcon, { expandable: props.expandable, loading: props.treeLoading, expanded: props.treeExpanded }),
                        h(checkboxCellComp, {
                            row: props.row,
                            col: props.col,
                            cellValue: props.cellValue,
                            rowIndex: props.rowIndex,
                            colIndex: props.colIndex,
                        }),
                        h('span', { class: 'tree-check-cell__label' }, [props.cellValue ?? '']),
                    ]);
            },
        });

        const wrapper = mount(StkTable as any, {
            props: {
                rowKey: 'id',
                columns: [
                    {
                        type: 'tree-node',
                        dataIndex: 'name',
                        title: 'Name',
                        width: 240,
                        customCell: TreeCheckCell,
                        customHeaderCell: CheckboxAllCell(),
                    },
                ] as any,
                // reactive 保证级联写入行 field 后，祖先行/表头的 computed 能响应更新
                dataSource: reactive(tree),
                treeConfig: { defaultExpandAll: true },
            },
        });

        // 树列格内同时存在：名称文本、checkbox；可展开行有内置箭头（data-stk-fold 点击委托），叶子行为占位格
        const p1Cell = wrapper.find('tbody tr[data-row-key="p1"] .tree-check-cell');
        expect(p1Cell.exists()).toBe(true);
        expect(p1Cell.text()).toContain('p1');
        expect(p1Cell.find('input').exists()).toBe(true);
        expect(p1Cell.find('[data-stk-fold]').exists()).toBe(true);
        expect(wrapper.find('tbody tr[data-row-key="g1"] [data-stk-fold]').exists()).toBe(false);

        // 级联链路经组合单元格不变：勾叶子 g1 → c2/p1 逐级半选
        await findCheckbox(wrapper, 'g1').setValue(true);
        const c2 = findCheckbox(wrapper, 'c2').element as HTMLInputElement;
        expect(c2.checked).toBe(false);
        expect(c2.indeterminate).toBe(true);
        expect((findCheckbox(wrapper, 'p1').element as HTMLInputElement).indeterminate).toBe(true);

        // 表头全选嵌在树列表头同样工作：4 叶子勾 1 → 半选
        const header = headerCheckbox(wrapper).element as HTMLInputElement;
        expect(header.checked).toBe(false);
        expect(header.indeterminate).toBe(true);
    });

    test('级联取消后再次勾选子行：change 不被防重吞掉，父行转半选', async () => {
        const tree = createTree();
        const wrapper = mountTable(true, tree);

        // 子行经自身点击勾选（建立防重基准）；点半选父行全勾，再点父行级联全取消
        await findCheckbox(wrapper, 'c1').setValue(true);
        await findCheckbox(wrapper, 'p1').setValue(true);
        await findCheckbox(wrapper, 'p1').setValue(false);
        expect((findCheckbox(wrapper, 'c1').element as HTMLInputElement).checked).toBe(false);

        // 再次勾选 c1：必须生效（回归：曾因 _lastValue 未随外部写入同步而被吞掉）
        await findCheckbox(wrapper, 'c1').setValue(true);
        expect((findCheckbox(wrapper, 'c1').element as HTMLInputElement).checked).toBe(true);
        const p1 = findCheckbox(wrapper, 'p1').element as HTMLInputElement;
        expect(p1.checked).toBe(false);
        expect(p1.indeterminate).toBe(true);
    });

    test('全选取消后再次勾选子行：change 不被防重吞掉', async () => {
        const tree = createTree();
        const wrapper = mountTable(true, tree);

        await findCheckbox(wrapper, 'c1').setValue(true);
        await headerCheckbox(wrapper).setValue(true); // 全选
        await headerCheckbox(wrapper).setValue(false); // 取消全选，级联写清 c1
        expect((findCheckbox(wrapper, 'c1').element as HTMLInputElement).checked).toBe(false);

        await findCheckbox(wrapper, 'c1').setValue(true);
        expect((findCheckbox(wrapper, 'c1').element as HTMLInputElement).checked).toBe(true);
        expect((findCheckbox(wrapper, 'p1').element as HTMLInputElement).indeterminate).toBe(true);
    });

    test('懒加载：先勾父行再加载子行，父行存储 field 与显示自动重算为未勾', async () => {
        const tree = reactive([{ id: 'p1', name: 'p1', hasChildren: true }]);
        const { CheckboxCell, CheckboxAllCell } = createCheckboxCell({ cascade: true });
        const wrapper = mount(StkTable as any, {
            props: {
                rowKey: 'id',
                columns: [
                    { dataIndex: 'checkbox', width: 60, customCell: CheckboxCell(), customHeaderCell: CheckboxAllCell() },
                    { type: 'tree-node', dataIndex: 'name', title: 'Name', width: 200 },
                ] as any,
                dataSource: tree,
                treeConfig: {
                    lazy: true,
                    loadMethod: () => Promise.resolve([{ id: 'c1', name: 'c1' }, { id: 'c2', name: 'c2' }]),
                },
            },
        });
        /** 让异步链跑完（组件内部含 rAF/setTimeout 等宏任务，需多轮宏任务 + 渲染 tick） */
        const flush = async () => {
            for (let i = 0; i < 3; i++) {
                await new Promise(r => setTimeout(r, 0));
                await nextTick();
            }
        };

        // 未加载时 p1 按叶子计：勾选后表头全选
        await findCheckbox(wrapper, 'p1').setValue(true);
        expect((headerCheckbox(wrapper).element as HTMLInputElement).checked).toBe(true);

        // 展开触发懒加载
        await wrapper.find('tbody tr[data-row-key="p1"] .stk-fold-icon').trigger('click');
        await flush();

        // 新子行未勾选；父行显示与数据层均重算为未勾（不再保持勾选）
        expect((findCheckbox(wrapper, 'c1').element as HTMLInputElement).checked).toBe(false);
        expect((findCheckbox(wrapper, 'c2').element as HTMLInputElement).checked).toBe(false);
        const p1 = findCheckbox(wrapper, 'p1').element as HTMLInputElement;
        expect(p1.checked).toBe(false);
        expect(p1.indeterminate).toBe(false);
        expect(tree[0]._isChecked).toBe(false);
        // 表头按新叶子统计：0/2 → 未全选
        expect((headerCheckbox(wrapper).element as HTMLInputElement).checked).toBe(false);

        // 勾选一个新子行：父行正常转半选
        await findCheckbox(wrapper, 'c1').setValue(true);
        expect((findCheckbox(wrapper, 'p1').element as HTMLInputElement).indeterminate).toBe(true);
    });
});
