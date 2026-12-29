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
import { describe, expect, test, vi } from 'vitest';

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
    test('定高纵向甩滚在 rAF 前补齐可视行，scroll 事件仍只发一次', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: makeData(200), rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await nextTick();
        const raf = vi.spyOn(globalThis, 'requestAnimationFrame');

        try {
            for (const top of [100, 25]) {
                wrapper.element.scrollTop = top * ROW_HEIGHT;
                wrapper.element.dispatchEvent(new Event('scroll'));
                await nextTick();

                expect(wrapper.find(`tbody tr[data-row-i="${top}"]`).exists()).toBe(true);
                expect(wrapper.emitted('scroll')).toBeUndefined();
            }
            expect(raf).toHaveBeenCalledTimes(1);
            // 由测试推进当前帧，避免用计时器推测 scroll 和 rAF 的先后顺序。
            cancelAnimationFrame(raf.mock.results[0].value);
            raf.mock.lastCall[0](performance.now());
            expect(wrapper.emitted('scroll')).toHaveLength(1);
            expect(wrapper.emitted('scroll')[0][1].startIndex).toBe(25);
        } finally {
            raf.mockRestore();
            wrapper.unmount();
        }
    });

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

    test('横向换列只渲染新进入的 customCell，保留列仍响应数据变化', async () => {
        const renders = [];
        const unmounted = [];
        const Cell = markRaw({
            props: ['col', 'cellValue'],
            setup(props, { slots }) {
                return () => {
                    renders.push(props.col.dataIndex);
                    const hasLegacySlots = ['stkFoldIcon', 'stkTreeIndent', 'stkDragIcon'].some(key => slots[key]);
                    return h('span', { 'data-legacy-slots': hasLegacySlots }, props.cellValue);
                };
            },
            unmounted() {
                unmounted.push(this.col.dataIndex);
            },
        });
        const customColumns = Array.from({ length: 8 }, (_, i) => ({ dataIndex: `col${i}`, width: 150, customCell: Cell }));
        customColumns[0].fixed = 'left';
        customColumns[7].fixed = 'right';
        const row = reactive({ id: 0, col2: 'original' });
        let updateOnScroll = false;
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtualX: true, fixedMode: true, columns: customColumns, dataSource: [row] },
            attrs: {
                onScrollX() {
                    if (updateOnScroll) row.col2 = 'updated';
                },
            },
        });

        async function scroll(left) {
            wrapper.element.scrollLeft = left;
            wrapper.element.dispatchEvent(new Event('scroll'));
            await nextFrame();
            await nextTick();
        }
        const getCell = key => wrapper.get(`tbody td[data-col-key="${key}"] .table-cell-wrapper`);

        try {
            Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: 580 });
            wrapper.vm.initVirtualScrollX();
            await scroll(10);
            const retained = getCell('col2').element;
            renders.length = 0;
            unmounted.length = 0;

            await scroll(160);
            expect(renders).toEqual(['col4']);
            expect(unmounted).toEqual(['col1']);
            expect(getCell('col2').element).toBe(retained);
            expect(getCell('col2').attributes('data-legacy-slots')).toBe('false');

            renders.length = 0;
            updateOnScroll = true;
            await scroll(10);
            expect(renders.sort()).toEqual(['col1', 'col2']);
            expect(getCell('col2').element).toBe(retained);
            expect(getCell('col2').text()).toBe('updated');
        } finally {
            wrapper.unmount();
        }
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
        wrapper.unmount();
    });

    test('非响应式行对象的嵌套单元格修改后替换 dataSource 数组：单元格仍刷新', async () => {
        const rows = [markRaw({ id: 1, meta: { city: 'A' }, tags: ['a'] })];
        const nestedColumns = [
            { title: 'meta', dataIndex: 'meta', width: 160 },
            { title: 'tags', dataIndex: 'tags', width: 120 },
        ];
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, columns: nestedColumns, dataSource: rows },
        });
        await nextTick();
        const getText = key => wrapper.get(`tbody tr[data-row-key="1"] td[data-col-key="${key}"] .table-cell-wrapper`).text();
        expect(getText('meta')).toContain('A');
        expect(getText('tags')).toContain('"a"');

        rows[0].meta.city = 'B';
        rows[0].tags.push('b');
        await wrapper.setProps({ dataSource: rows.slice() });
        await nextTick();
        expect(getText('meta')).toContain('B');
        expect(getText('tags')).toContain('"b"');
        wrapper.unmount();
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

    test('复用行槽位不会把上一行 hover 写入的 title 残留到新行', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: makeData(200), rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await nextTick();
        const cell = wrapper.find('tbody tr[data-row-key="0"] td[data-col-key="name"]');
        await cell.trigger('mouseover');
        await nextTick();
        expect(cell.find('.table-cell-wrapper').attributes('title')).toBe('name-0');

        await scrollYTo(wrapper, 5 * ROW_HEIGHT);
        wrapper.findAll('tbody tr[data-row-key]').forEach(tr => {
            const key = tr.attributes('data-row-key');
            const title = tr.find('td[data-col-key="name"] .table-cell-wrapper').attributes('title');
            if (title !== undefined) expect(title, `row ${key} title`).toBe(`name-${key}`);
        });
        wrapper.unmount();
    });

    test('虚拟滚动下悬浮单元格数据更新后 title 同步刷新', async () => {
        const rows = reactive(makeData(100));
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: rows, rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await nextTick();
        const cell = wrapper.find('tbody tr[data-row-key="0"] td[data-col-key="name"]');
        await cell.trigger('mouseover');
        await nextTick();
        const wrapperEl = cell.get('.table-cell-wrapper');
        expect(wrapperEl.attributes('title')).toBe('name-0');

        rows[0].name = 'updated-0';
        await nextTick();
        expect(wrapperEl.text()).toBe('updated-0');
        expect(wrapperEl.attributes('title')).toBe('updated-0');
        wrapper.unmount();
    });

    test('向下滚动一行只移动进入窗口的行槽位', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', flash: true, virtual: true, columns, dataSource: makeData(200), rowHeight: ROW_HEIGHT },
        });
        mockContainerHeight(wrapper, 300);
        await scrollYTo(wrapper, 5 * ROW_HEIGHT);
        const tbody = wrapper.element.querySelector('tbody.stk-tbody-main');
        const insertSpy = vi.spyOn(tbody, 'insertBefore');
        try {
            await scrollYTo(wrapper, 6 * ROW_HEIGHT);
            expect(insertSpy.mock.calls.length).toBeLessThanOrEqual(2);
        } finally {
            insertSpy.mockRestore();
            wrapper.unmount();
        }
    });

    test('嵌套表格的注入实例指向内层 StkTable', async () => {
        let injected = null;
        const ProbeCell = {
            setup() {
                injected = inject(STK_TABLE_INSTANCE_KEY, null);
                return () => h('span', { class: 'probe-cell' }, 'probe');
            },
        };
        const InnerTable = {
            setup() {
                return () =>
                    h(StkTable, {
                        rowKey: 'id',
                        columns: [{ title: 'x', dataIndex: 'x', width: 100, customCell: ProbeCell }],
                        dataSource: [{ id: 1, x: 1 }],
                    });
            },
        };
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                flash: true,
                columns: [{ title: 'outer', dataIndex: 'outer', width: 120, customCell: InnerTable }],
                dataSource: [{ id: 1, outer: 'a' }],
            },
        });
        await nextTick();
        await nextTick();
        expect(wrapper.find('.probe-cell').exists()).toBe(true);
        expect(injected).toBeTruthy();
        expect(injected.uid).not.toBe(wrapper.vm.$.uid);
        expect(injected.props.flash).toBe(false);
        wrapper.unmount();
    });

    test('scrollRowByRow 开启时始终回退模板路径', async () => {
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                flash: true,
                virtual: true,
                scrollRowByRow: 'scrollbar',
                columns,
                dataSource: makeData(30),
                rowHeight: ROW_HEIGHT,
            },
        });
        await nextTick();
        expect(wrapper.vm.$.setupState.flashEnabled).toBe(false);
        wrapper.unmount();
    });
});
