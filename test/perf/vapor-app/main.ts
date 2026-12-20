import { createApp, defineComponent, h, nextTick, reactive, vaporInteropPlugin } from 'vue';
import { StkTable } from '@/StkTable/index';

interface ScenarioOpts {
    colCount: number;
    rowCount: number;
    virtual?: boolean;
    virtualX?: boolean;
    fixedLeft?: boolean;
    fixedRight?: boolean;
    mergeCells?: boolean;
    multiHeader?: boolean;
}

declare global {
    interface Window {
        __ready: boolean;
        __mount: (opts: ScenarioOpts) => Promise<number>;
        __scroll: (axis: 'x' | 'y', frames: number, step: number) => Promise<{ ms: number; mutations: number }>;
        __updateCells: (rounds: number, rowsPerRound: number) => Promise<{ ms: number; mutations: number }>;
        __stats: () => { nodes: number; rows: number };
        __resetMutations: () => void;
    }
}

let vueApp: ReturnType<typeof createApp> | null = null;
let mutationCount = 0;
let observer: MutationObserver | null = null;
let dataRef: Record<string, any>[] = [];

const realRAF = window.requestAnimationFrame.bind(window);
const twoFrames = () => new Promise<void>(r => realRAF(() => realRAF(() => r())));

function ensureObserver() {
    if (observer) return;
    observer = new MutationObserver(list => {
        mutationCount += list.length;
    });
    observer.observe(document.getElementById('app')!, {
        childList: true,
        subtree: true,
        attributes: true,
        characterData: true,
    });
}

function buildApp(opts: ScenarioOpts) {
    const leafCols = Array.from({ length: opts.colCount }, (_, i) => ({
        dataIndex: `col${i}`,
        title: `C${i}`,
        width: 120,
        ...(i === 0 && opts.fixedLeft ? { fixed: 'left' as const } : {}),
        ...(i === opts.colCount - 1 && opts.fixedRight ? { fixed: 'right' as const } : {}),
        ...(opts.mergeCells && i === 0
            ? { mergeCells: ({ rowIndex }: { rowIndex: number }) => (rowIndex % 2 === 0 ? { rowspan: 2 } : undefined) }
            : {}),
    }));

    const cols = opts.multiHeader
        ? [
              {
                  title: 'GroupA',
                  children: leafCols.filter((_, i) => i % 2 === 0),
              },
              {
                  title: 'GroupB',
                  children: leafCols.filter((_, i) => i % 2 === 1),
              },
          ]
        : leafCols;

    const data = reactive(
        Array.from({ length: opts.rowCount }, (_, i) => {
            const row: Record<string, any> = { id: i };
            for (let j = 0; j < opts.colCount; j++) row[`col${j}`] = `r${i}c${j}`;
            return row;
        }),
    );
    dataRef = data;

    return defineComponent({
        setup() {
            return () =>
                h(StkTable as any, {
                    rowKey: 'id',
                    virtual: opts.virtual !== false,
                    virtualX: !!opts.virtualX,
                    columns: cols,
                    dataSource: data,
                    rowHeight: 28,
                    style: 'height:600px',
                });
        },
    });
}

window.__mount = async (opts: ScenarioOpts) => {
    if (vueApp) {
        vueApp.unmount();
        vueApp = null;
    }
    const container = document.getElementById('app')!;
    container.innerHTML = '';
    mutationCount = 0;
    ensureObserver();

    const app = createApp(buildApp(opts));
    app.use(vaporInteropPlugin);
    const t0 = performance.now();
    app.mount(container);
    const dt = performance.now() - t0;
    vueApp = app;
    await nextTick();
    await twoFrames();
    mutationCount = 0;
    return dt;
};

window.__resetMutations = () => {
    mutationCount = 0;
};

/**
 * 同步驱动 rAF：把 StkTable 滚动回调内的 requestAnimationFrame 改为同步执行，
 * 再 await nextTick() 结算 Vue 调度，从而测到「滚动 → 虚拟窗口更新 → 响应式 patch」的纯 JS 耗时，
 * 排除 vsync（rAF 固定 16.7ms/33ms）噪声。同时记录 DOM mutation 数。
 */
window.__scroll = async (axis, frames, step) => {
    const el = document.querySelector('.stk-table') as HTMLElement;
    const orig = window.requestAnimationFrame;
    window.requestAnimationFrame = ((cb: FrameRequestCallback) => {
        cb(performance.now());
        return 0;
    }) as typeof window.requestAnimationFrame;
    try {
        const t0 = performance.now();
        for (let i = 0; i < frames; i++) {
            if (axis === 'y') el.scrollTop += step;
            else el.scrollLeft += step;
            el.dispatchEvent(new Event('scroll'));
            await nextTick();
        }
        const ms = performance.now() - t0;
        await Promise.resolve();
        return { ms, mutations: mutationCount };
    } finally {
        window.requestAnimationFrame = orig;
    }
};

/** 实时数据更新：每轮改 rowsPerRound 行单元格，测响应式 patch 耗时 */
window.__updateCells = async (rounds, rowsPerRound) => {
    const t0 = performance.now();
    for (let r = 0; r < rounds; r++) {
        for (let i = 0; i < rowsPerRound; i++) {
            const row = dataRef[i];
            if (row) row.col0 = `u${r}_${i}`;
        }
        await nextTick();
    }
    const ms = performance.now() - t0;
    await Promise.resolve();
    return { ms, mutations: mutationCount };
};

window.__stats = () => ({
    nodes: document.querySelectorAll('#app *').length,
    rows: document.querySelectorAll('tbody > tr[data-row-key]').length,
});

window.__ready = true;
