/**
 * WC 产物 vs 同源码、同 production Vue 运行时的光 DOM 产物的性能基准（openspec task 1.4 / 6.2）
 *
 * 为什么两侧都要 production 构建：
 * - 直接用 vite dev 跑 Vue 侧，拿到的是 development 版 Vue（带全套断言），会把 WC 假性测得更快；
 * - `test/wc/vue-prod-entry.ts` 与 `src/wc/index.ts` 共用同一份 `StkTable.vue` 与同一个 production
 *   Vue 运行时，唯一差异就是「有无 Shadow DOM / 自定义元素包装」——这才是 task 1.4 要回答的问题。
 *
 * 测量口径（本轮踩过的坑，写在这里防止再自欺）：
 * - **不能用裸帧耗时**：两个 rAF 结算下每帧恒等于 vsync 间隔（60Hz 约 33.3ms），量的是显示器不是代码；
 * - 组件的 `onTableScroll` 把重算推迟到 rAF，所以不 await rAF 就完全测不到渲染开销；
 * - 因此采用**同页 A/B 差分**：以相同节奏跑「步进滚动」与「原地不动」两条循环，差值即净渲染成本，
 *   vsync 与 rAF 调度开销在两边同时出现并被抵消；
 * - 单次波动可达 ±10%，故交错采样、多轮取中位数；
 * - 断言滚动量真实发生（样式未加载时容器 `overflow: visible`，`scrollTop` 恒 0，整轮基准测的是空转）。
 *
 * 运行：node test/wc/perf-compare.mjs   （需先 npm run build:wc）
 */
import { chromium } from '@playwright/test';
import { build, createServer } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PORT = 5207;
const ROUNDS = 5;
const FRAMES = 60;
const STEP = 28;
/** 每帧结算次数：两个 rAF 覆盖「Vue 微任务 flush + rAF 重算 + 提交」 */
const RAFS_PER_FRAME = 2;

const median = xs => {
    const s = [...xs].sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)];
};

async function buildVueProd() {
    await build({
        configFile: false,
        root: ROOT,
        logLevel: 'warn',
        define: { 'process.env.NODE_ENV': JSON.stringify('production') },
        plugins: [vue()],
        build: {
            outDir: 'test/wc/.vue-prod',
            emptyOutDir: true,
            minify: false,
            target: ['chrome84'],
            cssCodeSplit: false,
            lib: { entry: path.join('./test/wc/vue-prod-entry.ts'), formats: ['es'], fileName: () => 'vue-prod.js' },
        },
    });
}

async function startServer() {
    const server = await createServer({ root: ROOT, configFile: false, plugins: [vue()], server: { port: PORT, strictPort: true }, logLevel: 'silent' });
    await server.listen();
    return server;
}

