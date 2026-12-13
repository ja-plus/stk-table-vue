/**
 * @vitest-environment happy-dom
 */
import { mount } from '@vue/test-utils';
import { defineComponent, nextTick, ref } from 'vue';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { StkTable } from '@/StkTable';
import { useFlip } from '@/StkTable/useFlip';
import { getTransitionOptions, isThemeTransitionOn } from '@/StkTable/utils/transition';

const columns = [
    { type: 'expand', dataIndex: '', key: 'expand', title: '', width: '40px' },
    { dataIndex: 'name', title: 'Name', width: '200px' },
];
function createDataSource() {
    return [
        { id: 'r1', name: 'a' },
        { id: 'r2', name: 'b' },
        { id: 'r3', name: 'c' },
    ];
}

function mountTable(props = {}) {
    return mount(StkTable, {
        props: {
            rowKey: 'id',
            columns,
            dataSource: createDataSource(),
            ...props,
        },
    });
}

/** 安装可编程的假 startViewTransition（主题动画路径） */
function installFakeVT({ deferUpdate = false, supportsTypes = true } = {}) {
    const calls = [];
    vi.stubGlobal('CSS', { supports: property => !property.startsWith('selector(') || supportsTypes });
    document.startViewTransition = vi.fn(opts => {
        let resolveFinished;
        const finished = new Promise(r => (resolveFinished = r));
        const skipTransition = vi.fn(resolveFinished);
        if (!deferUpdate) void Promise.resolve().then(opts.update);
        calls.push({ ...opts, resolveFinished, skipTransition });
        return { ready: Promise.resolve(), finished, skipTransition };
    });
    return calls;
}

/**
 * 安装 FLIP 桩：
 * - getBoundingClientRect 按 tr[data-row-key] 在 tbody 中的序号返回 y=i*40（真实反映 DOM 顺序变化）
 * - Element.animate 记录调用
 */
function installFlipStubs() {
    const animations = [];
    const origGBCR = Element.prototype.getBoundingClientRect;
    const origAnimate = Element.prototype.animate;
    Element.prototype.getBoundingClientRect = function () {
        if (this.tagName === 'TR' && this.hasAttribute?.('data-row-key')) {
            const tbody = this.closest('tbody');
            const rows = [...(tbody ? tbody.querySelectorAll('tr[data-row-key]') : [])];
            const i = Math.max(0, rows.indexOf(this));
            return { top: i * 40, left: 0, width: 200, height: 40, bottom: i * 40 + 40, right: 200, x: 0, y: i * 40 };
        }
        return origGBCR.call(this);
    };
    Element.prototype.animate = function (keyframes, options) {
        animations.push({ el: this, keyframes, options });
        return { finished: Promise.resolve(), cancel() {}, play() {}, pause() {} };
    };
    return {
        animations,
        restore() {
            Element.prototype.getBoundingClientRect = origGBCR;
            Element.prototype.animate = origAnimate;
        },
    };
}

function mountFlip(props = { viewTransition: true }) {
    return mount(
        defineComponent({
            setup() {
                const root = ref();
                return { root, runFlip: useFlip(props, root) };
            },
            template: `<div ref="root"><div class="stk-table-scroll-container"><table class="stk-table-main">
            <tbody class="stk-tbody-main"><tr data-row-key="1"><td>1</td></tr></tbody>
        </table></div></div>`,
        }),
    );
}

async function flush() {
    for (let i = 0; i < 5; i++) await nextTick();
    await Promise.resolve();
    await Promise.resolve();
    await new Promise(r => setTimeout(r, 0));
}

const originalAnimate = Element.prototype.animate;

afterEach(() => {
    delete document.startViewTransition;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    if (originalAnimate) Element.prototype.animate = originalAnimate;
    else delete Element.prototype.animate;
});

