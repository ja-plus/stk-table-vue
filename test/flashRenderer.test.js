/**
 * @vitest-environment happy-dom
 *
 * 命令式 DOM tbody 渲染器回归用例：
 * - 纵向滚动复用保留行 tr/td，不重建 DOM；
 * - 响应式原地修改行数据能触发单元格文本更新（行级缓存不丢依赖跟踪）；
 * - 显式 opt-in（registerFeature(useFlash) + flash）后接管纯文本 / customCell 单元格；
 * - customCell 组件挂载、props 更新、状态保持与卸载。
 */
import { mount } from '@vue/test-utils';
import { h, inject, markRaw, nextTick, reactive, ref } from 'vue';
import { StkTable, registerFeature, useFlash } from '@/StkTable';
import { STK_TABLE_INSTANCE_KEY } from '@/StkTable/context';
import { describe, expect, test } from 'vitest';

registerFeature(useFlash);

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
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: makeData(200), rowHeight: ROW_HEIGHT },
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
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: data, rowHeight: ROW_HEIGHT },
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

    test('customCell 组件挂载、响应式 props 更新与列切换', async () => {
        const ShowCell = {
            props: ['row', 'col', 'cellValue'],
            setup(props) {
                const injected = inject(STK_TABLE_INSTANCE_KEY, null);
                return () => h('span', { class: 'custom-cell-marker' }, `${injected ? 'ok:' : 'missing:'}${props.cellValue}`);
            },
        };
        const data = reactive(makeData(20));
        const customColumns = [{ title: 'name', dataIndex: 'name', width: 120, customCell: ShowCell }];
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                flash: true,
                virtual: true,
                columns: customColumns,
                dataSource: data,
                rowHeight: ROW_HEIGHT,
            },
        });
        await nextTick();
        const getMarker = key => wrapper.find(`tbody tr[data-row-key="${key}"] .custom-cell-marker`);
        expect(getMarker(0).text()).toBe('ok:name-0');

        // 行数据原地更新：DOM 渲染器重建单元格描述并通过 Vue render 增量更新组件 props
        data[0].name = 'changed-0';
        await nextTick();
        expect(getMarker(0).text()).toBe('ok:changed-0');

        // 切回纯文本列
        await wrapper.setProps({ columns });
        await nextTick();
        expect(wrapper.find('.custom-cell-marker').exists()).toBe(false);
        expect(wrapper.find('tbody tr[data-row-key="0"] td[data-col-key="name"] .table-cell-wrapper').text()).toBe('changed-0');

        // 再切回 customCell 列
        await wrapper.setProps({ columns: customColumns });
        await nextTick();
        expect(getMarker(0).text()).toBe('ok:changed-0');
    });

    test('customCell 组件内部状态在滚动换窗保留行时保持，行移除后卸载', async () => {
        let mountCount = 0;
        let unmountCount = 0;
        const StatefulCell = {
            props: ['row', 'col', 'cellValue'],
            setup() {
                mountCount++;
                const count = ref(0);
                return () => h('button', { class: 'stateful-cell', onClick: () => count.value++ }, String(count.value));
            },
            unmounted() {
                unmountCount++;
            },
        };
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                flash: true,
                virtual: true,
                columns: [{ title: 'name', dataIndex: 'name', width: 120, customCell: StatefulCell }],
                dataSource: makeData(200),
                rowHeight: ROW_HEIGHT,
            },
        });
        mockContainerHeight(wrapper, 300);
        await scrollYTo(wrapper, 5 * ROW_HEIGHT);
        const before = mountCount;
        const rowBtn = wrapper.find('tbody tr[data-row-key="6"] .stateful-cell');
        await rowBtn.trigger('click');
        expect(rowBtn.text()).toBe('1');

        // 窗口移动一行：保留行组件实例不重建，状态保持
        await scrollYTo(wrapper, 6 * ROW_HEIGHT);
        expect(wrapper.find('tbody tr[data-row-key="6"] .stateful-cell').text()).toBe('1');
        // 滚出窗口的行组件被正确卸载
        expect(unmountCount).toBeGreaterThan(0);
        expect(mountCount).toBeGreaterThanOrEqual(before);
    });

    test('滚动换窗：复用旧行/单元格 DOM 槽位', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: makeData(200), rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await scrollYTo(wrapper, 5 * ROW_HEIGHT);

        const getRows = () => wrapper.findAll('tbody.stk-tbody-main > tr[data-row-key]');
        const beforeTrs = new Set(getRows().map(tr => tr.element));
        const beforeTds = new Set(wrapper.findAll('tbody.stk-tbody-main > tr[data-row-key] td').map(td => td.element));
        const beforeKeys = getRows().map(tr => tr.attributes('data-row-key'));

        await scrollYTo(wrapper, 6 * ROW_HEIGHT);

        const afterRows = getRows();
        const afterTrs = afterRows.map(tr => tr.element);
        const afterTds = wrapper.findAll('tbody.stk-tbody-main > tr[data-row-key] td').map(td => td.element);
        const afterKeys = afterRows.map(tr => tr.attributes('data-row-key'));

        expect(afterKeys).not.toEqual(beforeKeys);
        expect(afterTrs.length).toBeGreaterThan(0);
        expect(afterTrs.every(el => beforeTrs.has(el))).toBe(true);
        expect(afterTds.every(el => beforeTds.has(el))).toBe(true);
    });

    test('非响应式行对象原地修改后替换 dataSource 数组：单元格仍刷新', async () => {
        const data = makeData(20).map(row => markRaw(row));
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: data, rowHeight: ROW_HEIGHT },
        });
        await nextTick();
        expect(wrapper.get('tbody tr[data-row-key="0"] td[data-col-key="name"] .table-cell-wrapper').text()).toBe('name-0');

        data[0].name = 'changed-plain';
        await wrapper.setProps({ dataSource: data.slice() });
        await nextTick();
        expect(wrapper.get('tbody tr[data-row-key="0"] td[data-col-key="name"] .table-cell-wrapper').text()).toBe('changed-plain');
    });

    test('行级依赖追踪：换窗和单格更新不重算未变化的行', async () => {
        const reads = new Map();
        const rows = reactive(
            Array.from({ length: 200 }, (_, i) => {
                let name = `name-${i}`;
                return {
                    id: i,
                    get name() {
                        reads.set(i, (reads.get(i) || 0) + 1);
                        return name;
                    },
                    set name(v) {
                        name = v;
                    },
                };
            }),
        );
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: rows, rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await scrollYTo(wrapper, 5 * ROW_HEIGHT);

        const getVisibleKeys = () =>
            wrapper.findAll('tbody.stk-tbody-main > tr[data-row-key]').map(tr => Number(tr.attributes('data-row-key')));
        const beforeKeys = new Set(getVisibleKeys());

        reads.clear();
        await scrollYTo(wrapper, 6 * ROW_HEIGHT);
        const afterKeys = getVisibleKeys();
        const retainedKeys = afterKeys.filter(key => beforeKeys.has(key));
        const enteredKeys = afterKeys.filter(key => !beforeKeys.has(key));
        expect(retainedKeys.length).toBeGreaterThan(0);
        expect(enteredKeys.length).toBeGreaterThan(0);
        for (const key of retainedKeys) {
            expect(reads.get(key) || 0).toBe(0);
        }
        for (const key of enteredKeys) {
            expect(reads.get(key) || 0).toBeGreaterThan(0);
        }

        // 单格更新：仅重算包含该值的行
        reads.clear();
        const changedKey = afterKeys[0];
        rows[changedKey].name = 'changed';
        await nextTick();
        expect(reads.get(changedKey)).toBeGreaterThan(0);
        for (const key of afterKeys) {
            if (key !== changedKey) expect(reads.get(key) || 0).toBe(0);
        }
        expect(wrapper.get(`tbody tr[data-row-key="${changedKey}"] td[data-col-key="name"] .table-cell-wrapper`).text()).toBe('changed');
    });

    test('flash 路径滚动换窗不触发组件重渲染', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: makeData(200), rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await scrollYTo(wrapper, 5 * ROW_HEIGHT);
        const instance = wrapper.vm.$;
        const original = instance.render;
        let count = 0;
        instance.render = function (...args) {
            count++;
            return original.apply(this, args);
        };
        await scrollYTo(wrapper, 6 * ROW_HEIGHT);
        expect(count).toBe(0);
    });

    test('回退模板或组件卸载时卸载 customCell 组件实例', async () => {
        let unmounted = 0;
        const Cell = {
            setup() {
                return () => h('span', { class: 'leak-cell' }, 'cell');
            },
            unmounted() {
                unmounted++;
            },
        };
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                flash: true,
                virtual: true,
                columns: [{ title: 'name', dataIndex: 'name', width: 120, customCell: Cell }],
                dataSource: makeData(10),
                rowHeight: ROW_HEIGHT,
            },
        });
        await nextTick();
        expect(wrapper.findAll('.leak-cell').length).toBeGreaterThan(0);

        // 切到依赖模板路径的列类型（tree-node）：flashEnabled=false，旧组件必须卸载
        await wrapper.setProps({ columns: [{ title: 'name', dataIndex: 'name', width: 120, type: 'tree-node' }] });
        await nextTick();
        expect(unmounted).toBeGreaterThan(0);

        // 切回 customCell 后卸载整个表格：组件实例同样需要卸载
        await wrapper.setProps({ columns: [{ title: 'name', dataIndex: 'name', width: 120, customCell: Cell }] });
        await nextTick();
        unmounted = 0;
        wrapper.unmount();
        await nextTick();
        expect(unmounted).toBeGreaterThan(0);
    });
});
