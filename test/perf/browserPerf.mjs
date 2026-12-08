/**
 * Playwright 浏览器端性能基准
 * 在真实 Chrome 里测量优化1/2（classList 分配 → render 总耗时）和优化3（fixedColClassMap 重渲染）
 *
 * 场景设计要点：
 * - 优化3 的验证必须用小步长（3px/帧，30 帧共 90px < 120px 列宽），
 *   保证 X 虚拟窗口不变。窗口不变时，优化前 fixedColClassMap 因
 *   fixedShadowCols 新数组引用每帧重算 → 触发整表重渲染；优化后应为 0 次。
 * - 优化1/2 的收益用 StkTable 实例 render 累计耗时衡量（纵向滚动 60 帧，
 *   每帧窗口变化 → 必然重渲染，量 getTRProps/getTDProps 的分配开销差异）。
 *
 * 运行：node test/perf/browserPerf.mjs
 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PORT = 5199;

async function startServer() {
    // 使用仓库自带的 vite.config.ts（含 less、@vitejs/plugin-vue 等完整配置），
    // 避免内联 createServer 缺失插件导致 .vue / .less 编译 500。
    const server = await createServer({
        root: ROOT,
        configFile: path.resolve(ROOT, 'vite.config.ts'),
        server: { port: PORT, strictPort: true },
        logLevel: 'silent',
    });
    await server.listen();
    return server;
}

/** 两帧后 rAF 结算，确保 Vue 响应式已 flush */
function twoFrames(page) {
    return page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

async function setupPage(page, opts, { warmupScroll } = {}) {
    await page.evaluate((o) => window.__initScenario(o), opts);
    await page.waitForFunction(() => !!document.querySelector('.stk-table'), { timeout: 5000 });
    await twoFrames(page);
    if (warmupScroll) {
        // 挂载后首次滚动会触发一次性初始化写入（theadVirtualX / containerWidth 首次测量），
        // 预热若干帧吸收直到 renderCount 不再增长，再 hook，使正式计数从 0 开始。
        await page.evaluate(() => window.__hookStkTableRender());
        for (let w = 0; w < 20; w++) {
            await page.evaluate(axis => {
                const el = document.querySelector('.stk-table');
                el[axis === 'y' ? 'scrollTop' : 'scrollLeft'] += 2;
                el.dispatchEvent(new Event('scroll'));
            }, warmupScroll);
            await twoFrames(page);
        }
    }
    // 预热完成后重新 hook（计数归零）
    const hooked = await page.evaluate(() => window.__hookStkTableRender());
    if (!hooked) throw new Error('hookStkTableRender failed: __vueParentComponent not found');
}

async function scrollFrames(page, axis, frames, stepPx) {
    return page.evaluate(async ({ axis, frames, stepPx }) => {
        const el = document.querySelector('.stk-table');
        const times = [];
        for (let i = 0; i < frames; i++) {
            const t0 = performance.now();
            if (axis === 'y') el.scrollTop += stepPx;
            else el.scrollLeft += stepPx;
            el.dispatchEvent(new Event('scroll'));
            // 等两帧让 rAF 链路与 Vue nextTick 完全结算
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            times.push(performance.now() - t0);
        }
        return times;
    }, { axis, frames, stepPx });
}

function stats(times) {
    const s = [...times].sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const p50 = s[Math.floor(s.length * 0.5)];
    const p95 = s[Math.floor(s.length * 0.95)];
    const max = s[s.length - 1];
    return { avg: +avg.toFixed(2), p50: +p50.toFixed(2), p95: +p95.toFixed(2), max: +max.toFixed(2) };
}

(async () => {
    console.log('Starting Vite server...');
    const server = await startServer();

    const browser = await chromium.launch({
        executablePath: '/usr/bin/google-chrome',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        headless: true,
    });
    const page = await browser.newPage();

    await page.goto(`http://localhost:${PORT}/test/perf/browser-app/index.html`);
    await page.waitForFunction(() => window.__ready === true, { timeout: 15000 });
    await twoFrames(page);

    const results = [];

    // ── 场景A：10K×10 纵向滚动 60 帧（优化1/2：render 累计耗时）────────────────
    // 每帧 300px ≈ 10 行，窗口必然变化 → 每帧重渲染，render 耗时即
    // getTRProps/getTDProps/getTHProps 全量调用开销（classList 分配优化的直接受益点）
    console.log('Running: classList_alloc_10k_scrollY ...');
    await setupPage(page, { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false }, { warmupScroll: 'y' });
    const timesA = await scrollFrames(page, 'y', 60, 300);
    const statsA = await page.evaluate(() => window.__getRenderStats());
    results.push({ id: 'classList_alloc_10k_scrollY', desc: '10K×10 纵向滚动 60 帧（每帧窗口变化）', renderCount: statsA.count, renderTimeTotal: statsA.timeTotal, ...stats(timesA) });

    // ── 场景B：15 列 virtualX 无固定列横向微滚（优化3：fixedColClassMap）────────
    // 步长 3px × 30 帧 = 90px < 120px 列宽 → X 窗口不变。
    // 优化前：updateFixedShadow 每帧赋新数组 → fixedColClassMap 重算 → 整表重渲染
    // 优化后：应为 0
    console.log('Running: fixedCol_none_scrollX (3px/帧) ...');
    await setupPage(page, { colCount: 15, rowCount: 2000, virtualX: true, fixedLeft: false, fixedRight: false }, { warmupScroll: 'x' });
    const timesB = await scrollFrames(page, 'x', 30, 3);
    const statsB = await page.evaluate(() => window.__getRenderStats());
    results.push({ id: 'fixedCol_none_scrollX', desc: '15 列 virtualX 无固定列横向微滚 30 帧（窗口不变）', renderCount: statsB.count, renderTimeTotal: statsB.timeTotal, ...stats(timesB) });

    // ── 场景C：金丝雀——带固定列大步横向滚动（窗口变化，重渲染必须 > 0）──────────
    console.log('Running: fixedCol_with_scrollX (canary, 200px/帧) ...');
    await setupPage(page, { colCount: 15, rowCount: 2000, virtualX: true, fixedLeft: true, fixedRight: true }, { warmupScroll: 'x' });
    const timesC = await scrollFrames(page, 'x', 30, 200);
    const statsC = await page.evaluate(() => window.__getRenderStats());
    results.push({ id: 'fixedCol_with_scrollX', desc: '15 列 virtualX 有固定列横向大步 30 帧（金丝雀）', renderCount: statsC.count, renderTimeTotal: statsC.timeTotal, ...stats(timesC) });

    await browser.close();
    await server.close();

    // ── 报告 ──────────────────────────────────────────────────────────────────
    console.log('\n=== Playwright 浏览器性能基准结果（真实 Chrome 158，headless）===\n');
    for (const r of results) {
        console.log(`【${r.id}】${r.desc}`);
        console.log(`  StkTable render 次数: ${r.renderCount}  render 累计耗时: ${r.renderTimeTotal}ms`);
        if (r.renderCount > 0) console.log(`  render 平均单次: ${(r.renderTimeTotal / r.renderCount).toFixed(2)}ms`);
        console.log(`  帧耗时 avg=${r.avg}ms  p50=${r.p50}ms  p95=${r.p95}ms  max=${r.max}ms`);
        console.log();
    }

    // ── 断言 ──────────────────────────────────────────────────────────────────
    const noFixed = results.find(r => r.id === 'fixedCol_none_scrollX');
    const withFixed = results.find(r => r.id === 'fixedCol_with_scrollX');
    const alloc = results.find(r => r.id === 'classList_alloc_10k_scrollY');
    let pass = true;

    if (alloc.renderCount === 60) {
        console.log(`✅ 场景A：纵向滚动 60 帧全部重渲染（${alloc.renderCount} 次），render 累计 ${alloc.renderTimeTotal}ms（优化1/2 的度量基线）`);
    } else {
        console.log(`⚠️  场景A：render 次数 ${alloc.renderCount}（预期 60，窗口步长可能未跨行）`);
    }
    if (noFixed.renderCount === 0) {
        console.log('✅ 优化3：无固定列横向微滚（窗口不变）renderCount = 0');
    } else {
        console.log(`❌ 优化3：无固定列横向微滚 renderCount = ${noFixed.renderCount}（应为 0）`);
        pass = false;
    }
    if (withFixed.renderCount > 0) {
        console.log(`✅ 金丝雀：带固定列大步横向滚动 renderCount = ${withFixed.renderCount} > 0（窗口变化正常重渲染）`);
    } else {
        console.log('❌ 金丝雀：带固定列横向滚动 renderCount = 0（计数器失效）');
        pass = false;
    }

    console.log(pass ? '\n✅ 所有断言通过' : '\n❌ 存在失败断言');
    process.exit(pass ? 0 : 1);
})();