describe('主题切换（纯 CSS 路径）', () => {
    test('props.theme 同步落到根节点 class，不调用 startViewTransition', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ theme: 'light' });
        expect(wrapper.classes()).toContain('light');
        await wrapper.setProps({ theme: 'dark' });
        expect(wrapper.classes()).toContain('dark');
        expect(wrapper.classes()).not.toContain('light');
        await wrapper.setProps({ theme: 'light' });
        expect(wrapper.classes()).toContain('light');
        expect(calls.length).toBe(0);
        wrapper.unmount();
    });

    test('切换主题不写入 view-transition-name 与 <html> 动画参数', async () => {
        installFakeVT();
        const wrapper = mountTable({ viewTransition: true, theme: 'light' });
        await wrapper.setProps({ theme: 'dark' });
        await flush();
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toBe('');
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('');
        expect(document.documentElement.style.getPropertyValue('--stk-vt-easing')).toBe('');
        wrapper.unmount();
    });

    test('stkTheme 提供的值跟随 props.theme', async () => {
        const wrapper = mountTable({ theme: 'light' });
        const provided = () => wrapper.vm.$.provides.stkTheme;
        expect(provided().value).toBe('light');
        await wrapper.setProps({ theme: 'dark' });
        expect(provided().value).toBe('dark');
        wrapper.unmount();
    });
});

