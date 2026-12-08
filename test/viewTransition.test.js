/**
 * @vitest-environment happy-dom
 */
import { mount } from '@vue/test-utils';
import { defineComponent, nextTick, ref } from 'vue';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { StkTable } from '@/StkTable';
import { useFlip } from '@/StkTable/useFlip';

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

describe('viewTransition 主题（View Transition 路径）', () => {
    test('未配置 prop：不调用 startViewTransition', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable();
        await wrapper.setProps({ theme: 'dark' });
        await flush();
        expect(calls.length).toBe(0);
        expect(wrapper.classes()).toContain('dark');
        wrapper.unmount();
    });

    test('环境不支持：主题直接切换，无报错', async () => {
        expect(document.startViewTransition).toBeUndefined();
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountTable({ viewTransition: true });
        await wrapper.setProps({ theme: 'dark' });
        await flush();
        expect(warnSpy).not.toHaveBeenCalled();
        expect(wrapper.classes()).toContain('dark');
        wrapper.unmount();
    });

    test('theme 开关开启：启动过渡（stk-vt 类型），过渡中主题才落地，结束后清理', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: { theme: true }, theme: 'light' });
        await wrapper.setProps({ theme: 'dark' });
        await flush();
        expect(calls.length).toBe(1);
        expect(calls[0].types).toContain('stk-vt');
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toMatch(/^stk-vt-/);
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('250ms');
        calls[0].resolveFinished();
        await flush();
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toBe('');
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('');
        expect(wrapper.classes()).toContain('dark');
        wrapper.unmount();
    });

    test('theme 开关关闭：即时切换且不走过渡', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: { rowExpand: true }, theme: 'light' });
        await wrapper.setProps({ theme: 'dark' });
        await flush();
        expect(calls.length).toBe(0);
        expect(wrapper.classes()).toContain('dark');
        wrapper.unmount();
    });

    test('只有旧版 View Transition API，直接切换主题', async () => {
        const calls = installFakeVT({ supportsTypes: false });
        const wrapper = mountTable({ viewTransition: true });
        await wrapper.setProps({ theme: 'dark' });
        await nextTick();
        expect(wrapper.classes()).toContain('dark');
        expect(calls).toHaveLength(0);
        wrapper.unmount();
    });

    test('关闭主题动画时，延迟的旧回调不能覆盖最新主题', async () => {
        const calls = installFakeVT({ deferUpdate: true });
        const wrapper = mountTable({ viewTransition: true });
        await wrapper.setProps({ theme: 'dark' });
        expect(calls).toHaveLength(1);
        await wrapper.setProps({ viewTransition: false });
        expect(wrapper.classes()).toContain('dark');
        await wrapper.setProps({ theme: 'light' });
        await calls[0].update();
        expect(wrapper.classes()).toContain('light');
        expect(calls[0].skipTransition).toHaveBeenCalledOnce();
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toBe('');
        wrapper.unmount();
    });

    test('卸载时 skip 在途过渡并清理', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: true });
        await wrapper.setProps({ theme: 'dark' });
        await flush();
        expect(calls.length).toBe(1);
        wrapper.unmount();
        await flush();
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('');
    });
});

describe('FLIP 位移路径（列/行交换、展开收起）', () => {
    test.each([true, { rowExpand: true }])('viewTransition=%j：展开时新行淡入、下方行位移', async viewTransition => {
        const stubs = installFlipStubs();
        try {
            const wrapper = mountTable({ viewTransition });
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

    test('开关关闭 / 未配置：展开不调用 animate、也不调用 startViewTransition', async () => {
        const stubs = installFlipStubs();
        const calls = installFakeVT();
        try {
            const wrapper = mountTable({ viewTransition: { theme: true } });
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

    test('prefers-reduced-motion 命中：FLIP 与 VT 均跳过', async () => {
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
