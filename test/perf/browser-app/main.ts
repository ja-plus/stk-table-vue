import { createApp, defineComponent, h, nextTick, shallowRef } from 'vue';
import { StkTable, registerFeature, useFlash } from '@/StkTable/index';

registerFeature(useFlash);

interface ScenarioOpts {
    colCount: number;
    rowCount: number;
    virtual?: boolean;
    virtualX: boolean;
    fixedLeft: boolean;
    fixedRight: boolean;
    scrollbar?: boolean;
    autoRowHeight?: boolean;
    fixedMode?: boolean;
    customCell?: boolean;
    statefulCell?: boolean;
    merge?: boolean;
    stripe?: boolean;
    flash?: boolean;
}

/** 简单的自定义单元格组件：用于 baseline 自定义单元格滚动/更新场景 */
const SimpleCell = defineComponent({
    props: ['row', 'col', 'cellValue'],
    setup(props) {
        return () => h('div', { class: 'table-cell-wrapper' }, props.cellValue != null ? String(props.cellValue) : '');
    },
});

// 仅等价性测试使用，点击计数用于检查换窗后保留单元格的实例状态。
const CounterCell = defineComponent({
    props: ['cellValue'],
    setup(props) {
        const clicks = shallowRef(0);
        return () => h('button', { onClick: () => clicks.value++ }, `${props.cellValue}:${clicks.value}`);
    },
});

declare global {
    interface Window {
        __ready: boolean;
        __renderCount: number;
        __renderTimeTotal: number;
        __initScenario: (opts: ScenarioOpts) => void;
        __prepareScenario: (opts: ScenarioOpts) => void;
        __hookStkTableRender: () => boolean;
        __getRenderStats: () => { count: number; timeTotal: number };
        __readVirtualWindow: () => string;
        __updateOneRow: (index: number) => Promise<void>;
        __setFlash: (enabled: boolean) => void;
    }
}

const scenarioCache = new Map<string, { cols: any[]; data: any[] }>();

function prepareScenario(opts: ScenarioOpts) {
    const key = JSON.stringify(opts);
    const cached = scenarioCache.get(key);
    if (cached) return cached;
    const cols = Array.from({ length: opts.colCount }, (_, i) => ({
        dataIndex: `col${i}`,
        title: `C${i}`,
        width: 120,
        ...(i === 0 && opts.fixedLeft ? { fixed: 'left' as const } : {}),
        ...(i === opts.colCount - 1 && opts.fixedRight ? { fixed: 'right' as const } : {}),
        ...(opts.customCell ? { customCell: SimpleCell } : {}),
        ...(opts.statefulCell && i === 0 ? { customCell: CounterCell } : {}),
        ...(opts.merge && i === 2 ? { mergeCells: ({ row }: { row: { id: number } }) => row.id % 2 ? undefined : { colspan: 24 } } : {}),
    }));

    const data = Array.from({ length: opts.rowCount }, (_, i) => {
        const cells: Record<string, string> = {};
        for (let j = 0; j < opts.colCount; j++) {
            // autoRowHeight 场景用长度不同的文本撑出不同行高，覆盖实测行高路径
            cells[`col${j}`] = opts.autoRowHeight
                ? Array.from({ length: (i % 4) + 1 }, () => `r${i}c${j}`).join(' ')
                : `r${i}c${j}`;
        }
        return { id: i, ...cells };
    });
    const entry = { cols, data };
    scenarioCache.set(key, entry);
    return entry;
}

function buildApp(opts: ScenarioOpts) {
    const { cols, data } = prepareScenario(opts);

    // 实时更新场景：用 shallowRef 持有数据源，替换数组引用模拟业务侧 dataSource = [...]
    const dataSource = shallowRef(data);
    const flash = shallowRef(opts.flash === true);
    window.__setFlash = enabled => { flash.value = enabled; };
    window.__updateOneRow = async (index: number) => {
        const current = dataSource.value;
        if (index < 0 || index >= current.length) return;
        const next = current.slice();
        const row = next[index] as Record<string, any>;
        next[index] = { ...row, col0: `${row.col0}!` };
        dataSource.value = next;
        await nextTick();
    };

    const App = defineComponent({
        setup() {
            return () =>
                h(StkTable as any, {
                    rowKey: 'id',
                    virtual: (opts as any).virtual ?? true,
                    virtualX: opts.virtualX,
                    scrollbar: opts.scrollbar ?? false,
                    autoRowHeight: opts.autoRowHeight ?? false,
                    fixedMode: opts.fixedMode ?? false,
                    flash: flash.value,
                    stripe: opts.stripe ?? false,
                    columns: cols,
                    dataSource: dataSource.value,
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
vueApp.mount('#app');

// Playwright 通过 window 函数驱动场景
window.__prepareScenario = (opts: ScenarioOpts) => {
    prepareScenario(opts);
};
window.__initScenario = (opts: ScenarioOpts) => {
    vueApp.unmount();
    document.getElementById('app')!.innerHTML = '';
    window.__renderCount = 0;
    window.__renderTimeTotal = 0;
    vueApp = createApp(buildApp(opts));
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
 * 读出当前横向/纵向虚拟窗口作为指纹。
 * 基准用它区分「窗口变化导致的合法重渲染」与「窗口未变却重渲染」——
 * 后者才是各项 no-op 滚动帧优化要消除的，前者与位移预算有关，不能当作回归。
 */
window.__readVirtualWindow = () => {
    const el = document.querySelector('.stk-table') as unknown as Record<string, any> | null;
    const state = el?.__vueParentComponent?.setupState;
    const read = (key: string) => {
        const target = state?.[key];
        const v = target?.value ?? target;
        return v ? `${v.startIndex},${v.endIndex},${v.offsetLeft ?? v.offsetTop}` : '';
    };
    return `${read('virtualScrollX')}|${read('virtualScroll')}`;
};

window.__ready = true;