describe('FLIP 位移路径（列/行交换、展开收起）', () => {
    test.each([undefined, true, { rowExpand: true }])('viewTransition=%j：展开时新行淡入、下方行位移', async viewTransition => {
        const stubs = installFlipStubs();
        try {
            const wrapper = mountTable(viewTransition === undefined ? {} : { viewTransition });
            await flush();
            wrapper.vm.setRowExpand('r1', true);
            await flush();
            const moved = stubs.animations.filter(a => a.keyframes?.[0]?.transform);
            const faded = stubs.animations.filter(a => a.keyframes?.[0]?.opacity !== void 0);
            // r2/r3 从旧位置滑到新位置：dy = -40px
            expect(moved.length).toBeGreaterThanOrEqual(2);
            expect(moved[0].keyframes[0].transform).toContain('-40px');
            expect(moved[0].options.duration).toBe(250);
            // 新增展开行淡入
            expect(faded.length).toBeGreaterThanOrEqual(1);
            wrapper.unmount();
        } finally {
            stubs.restore();
        }
    });

    test('开关关闭（false / 仅开启其它操作）：展开不调用 animate、也不调用 startViewTransition', async () => {
        const stubs = installFlipStubs();
        const calls = installFakeVT();
        try {
            const wrapper = mountTable({ viewTransition: { colOrderChange: true } });
            await flush();
            wrapper.vm.setRowExpand('r1', true);
            await flush();
            expect(stubs.animations.length).toBe(0);
            expect(calls.length).toBe(0);
            expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        } finally {
            stubs.restore();
        }
    });

    test('环境无 Element.animate：降级为直接更新', async () => {
        const wrapper = mountTable({ viewTransition: { rowExpand: true } });
        await flush();
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        wrapper.unmount();
    });

    test('prefers-reduced-motion 命中：FLIP 与主题过渡均跳过', async () => {
        const stubs = installFlipStubs();
        const calls = installFakeVT();
        const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(q => ({
            matches: String(q).includes('reduce'),
            media: q,
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
        try {
            const wrapper = mountTable({ viewTransition: true });
            await flush();
            wrapper.vm.setRowExpand('r1', true);
            await flush();
            expect(stubs.animations.length).toBe(0);
            expect(matchMediaSpy).toHaveBeenCalled();
            expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
            await wrapper.setProps({ theme: 'dark' });
            await flush();
            expect(calls.length).toBe(0);
        } finally {
            stubs.restore();
        }
    });

    test.each([0, -1, Infinity, NaN])('duration=%s 视为禁用动画', async duration => {
        const stubs = installFlipStubs();
        try {
            const wrapper = mountTable({ viewTransition: { rowExpand: true, duration } });
            await flush();
            wrapper.vm.setRowExpand('r1', true);
            await flush();
            expect(stubs.animations.length).toBe(0);
            expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        } finally {
            stubs.restore();
        }
    });
});

describe('FLIP 边界', () => {
    test.each([
        { sourceIndex: 12, animated: false },
        { sourceIndex: 12, animated: true },
        { sourceIndex: 0, animated: true },
    ])('虚拟滚动后拖行落到目标索引（%j）', async ({ sourceIndex, animated }) => {
        const stubs = installFlipStubs();
        const wrapper = mountTable({
            virtual: true,
            rowHeight: 40,
            columns: [{ type: 'dragRow', dataIndex: 'drag', width: 40 }, columns[1]],
            dataSource: Array.from({ length: 60 }, (_, index) => ({ id: `r${index}`, name: `row-${index}` })),
            viewTransition: { rowOrderChange: animated },
        });
        try {
            Object.defineProperty(wrapper.element, 'clientHeight', { value: 320 });
            const scroll = async top => {
                wrapper.element.scrollTop = top;
                wrapper.vm.initVirtualScrollY();
                await nextTick();
            };
            await scroll(sourceIndex === 0 ? 0 : 400);
            const handle = wrapper.get(`tr[data-row-i="${sourceIndex}"] .drag-row-handle`);
            const dataTransfer = new DataTransfer();
            dataTransfer.setDragImage = vi.fn();
            await handle.trigger('dragstart', { dataTransfer });

            await scroll(400);
            if (sourceIndex === 0) expect(wrapper.find('tr[data-row-key="r0"]').exists()).toBe(false);
            await wrapper.get('tr[data-row-i="15"] td').trigger('drop', { dataTransfer });
            await flush();

            expect(wrapper.emitted('row-order-change')).toEqual([[sourceIndex, 15]]);
            expect(wrapper.vm.getTableData()[15].id).toBe(`r${sourceIndex}`);
            expect(wrapper.find('tr.tr-dragging').exists()).toBe(false);
            const moved = stubs.animations.filter(({ el }) => el.dataset.rowKey === `r${sourceIndex}`);
            expect(moved.map(({ keyframes }) => keyframes[0].transform)).toEqual(
                animated ? [sourceIndex === 0 ? 'translateY(-40px)' : 'translateY(-120px)'] : [],
            );
        } finally {
            wrapper.unmount();
            stubs.restore();
        }
    });

    test.each([1, -1])('跨虚拟窗口拖列时，重现的列按方向入场（%s）', async direction => {
        const wrapper = mountFlip();
        const row = wrapper.get('tr').element;
        row.innerHTML = '<td class="vt-x-left"></td><td data-col-key="visible"></td>';
        const spacer = row.cells[0];
        const visible = row.cells[1];
        const incoming = document.createElement('td');
        incoming.dataset.colKey = 'dragged';
        let left = 100;
        vi.spyOn(spacer, 'getBoundingClientRect').mockImplementation(() => ({ width: left }));
        vi.spyOn(visible, 'getBoundingClientRect').mockImplementation(() => ({ left }));
        vi.spyOn(incoming, 'getBoundingClientRect').mockReturnValue({ width: 80 });
        const animate = vi.fn(() => ({ cancel() {} }));
        Element.prototype.animate = animate;

        wrapper.vm.runFlip(
            'colOrderChange',
            () => {
                left = 60;
                row.append(incoming);
            },
            { key: 'dragged', direction },
        );
        await flush();

        expect(animate.mock.contexts).toEqual([visible, incoming]);
        expect(animate.mock.calls.map(([frames]) => frames[0].transform)).toEqual(['translateX(40px)', `translateX(${-48 * direction}px)`]);
        wrapper.unmount();
    });

    test('连续换行时从当前视觉位置续接，同一批更新只播放一次', async () => {
        const wrapper = mountFlip();
        const row = wrapper.get('tr').element;
        let top = 0;
        let offset = 0;
        vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => ({ top: top + offset }));
        const animate = vi.fn(() => ({
            cancel: () => {
                offset = 0;
            },
        }));
        Element.prototype.animate = animate;

        wrapper.vm.runFlip('rowOrderChange', () => {
            top = 40;
        });
        await flush();
        offset = -20;
        wrapper.vm.runFlip('rowOrderChange', () => {
            void nextTick(() => {
                top = 80;
            });
        });
        wrapper.vm.runFlip('rowOrderChange', () => {
            void nextTick(() => {
                top = 100;
            });
        });
        await flush();

        expect(animate).toHaveBeenCalledTimes(2);
        expect(animate.mock.calls[1][0][0]).toEqual({ transform: 'translateY(-80px)' });
        wrapper.unmount();
    });

    test.each(['before', 'after'])('候选元素在 %s 超过上限时跳过测量和动画', async stage => {
        const wrapper = mountFlip();
        const table = wrapper.get('table').element;
        const row = wrapper.get('tr').element;
        const bounds = vi.spyOn(row, 'getBoundingClientRect');
        const animate = vi.fn();
        Element.prototype.animate = animate;
        const select = table.querySelectorAll.bind(table);
        let overLimit = stage === 'before';
        vi.spyOn(table, 'querySelectorAll').mockImplementation(selector =>
            overLimit && selector.includes('data-row-key') ? Array(4001).fill(row) : select(selector),
        );

        wrapper.vm.runFlip('rowExpand', () => {
            overLimit = true;
        });
        await flush();
        expect(bounds).toHaveBeenCalledTimes(stage === 'before' ? 0 : 1);
        expect(animate).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    test('浏览器拒绝缓动参数时保留数据更新并取消已创建的动画', async () => {
        const wrapper = mountFlip({ viewTransition: { rowExpand: true, easing: 'linear(0, 1)' } });
        vi.stubGlobal('CSS', { supports: () => true });
        const body = wrapper.get('tbody').element;
        const row = wrapper.get('tr').element;
        let top = 0;
        vi.spyOn(row, 'getBoundingClientRect').mockImplementation(() => ({ top }));
        const cancel = vi.fn();
        const animate = vi
            .fn()
            .mockImplementationOnce(() => ({ cancel }))
            .mockImplementationOnce(() => {
                throw new TypeError();
            });
        Element.prototype.animate = animate;

        wrapper.vm.runFlip('rowExpand', () => {
            top = 40;
            const added = row.cloneNode(true);
            added.animate = animate;
            added.dataset.rowKey = '2';
            body.append(added);
        });
        await flush();
        expect(animate).toHaveBeenCalledTimes(2);
        expect(cancel).toHaveBeenCalledOnce();
        expect(body.querySelectorAll('tr')).toHaveLength(2);
        wrapper.unmount();
    });
});

describe('列宽调整 FLIP', () => {
    const resizeColumns = [
        { dataIndex: 'a', title: 'A', width: '100px' },
        { dataIndex: 'b', title: 'B', width: '100px' },
        { dataIndex: 'c', title: 'C', width: '100px' },
    ];
    const resizeData = [{ id: 'r1', a: 'a1', b: 'b1', c: 'c1' }];

    /** 单元格 rect 按当前列宽计算，使列宽变化后右侧单元格的 left 随之改变 */
    function installResizeStubs(getColumns) {
        const animations = [];
        const origGBCR = Element.prototype.getBoundingClientRect;
        const origAnimate = Element.prototype.animate;
        Element.prototype.getBoundingClientRect = function () {
            const key = this.dataset?.colKey;
            if (key && (this.tagName === 'TD' || this.tagName === 'TH')) {
                let left = 0;
                for (const col of getColumns()) {
                    const width = parseFloat(col.width) || 100;
                    if (col.dataIndex === key) {
                        return { left, top: 0, right: left + width, bottom: 30, width, height: 30, x: left, y: 0 };
                    }
                    left += width;
                }
            }
            return origGBCR.call(this);
        };
        Element.prototype.animate = function (keyframes, options) {
            animations.push({ el: this, keyframes, options });
            return { finished: Promise.resolve(), cancel() {}, play() {}, pause() {} };
        };
        return {
            animations,
            restore() {
                Element.prototype.getBoundingClientRect = origGBCR;
                Element.prototype.animate = origAnimate;
            },
        };
    }

    /** 模拟一次完整的列宽拖动：mousedown → mousemove → mouseup */
    async function dragResizer(viewTransition, moveX = 60) {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', columns: resizeColumns, dataSource: resizeData, colResizable: true, viewTransition },
        });
        await flush();
        const stubs = installResizeStubs(() => wrapper.props('columns'));
        try {
            const resizer = wrapper.get('thead th[data-col-key="a"] .table-header-resizer').element;
            resizer.dispatchEvent(Object.assign(new MouseEvent('mousedown', { bubbles: true, cancelable: true }), { clientX: 100, clientY: 10 }));
            window.dispatchEvent(Object.assign(new MouseEvent('mousemove', { bubbles: true }), { clientX: 100 + moveX, clientY: 10 }));
            window.dispatchEvent(Object.assign(new MouseEvent('mouseup', { bubbles: true }), { clientX: 100 + moveX, clientY: 10 }));
            await flush();
            return { animations: stubs.animations, wrapper, emitted: wrapper.emitted('col-resize') };
        } finally {
            stubs.restore();
        }
    }

    test('默认不播放：未配置 colResize 时松手无动画，宽度与事件照常生效', async () => {
        const { animations, wrapper, emitted } = await dragResizer(undefined);
        expect(animations.length).toBe(0);
        expect(emitted).toBeTruthy();
        expect(wrapper.props('columns')[0].width).toBe('160px');
        wrapper.unmount();
    });

    test('viewTransition: true 也不播放列宽动画', async () => {
        const { animations, wrapper } = await dragResizer(true);
        expect(animations.length).toBe(0);
        wrapper.unmount();
    });

    test('显式开启 colResize：松手后被推移的列播放横向位移', async () => {
        const { animations, wrapper, emitted } = await dragResizer({ colResize: true });
        expect(emitted).toBeTruthy();
        const moved = animations.filter(a => a.keyframes?.[0]?.transform);
        expect(moved.length).toBeGreaterThan(0);
        expect(moved[0].keyframes[0].transform).toContain('translateX');
        // 被拖动的列自身 left 不变，不应产生位移
        expect(animations.some(a => a.el.dataset?.colKey === 'a' && a.keyframes?.[0]?.transform)).toBe(false);
        wrapper.unmount();
    });
});

describe('表头列拖动视觉反馈', () => {
    const dragColumns = [
        { dataIndex: 'a', title: 'A', width: '100px' },
        { dataIndex: 'b', title: 'B', width: '100px' },
        { dataIndex: 'c', title: 'C', width: '100px' },
    ];
    const dragData = [{ id: 'r1', a: 'a1', b: 'b1', c: 'c1' }];

    function mountDragTable() {
        return mount(StkTable, {
            props: { rowKey: 'id', columns: dragColumns, dataSource: dragData, headerDrag: true },
        });
    }

    const thOf = (wrapper, key) => wrapper.get(`thead th[data-col-key="${key}"]`).element;
    const tdsOf = (wrapper, key) => [...wrapper.element.querySelectorAll(`tbody td[data-col-key="${key}"]`)];
    const colCells = (wrapper, key) => [thOf(wrapper, key), ...tdsOf(wrapper, key)];
    const dragEvent = (type, th, dt, clientX = 0) =>
        th.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer: dt, clientX }));

    test('拖动中：被拖整列半透明、落点整列高亮', async () => {
        const wrapper = mountDragTable();
        await flush();
        const src = thOf(wrapper, 'a');
        const dst = thOf(wrapper, 'c');
        const dt = new DataTransfer();
        dragEvent('dragstart', src, dt);
        // 表头与该列单元格都带上拖动 class
        expect(colCells(wrapper, 'a').every(el => el.classList.contains('col-dragging'))).toBe(true);
        expect(tdsOf(wrapper, 'a').length).toBeGreaterThan(0);

        dragEvent('dragover', dst, dt);
        expect(colCells(wrapper, 'c').every(el => el.classList.contains('col-dragging-over'))).toBe(true);

        // 落点切换到另一个表头时，旧列的 class 被清除
        const other = thOf(wrapper, 'b');
        dragEvent('dragover', other, dt);
        expect(colCells(wrapper, 'c').some(el => el.classList.contains('col-dragging-over'))).toBe(false);
        expect(colCells(wrapper, 'b').every(el => el.classList.contains('col-dragging-over'))).toBe(true);
        wrapper.unmount();
    });

    test('拖回自身：不显示落点高亮', async () => {
        const wrapper = mountDragTable();
        await flush();
        const src = thOf(wrapper, 'a');
        const dt = new DataTransfer();
        dragEvent('dragstart', src, dt);
        dragEvent('dragover', src, dt);
        expect(colCells(wrapper, 'a').some(el => el.classList.contains('col-dragging-over'))).toBe(false);
        wrapper.unmount();
    });

    test('指针离开表头区域：落点高亮清除', async () => {
        const wrapper = mountDragTable();
        await flush();
        const src = thOf(wrapper, 'a');
        const dst = thOf(wrapper, 'c');
        const thead = wrapper.get('thead').element;
        const dt = new DataTransfer();
        dragEvent('dragstart', src, dt);
        dragEvent('dragover', dst, dt);
        expect(colCells(wrapper, 'c').every(el => el.classList.contains('col-dragging-over'))).toBe(true);

        // 移到表体单元格：relatedTarget 在 thead 之外 → 清除
        const td = wrapper.get('tbody td[data-col-key="b"]').element;
        thead.dispatchEvent(Object.assign(new Event('dragleave', { bubbles: true }), { relatedTarget: td }));
        expect(colCells(wrapper, 'c').some(el => el.classList.contains('col-dragging-over'))).toBe(false);

        // 仍在表头内部移动：不清除
        dragEvent('dragover', dst, dt);
        thead.dispatchEvent(Object.assign(new Event('dragleave', { bubbles: true }), { relatedTarget: thOf(wrapper, 'b') }));
        expect(colCells(wrapper, 'c').every(el => el.classList.contains('col-dragging-over'))).toBe(true);

        // 移出表格：relatedTarget 为 null → 清除
        thead.dispatchEvent(Object.assign(new Event('dragleave', { bubbles: true }), { relatedTarget: null }));
        expect(colCells(wrapper, 'c').some(el => el.classList.contains('col-dragging-over'))).toBe(false);
        wrapper.unmount();
    });

    test('悬停到不可拖拽的表头：落点高亮清除', async () => {
        const wrapper = mount(StkTable, {
            props: { rowKey: 'id', columns: dragColumns, dataSource: dragData, headerDrag: { disabled: col => col.dataIndex === 'b' } },
        });
        await flush();
        const src = thOf(wrapper, 'a');
        const dst = thOf(wrapper, 'c');
        const dt = new DataTransfer();
        dragEvent('dragstart', src, dt);
        dragEvent('dragover', dst, dt);
        expect(colCells(wrapper, 'c').every(el => el.classList.contains('col-dragging-over'))).toBe(true);

        const locked = thOf(wrapper, 'b');
        expect(locked.getAttribute('draggable')).not.toBe('true');
        dragEvent('dragover', locked, dt);
        expect(colCells(wrapper, 'c').some(el => el.classList.contains('col-dragging-over'))).toBe(false);
        expect(colCells(wrapper, 'b').some(el => el.classList.contains('col-dragging-over'))).toBe(false);
        wrapper.unmount();
    });

    test('拖动影像为整列（表头 + 可视单元格），结束后移除', async () => {
        const wrapper = mountDragTable();
        await flush();
        const src = thOf(wrapper, 'a');
        const tds = tdsOf(wrapper, 'a');
        expect(tds.length).toBeGreaterThan(0);
        const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
        const root = wrapper.element;
        root.getBoundingClientRect = () => rect(0, 0, 400, 200);
        src.getBoundingClientRect = () => rect(0, 0, 100, 30);
        tds.forEach((td, i) => {
            td.getBoundingClientRect = () => rect(0, 30 + i * 30, 100, 30);
        });

        const dt = new DataTransfer();
        dt.setDragImage = vi.fn();
        dragEvent('dragstart', src, dt);

        const ghost = root.querySelector('.stk-drag-ghost');
        expect(ghost).toBeTruthy();
        expect(ghost.children.length).toBe(1 + tds.length);
        expect(dt.setDragImage).toHaveBeenCalledOnce();
        expect(dt.setDragImage.mock.calls[0][0]).toBe(ghost);

        dragEvent('dragend', src, dt);
        expect(root.querySelector('.stk-drag-ghost')).toBeNull();
        wrapper.unmount();
    });

    test.each([
        ['dragend', false],
        ['drop', true],
    ])('%s 后清除所有拖动 class', async (endEvent, isDrop) => {
        const wrapper = mountDragTable();
        await flush();
        const src = thOf(wrapper, 'a');
        const dst = thOf(wrapper, 'c');
        const dt = new DataTransfer();
        dragEvent('dragstart', src, dt);
        dragEvent('dragover', dst, dt);
        expect(colCells(wrapper, 'c').every(el => el.classList.contains('col-dragging-over'))).toBe(true);

        if (isDrop) {
            dt.setData('text/plain', 'a');
            dragEvent('drop', dst, dt);
        } else {
            dragEvent('dragend', src, dt);
        }
        for (const key of ['a', 'c']) {
            for (const el of colCells(wrapper, key)) {
                expect(el.classList.contains('col-dragging')).toBe(false);
                expect(el.classList.contains('col-dragging-over')).toBe(false);
            }
        }
        wrapper.unmount();
    });
});

