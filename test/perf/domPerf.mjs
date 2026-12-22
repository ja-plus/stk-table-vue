/**
 * 真实 Chrome DOM 渲染性能基准（CDP Performance metrics + rAF 帧间隔）
 *
 * 与 browserPerf.mjs 的互补：browserPerf 只统计 Vue render 函数次数/耗时；
 * 本脚本测量真实浏览器一帧内的完整成本：Script / Style / Layout / 帧间隔。
 *
 * 运行：node test/perf/domPerf.mjs [--label=baseline]
 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PORT = 5198;
const OUT_DIR = path.resolve(__dirname, 'domPerf-results');
const argLabel = (process.argv.find(a => a.startsWith('--label=')) || '').slice('--label='.length) || 'run';
const forceVueBody = process.argv.includes('--vue-body');
const cpuThrottle = Number((process.argv.find(a => a.startsWith('--cpu=')) || '').slice('--cpu='.length)) || 0;

async function startServer() {
    const server = await createServer({
        root: ROOT,
        configFile: path.resolve(ROOT, 'vite.config.ts'),
        server: { port: PORT, strictPort: true },
        logLevel: 'silent',
    });
    await server.listen();
    return server;
}

function twoFrames(page) {
    return page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const METRICS = ['Timestamp', 'TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount'];

async function readMetrics(cdp) {
    const { metrics } = await cdp.send('Performance.getMetrics');
    const out = {};
    for (const m of metrics) {
        if (METRICS.includes(m.name)) out[m.name] = m.value;
    }
    return out;
}

function diffMetrics(before, after) {
    const out = {};
    for (const k of METRICS) {
        if (k === 'Timestamp') continue;
        out[k] = +((after[k] - before[k]) * 1000).toFixed(1); // 秒 → 毫秒（count 指标后续修正）
    }
    out.LayoutCount = after.LayoutCount - before.LayoutCount;
    out.RecalcStyleCount = after.RecalcStyleCount - before.RecalcStyleCount;
    return out;
}

async function setupPage(page, opts, cdp) {
    await page.evaluate(o => window.__initScenario(o), opts);
    await page.waitForFunction(() => !!document.querySelector('.stk-table'), { timeout: 10000 });
    await twoFrames(page);
    await readMetrics(cdp); // 归零基线
}

/**
 * 用 rAF 循环驱动滚动，每帧 scrollTop/scrollLeft 前进 step px，
 * 记录 rAF 间隔（帧耗时）与 CDP 指标增量。
 */
async function measureScroll(page, cdp, { axis = 'y', frames = 120, step = 30 } = {}) {
    const before = await readMetrics(cdp);
    const frameIntervals = await page.evaluate(
        ({ axis, frames, step }) => {
            return new Promise(resolve => {
                const el = document.querySelector('.stk-table');
                const intervals = [];
                let last = performance.now();
                let n = 0;
                function tick(now) {
                    intervals.push(now - last);
                    last = now;
                    if (axis === 'y') el.scrollTop += step;
                    else el.scrollLeft += step;
                    el.dispatchEvent(new Event('scroll'));
                    if (++n < frames) requestAnimationFrame(tick);
                    else requestAnimationFrame(() => resolve(intervals));
                }
                requestAnimationFrame(tick);
            });
        },
        { axis, frames, step }
    );
    const after = await readMetrics(cdp);
    const sorted = [...frameIntervals].sort((a, b) => a - b);
    const sum = frameIntervals.reduce((a, b) => a + b, 0);
    const pct = p => +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(2);
    return {
        frames,
        avgFrameMs: +(sum / frameIntervals.length).toFixed(2),
        p50: pct(0.5),
        p95: pct(0.95),
        p99: pct(0.99),
        max: +sorted[sorted.length - 1].toFixed(2),
        longFrames: frameIntervals.filter(v => v > 25).length,
        ...diffMetrics(before, after),
    };
}

/** 挂载耗时：从创建 app 到 StkTable 首次渲染完成（两帧） */
async function measureMount(page, cdp, opts) {
    await page.evaluate(o => window.__prepareScenario(o), opts);
    const t = await page.evaluate(async o => {
        const t0 = performance.now();
        window.__initScenario(o);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        return +(performance.now() - t0).toFixed(1);
    }, opts);
    await twoFrames(page);
    return t;
}

/** 实时更新：逐次替换 dataSource（每次改一行），测 rAF 帧间隔 */
async function measureUpdates(page, cdp, { index, updates = 30 } = {}) {
    const before = await readMetrics(cdp);
    const intervals = await page.evaluate(async ({ index, updates }) => {
        return new Promise(resolve => {
            const intervals = [];
            let last = performance.now();
            let i = 0;
            function tick(now) {
                intervals.push(now - last);
                last = now;
                window.__updateOneRow(index).then(() => {
                    if (++i < updates) requestAnimationFrame(tick);
                    else requestAnimationFrame(() => resolve(intervals));
                });
            }
            requestAnimationFrame(tick);
        });
    }, { index, updates });
    const after = await readMetrics(cdp);
    const sorted = [...intervals].sort((a, b) => a - b);
    return {
        updates,
        avgFrameMs: +(intervals.reduce((a, b) => a + b, 0) / intervals.length).toFixed(2),
        p95: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2),
        max: +sorted[sorted.length - 1].toFixed(2),
        ...diffMetrics(before, after),
    };
}

