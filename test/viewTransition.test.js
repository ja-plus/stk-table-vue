/**
 * @vitest-environment happy-dom
 */
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { StkTable } from '@/StkTable';
import { sanitizeVtIdent } from '@/StkTable/useViewTransition';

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
function installFakeVT() {
    const calls = [];
    document.startViewTransition = vi.fn(opts => {
        const update = typeof opts === 'function' ? opts : opts.update;
        const types = typeof opts === 'function' ? undefined : opts.types;
        let resolveFinished;
        const finished = new Promise(r => (resolveFinished = r));
        const transition = {
            updateCallbackDone: Promise.resolve().then(update),
            ready: Promise.resolve(),
            finished,
            skipTransition: () => resolveFinished(),
        };
        calls.push({ transition, types, resolveFinished });
        return transition;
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

async function flush() {
    for (let i = 0; i < 5; i++) await nextTick();
    await Promise.resolve();
    await Promise.resolve();
    await new Promise(r => setTimeout(r, 0));
}

afterEach(() => {
    delete document.startViewTransition;
    vi.restoreAllMocks();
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

    test('duration=0 视为禁用动画', async () => {
        const stubs = installFlipStubs();
        try {
            const wrapper = mountTable({ viewTransition: { rowExpand: true, duration: 0 } });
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

describe('sanitizeVtIdent', () => {
    test('合法标识原样保留', () => {
        expect(sanitizeVtIdent('stk-table-1')).toBe('stk-table-1');
        expect(sanitizeVtIdent('a_1')).toBe('a_1');
    });
    test('非法字符转下划线并附加哈希', () => {
        const r1 = sanitizeVtIdent('名称 列');
        const r2 = sanitizeVtIdent('123');
        expect(r1).toMatch(/^[a-zA-Z0-9_-]+$/);
        expect(r2).toMatch(/^[a-zA-Z0-9_-]+$/);
        expect(r2).not.toBe(r1);
        expect(sanitizeVtIdent('a.b')).not.toBe(sanitizeVtIdent('a;b'));
    });
    test('undefined/null 安全', () => {
        expect(sanitizeVtIdent(undefined)).toMatch(/^[a-zA-Z0-9_-]+$/);
        expect(sanitizeVtIdent(null)).toMatch(/^[a-zA-Z0-9_-]+$/);
    });
});