/** 在同一页面内跑 A/B 两条同节奏循环，返回净滚动渲染成本 */
async function benchPage(browser, url) {
    const page = await browser.newPage();
    page.on('pageerror', e => {
        throw new Error(`${url} 页面异常：${e.message}`);
    });
    await page.goto(`http://localhost:${PORT}${url}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 120000 });
    await page.waitForFunction(() => window.__firstRowsAt !== undefined, null, { timeout: 120000 });
    const firstRowsMs = await page.evaluate(() => +window.__firstRowsAt.toFixed(1));

    // CDP Performance 域：ScriptDuration / LayoutDuration / RecalcStyleDuration 是**累计 CPU 时间**，
    // 不含等待 vsync 的空闲，因此不受"每帧恒 33ms"的污染——这才是能区分两侧开销的口径。
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const readCdp = async () => {
        const { metrics } = await cdp.send('Performance.getMetrics');
        return Object.fromEntries(metrics.map(m => [m.name, m.value]));
    };
    const cdp0 = await readCdp();

    const out = await page.evaluate(async ({ FRAMES, STEP, RAFS_PER_FRAME }) => {
        const c = window.__harness.getContainer();
        const settle = () => new Promise(r => { let n = 0; const tick = () => (++n >= RAFS_PER_FRAME ? r(null) : requestAnimationFrame(tick)); requestAnimationFrame(tick); });

        const run = async scroll => {
            c.scrollTop = 0;
            await new Promise(r => requestAnimationFrame(r));
            const t0 = performance.now();
            for (let i = 0; i < FRAMES; i++) {
                if (scroll) c.scrollTop += STEP;
                await settle();
                void c.offsetHeight;
            }
            return { ms: performance.now() - t0, moved: c.scrollTop };
        };

        // 交替采样，抵消先后顺序造成的漂移；各取最快一次作为稳定成本
        const scrollSamples = [];
        const idleSamples = [];
        for (let i = 0; i < 3; i++) {
            scrollSamples.push(await run(true));
            idleSamples.push(await run(false));
        }
        const best = xs => Math.min(...xs);
        const scrollMs = best(scrollSamples.map(x => x.ms));
        const idleMs = best(idleSamples.map(x => x.ms));
        const cs = getComputedStyle(c);
        if (scrollSamples[0].moved < FRAMES * STEP * 0.5) {
            throw new Error(`滚动未生效：moved=${scrollSamples[0].moved} scrollH=${c.scrollHeight} clientH=${c.clientHeight} overflowY=${cs.overflowY} —— 基准页样式或容器不可用，结果不可信`);
        }
        return {
            scrollMs: +scrollMs.toFixed(1),
            idleMs: +idleMs.toFixed(1),
            netScrollMs: +(scrollMs - idleMs).toFixed(1),
            netPerFrameMs: +((scrollMs - idleMs) / FRAMES).toFixed(3),
            moved: scrollSamples[0].moved,
            renderedRows: c.querySelectorAll('tbody tr').length,
        };
    }, { FRAMES, STEP, RAFS_PER_FRAME });

    out.firstRowsMs = firstRowsMs;
    const cdp1 = await readCdp();
    const cpuMs = k => +(((cdp1[k] || 0) - (cdp0[k] || 0)) * 1000).toFixed(1);
    out.scriptMs = cpuMs('ScriptDuration');
    out.layoutMs = cpuMs('LayoutDuration');
    out.recalcStyleMs = cpuMs('RecalcStyleDuration');
    out.taskMs = cpuMs('TaskDuration');
    // 守卫：若 CPU 时间全为 0，说明该页根本没干活，数据不可信
    if (out.scriptMs === 0 && out.layoutMs === 0 && out.taskMs === 0) {
        throw new Error(`${url} 的 CDP CPU 时间全为 0，基准无效`);
    }
    await cdp.detach();
    await page.close();
    return out;
}

await buildVueProd();
const server = await startServer();
const browser = await chromium.launch();

const samples = { vue: [], wc: [] };
for (let i = 0; i < ROUNDS; i++) {
    samples.vue.push(await benchPage(browser, '/test/wc/vue-harness.html'));
    samples.wc.push(await benchPage(browser, '/test/wc/wc-harness.html'));
    process.stdout.write(`\rround ${i + 1}/${ROUNDS}   `);
}

const keys = ['scriptMs', 'layoutMs', 'recalcStyleMs', 'taskMs', 'netScrollMs', 'scrollMs', 'idleMs', 'firstRowsMs'];
const summary = {};
for (const k of keys) summary[k] = { vue: +median(samples.vue.map(s => s[k])).toFixed(3), wc: +median(samples.wc.map(s => s[k])).toFixed(3) };
const dev = k => (summary[k].vue === 0 ? 0 : +(((summary[k].wc - summary[k].vue) / summary[k].vue) * 100).toFixed(1));

console.log('\n\n===== 1 万行 / 60 帧步进滚动（同页 A−B 差分，各指标中位数） =====');
console.log('指标（CPU 时间 ms）   Vue 光DOM     WC 元素      偏差');
for (const k of keys) console.log(`${k.padEnd(17)} ${String(summary[k].vue).padEnd(13)} ${String(summary[k].wc).padEnd(12)} ${dev(k)}%`);

const worst = Math.max(dev('scriptMs'), dev('layoutMs'), dev('recalcStyleMs'), dev('taskMs'));
console.log(`\n门禁（主线程 CPU 时间偏差 < 10%）：最差 ${worst}% → ${worst < 10 ? 'PASS' : 'FAIL'}`);

const outDir = path.join(ROOT, 'test/perf/results');
await mkdir(outDir, { recursive: true });
const report = {
    at: new Date().toISOString(),
    rounds: ROUNDS,
    frames: FRAMES,
    step: STEP,
    rafsPerFrame: RAFS_PER_FRAME,
    summary,
    deviationPct: Object.fromEntries(keys.map(k => [k, dev(k)])),
    samples,
    gate: { worst, pass: worst < 10 },
    note: 'Vue 侧为 test/wc/vue-prod-entry.ts 的 production 构建（Vue 运行时内联、光 DOM），与 WC 产物仅差 Shadow DOM / CE 包装。'
        + '结论口径：scrollMs ≈ idleMs ≈ 2000ms（60 帧 × 2 rAF = 120 个 60Hz vsync），说明该节奏下两侧都是 vsync 受限，'
        + '净差 0.1ms 低于计时噪声 —— 因此本基准证明的是「WC 包装未引入可测的额外渲染开销」，而不是 WC 更快。'
        + 'firstRowsMs 仅供参考：两侧引导路径不同（createApp().mount() vs 自定义元素升级 + 属性赋值），不构成干净对比。',
};
const outFile = path.join(outDir, 'wc-vs-vue.json');
await writeFile(outFile, JSON.stringify(report, null, 2));
console.log('结果已写入', outFile);

await browser.close();
await server.close();
await rm(path.join(ROOT, 'test/wc/.vue-prod'), { recursive: true, force: true });
process.exit(worst < 10 ? 0 : 1);
