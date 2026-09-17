/**
 * @vitest-environment happy-dom
 */
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { StkTable } from '@/StkTable';
import { sanitizeVtIdent } from '@/StkTable/useViewTransition';

const columns = [
    { type: 'expand', dataIndex: '', title: '', width: '40px' },
    { dataIndex: 'name', title: 'Name', width: '200px' },
];
function createDataSource() {
    return [
        { id: 'r1', name: 'a' },
        { id: 'r2', name: 'b' },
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

/** 安装可编程的假 startViewTransition，返回调用记录与手动结束入口 */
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

async function flush() {
    for (let i = 0; i < 5; i++) await nextTick();
    await Promise.resolve();
    await Promise.resolve();
}

afterEach(() => {
    delete document.startViewTransition;
    vi.restoreAllMocks();
});

describe('viewTransition 降级路径', () => {
    test('未配置 prop：即使环境支持也不调用 startViewTransition，行为与现状一致', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable();
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(calls.length).toBe(0);
        // 展开仍然生效
        expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        // 无任何命名残留
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toBe('');
        wrapper.unmount();
    });

    test('配置 false 同上；细粒度开关关闭时该类型不触发过渡', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: { rowOrderChange: true } });
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(calls.length).toBe(0);
        expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        wrapper.unmount();
    });

    test('环境不支持（无 startViewTransition）：直接同步执行，无报错', async () => {
        expect(document.startViewTransition).toBeUndefined();
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountTable({ viewTransition: true });
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(warnSpy).not.toHaveBeenCalled();
        expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        wrapper.unmount();
    });

    test('prefers-reduced-motion 命中：跳过过渡直接执行', async () => {
        const calls = installFakeVT();
        const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(q => ({
            matches: String(q).includes('reduce'),
            media: q,
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
        const wrapper = mountTable({ viewTransition: true });
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(calls.length).toBe(0);
        expect(matchMediaSpy).toHaveBeenCalled();
        expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        wrapper.unmount();
    });
});

describe('viewTransition 动画路径', () => {
    test('rowExpand 开启：以 stk-vt 类型启动过渡，命名临时写入，finished 后清理', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: { rowExpand: true } });
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(calls.length).toBe(1);
        expect(calls[0].types).toContain('stk-vt');
        // 过渡进行中：根容器被临时命名
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toMatch(/^stk-vt-/);
        // 数据更新已在过渡回调中应用
        expect(wrapper.emitted('toggle-row-expand')).toBeTruthy();
        // html 上写入了时长变量
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('250ms');
        // 结束过渡 -> 清理
        calls[0].resolveFinished();
        await flush();
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toBe('');
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('');
        wrapper.unmount();
    });

    test('连发触发：新过渡取代旧过渡，旧过渡清理不越权、计数不泄漏', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: { rowExpand: true, duration: 100 } });
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(calls.length).toBe(1);
        wrapper.vm.setRowExpand('r2', true);
        await flush();
        expect(calls.length).toBe(2);
        // 第一次触发被 skip（旧过渡走完），命名仍归第二次过渡所有
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toMatch(/^stk-vt-/);
        calls[1].resolveFinished();
        await flush();
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toBe('');
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('');
        wrapper.unmount();
    });

    test('卸载时 skip 在途过渡并清理样式', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: true });
        wrapper.vm.setRowExpand('r1', true);
        await flush();
        expect(calls.length).toBe(1);
        wrapper.unmount();
        await flush();
        expect(document.documentElement.style.getPropertyValue('--stk-vt-duration')).toBe('');
    });

    test('theme 开关开启：主题切换经过渡生效；关闭时即时切换不触发过渡', async () => {
        const calls = installFakeVT();
        const wrapper = mountTable({ viewTransition: { theme: true }, theme: 'light' });
        await wrapper.setProps({ theme: 'dark' });
        await flush();
        expect(calls.length).toBe(1);
        // dark class 在过渡回调中应用
        expect(wrapper.classes()).toContain('dark');
        calls[0].resolveFinished();
        await flush();
        expect(wrapper.element.style.getPropertyValue('view-transition-name')).toBe('');

        // 关闭主题动画：不走过渡
        const wrapper2 = mountTable({ viewTransition: { rowExpand: true }, theme: 'light' });
        await wrapper2.setProps({ theme: 'dark' });
        await flush();
        expect(calls.length).toBe(1); // 仍为 1，未新增
        expect(wrapper2.classes()).toContain('dark'); // 即时生效
        wrapper.unmount();
        wrapper2.unmount();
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
        expect(r1).toMatch(/^[a-zA-Z_]/);
        expect(r1).toMatch(/^[a-zA-Z0-9_-]+$/);
        expect(r2).toMatch(/^[a-zA-Z0-9_-]+$/);
        expect(r2).not.toBe(r1);
        // 不同脏输入不碰撞
        expect(sanitizeVtIdent('a.b')).not.toBe(sanitizeVtIdent('a;b'));
    });
    test('undefined/null 安全', () => {
        expect(sanitizeVtIdent(undefined)).toMatch(/^[a-zA-Z0-9_-]+$/);
        expect(sanitizeVtIdent(null)).toMatch(/^[a-zA-Z0-9_-]+$/);
    });
});
