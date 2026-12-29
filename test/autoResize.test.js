/**
 * @vitest-environment happy-dom
 *
 * useAutoResize 防抖定时器清理回归用例。
 */
import { mount } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { afterEach, expect, test, vi } from 'vitest';
import { useAutoResize } from '@/StkTable/useAutoResize';

const originalResizeObserver = window.ResizeObserver;

function mockResizeObserver() {
    let callback = null;
    class MockResizeObserver {
        constructor(cb) {
            callback = cb;
        }
        observe() {}
        disconnect() {}
    }
    window.ResizeObserver = MockResizeObserver;
    return () => callback?.();
}

function mountHost(onResize, autoResize) {
    const Host = defineComponent({
        setup() {
            const el = ref(document.createElement('div'));
            useAutoResize(el, onResize, { virtual: true, virtualX: false, autoResize }, 200);
            return () => h('div');
        },
    });
    return mount(Host);
}

afterEach(() => {
    vi.useRealTimers();
    window.ResizeObserver = originalResizeObserver;
});

test('autoResize 防抖回调在组件卸载后被清理，不再触发', () => {
    vi.useFakeTimers();
    const triggerResize = mockResizeObserver();
    const onResize = vi.fn();
    const autoResize = vi.fn();

    const wrapper = mountHost(onResize, autoResize);
    triggerResize();
    wrapper.unmount();

    vi.advanceTimersByTime(300);
    expect(onResize).not.toHaveBeenCalled();
    expect(autoResize).not.toHaveBeenCalled();
});

test('未卸载时 autoResize 防抖回调仍按原行为执行', () => {
    vi.useFakeTimers();
    const triggerResize = mockResizeObserver();
    const onResize = vi.fn();
    const autoResize = vi.fn();

    const wrapper = mountHost(onResize, autoResize);
    triggerResize();

    vi.advanceTimersByTime(199);
    expect(onResize).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(autoResize).toHaveBeenCalledTimes(1);
    wrapper.unmount();
});
