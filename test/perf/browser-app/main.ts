import { createApp, defineComponent, h, vaporInteropPlugin } from 'vue';
import { StkTable } from '@/StkTable/index';

interface ScenarioOpts {
    colCount: number;
    rowCount: number;
    virtualX: boolean;
    fixedLeft: boolean;
    fixedRight: boolean;
}

declare global {
    interface Window {
        __ready: boolean;
        __renderCount: number;
        __renderTimeTotal: number;
        __initScenario: (opts: ScenarioOpts) => void;
        __hookStkTableRender: () => boolean;
        __getRenderStats: () => { count: number; timeTotal: number };
        __readVirtualWindow: () => string;
    }
}

function buildApp(opts: ScenarioOpts) {
    const cols = Array.from({ length: opts.colCount }, (_, i) => ({
        dataIndex: `col${i}`,
        title: `C${i}`,
        width: 120,
        ...(i === 0 && opts.fixedLeft ? { fixed: 'left' as const } : {}),
        ...(i === opts.colCount - 1 && opts.fixedRight ? { fixed: 'right' as const } : {}),
    }));

    const data = Array.from({ length: opts.rowCount }, (_, i) => ({
        id: i,
        ...Object.fromEntries(Array.from({ length: opts.colCount }, (_, j) => [`col${j}`, `r${i}c${j}`])),
    }));

    const App = defineComponent({
        setup() {
            return () =>
                h(StkTable as any, {
                    rowKey: 'id',
                    virtual: true,
                    virtualX: opts.virtualX,
                    columns: cols,
                    dataSource: data,
                    rowHeight: 28,
                    style: 'height:600px',
                });
        },
    });

    return App;
}

// 初始默认场景（首次加载）
const defaultOpts: ScenarioOpts = {
    colCount: 10,
    rowCount: 10000,
    virtualX: false,
    fixedLeft: false,
    fixedRight: false,
};

let vueApp = createApp(buildApp(defaultOpts));
vueApp.use(vaporInteropPlugin);
vueApp.mount('#app');

// Playwright 通过 window 函数驱动场景
window.__initScenario = (opts: ScenarioOpts) => {
    vueApp.unmount();
    document.getElementById('app')!.innerHTML = '';
    window.__renderCount = 0;
    window.__renderTimeTotal = 0;
    vueApp = createApp(buildApp(opts));
    vueApp.use(vaporInteropPlugin);
    vueApp.mount('#app');
};

/**
 * Hook StkTable 组件实例自身的 render 函数（不是外层 App 的——
 * 滚动引起的重渲染发生在 StkTable 内部），并累计 render 耗时，
 * 用于量化 getTRProps/getTDProps 等 classList 分配优化的帧内收益。
 */
window.__hookStkTableRender = () => {
    const el = document.querySelector('.stk-table') as unknown as Record<string, any> | null;
    const instance = el?.__vueParentComponent;
    if (!instance || typeof instance.render !== 'function') return false;
    // 幂等：重复调用只重置计数，绝不重复包装 render。
    // 否则第二层 wrapper 会包住第一层，计数与耗时都会被翻倍。
    if (!instance.__perfOrigRender) instance.__perfOrigRender = instance.render;
    const orig = instance.__perfOrigRender as (this: unknown, ...args: unknown[]) => unknown;
    window.__renderCount = 0;
    window.__renderTimeTotal = 0;
    instance.render = function (this: unknown, ...args: unknown[]) {
        const t0 = performance.now();
        const out = orig.apply(this, args);
        window.__renderTimeTotal += performance.now() - t0;
        window.__renderCount++;
        return out;
    } as typeof orig;
    return true;
};

window.__getRenderStats = () => ({ count: window.__renderCount, timeTotal: +window.__renderTimeTotal.toFixed(2) });

/**
 * 读出当前横向虚拟窗口（startIndex/endIndex/offsetLeft）作为指纹。
 * 基准用它区分「窗口变化导致的合法重渲染」与「窗口未变却重渲染」——
 * 后者才是 fixedColClassMap 优化要消除的，前者与位移预算有关，不能当作回归。
 */
window.__readVirtualWindow = () => {
    const el = document.querySelector('.stk-table') as unknown as Record<string, any> | null;
    const vs = el?.__vueParentComponent?.setupState?.virtualScrollX;
    const v = vs?.value ?? vs;
    return v ? `${v.startIndex},${v.endIndex},${v.offsetLeft}` : '';
};

window.__ready = true;