describe('行拖拽影像', () => {
    test('行拖拽影像按可视区裁剪（列数多时不整行抓取）', async () => {
        const wideColumns = Array.from({ length: 20 }, (_, i) => ({ dataIndex: 'c' + i, title: 'C' + i, width: '100px' }));
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                columns: [{ type: 'dragRow', dataIndex: '', key: 'drag', title: '', width: '40px' }, ...wideColumns],
                dataSource: [{ id: 'r1', ...Object.fromEntries(wideColumns.map(c => [c.dataIndex, c.dataIndex + '1'])) }],
            },
        });
        await flush();
        const tr = wrapper.get('tbody tr[data-row-key="r1"]').element;
        const tds = [...tr.querySelectorAll('td')];
        expect(tds.length).toBeGreaterThan(5);
        const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });
        const root = wrapper.element;
        // 表格盒子很宽，但视口只到 300px：只有前几列应进入影像
        root.getBoundingClientRect = () => rect(0, 0, 2100, 200);
        const viewport = { clientHeight: 800, clientWidth: 300 };
        const restore = ['clientHeight', 'clientWidth'].map(key => {
            const original = Object.getOwnPropertyDescriptor(document.documentElement, key);
            Object.defineProperty(document.documentElement, key, { configurable: true, get: () => viewport[key] });
            return () => (original ? Object.defineProperty(document.documentElement, key, original) : delete document.documentElement[key]);
        });
        tds.forEach((td, i) => {
            td.getBoundingClientRect = () => rect(i * 100, 0, 100, 30);
        });

        const dt = new DataTransfer();
        dt.setDragImage = vi.fn();
        const handle = wrapper.get('tbody tr[data-row-key="r1"] .drag-row-handle').element;
        handle.dispatchEvent(Object.assign(new Event('dragstart', { bubbles: true, cancelable: true }), { dataTransfer: dt, clientX: 10, clientY: 15 }));

        const ghost = root.querySelector('.stk-drag-ghost');
        expect(ghost).toBeTruthy();
        // 视口 300px → 只有 x < 300 的单元格（每列 100px，共 3 个）进入影像
        expect(ghost.children.length).toBe(3);
        expect(dt.setDragImage).toHaveBeenCalledOnce();

        tr.dispatchEvent(new Event('dragend', { bubbles: true }));
        expect(root.querySelector('.stk-drag-ghost')).toBeNull();
        restore.forEach(fn => fn());
        wrapper.unmount();
    });
});