const SCENARIOS = [
    { id: 'scrollY_10k_10col', kind: 'scroll', opts: { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false }, scroll: { axis: 'y', frames: 120, step: 30 } },
    { id: 'scrollY_10k_10col_autoHeight', kind: 'scroll', opts: { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false, autoRowHeight: true }, scroll: { axis: 'y', frames: 120, step: 30 } },
    { id: 'scrollY_10k_30col', kind: 'scroll', opts: { colCount: 30, rowCount: 10000, virtualX: false, fixedLeft: true, fixedRight: true }, scroll: { axis: 'y', frames: 120, step: 30 } },
    { id: 'scrollY_50k_20col_autoHeight', kind: 'scroll', opts: { colCount: 20, rowCount: 50000, virtualX: false, fixedLeft: false, fixedRight: false, autoRowHeight: true }, scroll: { axis: 'y', frames: 120, step: 30, start: 100000 } },
    { id: 'scrollX_virtualX_30col', kind: 'scroll', opts: { colCount: 30, rowCount: 2000, virtualX: true, fixedLeft: true, fixedRight: true }, scroll: { axis: 'x', frames: 120, step: 40 } },
    { id: 'scrollX_virtualX_50col', kind: 'scroll', opts: { colCount: 50, rowCount: 5000, virtualX: true, fixedLeft: true, fixedRight: true }, scroll: { axis: 'x', frames: 120, step: 60 } },
    { id: 'scrollY_10k_50col_virtualX', kind: 'scroll', opts: { colCount: 50, rowCount: 10000, virtualX: true, fixedLeft: true, fixedRight: true }, scroll: { axis: 'y', frames: 120, step: 30 } },
    { id: 'scrollY_10k_10col_customCell', kind: 'scroll', opts: { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false, customCell: true }, scroll: { axis: 'y', frames: 120, step: 30 } },
    { id: 'update_visible_10k', kind: 'update', opts: { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false }, update: { index: 5, updates: 30 } },
    { id: 'update_visible_10k_customCell', kind: 'update', opts: { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false, customCell: true }, update: { index: 5, updates: 30 } },
    { id: 'update_offscreen_10k', kind: 'update', opts: { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false }, update: { index: 9000, updates: 30 } },
    { id: 'update_visible_nonvirtual_500_20col', kind: 'update', opts: { colCount: 20, rowCount: 500, virtualX: false, virtual: false, fixedLeft: false, fixedRight: false }, update: { index: 5, updates: 10 } },
    { id: 'mount_10k_10col', kind: 'mount', opts: { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false } },
    { id: 'mount_50k_10col', kind: 'mount', opts: { colCount: 10, rowCount: 50000, virtualX: false, fixedLeft: false, fixedRight: false } },
    { id: 'mount_nonvirtual_500_20col', kind: 'mount', opts: { colCount: 20, rowCount: 500, virtualX: false, virtual: false, fixedLeft: false, fixedRight: false } },
];

(async () => {
    const server = await startServer();
    const browser = await chromium.launch({
        executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        headless: true,
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    if (cpuThrottle > 0) {
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpuThrottle });
    }

    await page.goto(`http://localhost:${PORT}/test/perf/browser-app/index.html`);
    await page.waitForFunction(() => window.__ready === true, { timeout: 15000 });
    await twoFrames(page);

    const results = {};
    for (const s of SCENARIOS) {
        // 显式 opt-in：DOM 路径需要 domBody:true（且 browser-app 已 registerFeature(useDomBody)）
        s.opts = { ...s.opts, domBody: !forceVueBody };
        process.stdout.write(`Running ${s.id} ... `);
        if (s.kind !== 'mount') await setupPage(page, s.opts, cdp);
        let r;
        if (s.kind === 'scroll') {
            if (s.scroll.start) {
                await page.evaluate(({ axis, start }) => {
                    const el = document.querySelector('.stk-table');
                    if (axis === 'y') el.scrollTop = start;
                    else el.scrollLeft = start;
                    el.dispatchEvent(new Event('scroll'));
                }, s.scroll);
                await twoFrames(page);
            }
            // 预热 20 帧，吸收首次测量
            await measureScroll(page, cdp, { ...s.scroll, frames: 20 });
            await page.evaluate(({ axis, start }) => {
                const el = document.querySelector('.stk-table');
                if (axis === 'y') el.scrollTop = start || 0;
                else el.scrollLeft = start || 0;
                el.dispatchEvent(new Event('scroll'));
            }, s.scroll);
            await twoFrames(page);
            r = await measureScroll(page, cdp, s.scroll);
        } else if (s.kind === 'update') {
            await setupPage(page, s.opts, cdp);
            r = await measureUpdates(page, cdp, s.update);
        } else {
            r = await measureMount(page, cdp, s.opts);
        }
        results[s.id] = r;
        console.log(s.kind === 'mount' ? `${r}ms` : `avg=${r.avgFrameMs}ms p95=${r.p95}ms script=${r.ScriptDuration}ms layout=${r.LayoutDuration}ms style=${r.RecalcStyleDuration}ms`);
    }

    await browser.close();
    await server.close();

    if (!existsSync(OUT_DIR)) mkdirSync(OUT_DIR, { recursive: true });
    const file = path.join(OUT_DIR, `${argLabel}.json`);
    writeFileSync(file, JSON.stringify({ label: argLabel, time: new Date().toISOString(), cpuThrottle, results }, null, 2));
    console.log(`\nSaved: ${file}`);
})();