describe('viewTransition 默认值与配置语义', () => {
    const defaultOn = ['colOrderChange', 'rowOrderChange', 'rowExpand'];
    const allKinds = [...defaultOn, 'colResize'];

    test('true（组件默认值）：三个开关开启，colResize 关闭', () => {
        for (const kind of defaultOn) expect(getTransitionOptions(true, kind)).toBeTruthy();
        expect(getTransitionOptions(true, 'colResize')).toBeUndefined();
    });

    test('false：全部关闭', () => {
        for (const kind of allKinds) expect(getTransitionOptions(false, kind)).toBeUndefined();
    });

    test('配置对象是白名单：未列出的项关闭', () => {
        expect(getTransitionOptions({ colOrderChange: true }, 'colOrderChange')).toBeTruthy();
        expect(getTransitionOptions({ colOrderChange: true }, 'rowOrderChange')).toBeUndefined();
        expect(getTransitionOptions({ colOrderChange: true }, 'rowExpand')).toBeUndefined();
        expect(getTransitionOptions({ colOrderChange: false }, 'colOrderChange')).toBeUndefined();
    });

    test('colResize 仅显式 true 时开启', () => {
        expect(getTransitionOptions({ colResize: true }, 'colResize')).toBeTruthy();
        expect(getTransitionOptions({ colResize: false }, 'colResize')).toBeUndefined();
    });

    test('主题开关：未配置 / true 开启，false 关闭，对象需显式 theme: true', () => {
        expect(isThemeTransitionOn(undefined)).toBe(true);
        expect(isThemeTransitionOn(true)).toBe(true);
        expect(isThemeTransitionOn(false)).toBe(false);
        expect(isThemeTransitionOn({ theme: true })).toBe(true);
        expect(isThemeTransitionOn({ theme: false })).toBe(false);
        expect(isThemeTransitionOn({ colResize: true })).toBe(false);
    });

    test.each([
        [undefined, ''],
        [true, ''],
        [{ theme: true }, ''],
        [false, '0s'],
        [{ theme: false }, '0s'],
        [{ colResize: true }, '0s'],
    ])('viewTransition=%j 时根节点 --stk-theme-duration 为 %j', async (viewTransition, expected) => {
        const wrapper = mountTable(viewTransition === undefined ? {} : { viewTransition });
        await flush();
        expect(wrapper.element.style.getPropertyValue('--stk-theme-duration')).toBe(expected);
        wrapper.unmount();
    });

    test('组件未配置 prop 时等同 true：展开有动画', async () => {
        const stubs = installFlipStubs();
        try {
            const wrapper = mountTable();
            await flush();
            wrapper.vm.setRowExpand('r1', true);
            await flush();
            expect(stubs.animations.length).toBeGreaterThan(0);
            wrapper.unmount();
        } finally {
            stubs.restore();
        }
    });

    test('组件传 { colResize: true } 时白名单生效：展开无动画', async () => {
        const stubs = installFlipStubs();
        try {
            const wrapper = mountTable({ viewTransition: { colResize: true } });
            await flush();
            wrapper.vm.setRowExpand('r1', true);
            await flush();
            expect(stubs.animations.length).toBe(0);
            wrapper.unmount();
        } finally {
            stubs.restore();
        }
    });
});
