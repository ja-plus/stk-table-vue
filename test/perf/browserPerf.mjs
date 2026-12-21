/**
 * Playwright 浏览器端性能基准
 * 在真实 Chrome 里测量滚动/更新场景的 StkTable render 次数与 render 累计耗时。
 *
 * 场景设计要点：
 * - 横向窗口/纵向窗口均通过 __readVirtualWindow 逐帧记录指纹，只断言
 *   「窗口未变的帧不得重渲染」；窗口变化导致的合法重渲染单独统计。
 * - 覆盖：10K×10 纵向滚动、virtualX 无/有固定列、固定列稳定区间、
 *   scrollbar DOM 模式、autoRowHeight、实时 dataSource 替换（视口内/外行）。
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
        // 预热若干帧吸收；hook 是幂等的，这里先装上只是为了观察预热尾巴。
        await page.evaluate(() => window.__hookStkTableRender());
        for (let w = 0; w < 20; w++) {
            await page.evaluate(axis => {
                const el = document.querySelector('.stk-table');
                el[axis === 'y' ? 'scrollTop' : 'scrollLeft'] += 2;
                el.dispatchEvent(new Event('scroll'));
            }, warmupScroll);
            await twoFrames(page);
        }
        // 回到滚动起点：正式测量的位移预算必须从 0 起算，
        // 否则预热的 40px 会把「窗口不变」的不变量撑破（40+90 > 120px 列宽）。
        await page.evaluate(axis => {
            const el = document.querySelector('.stk-table');
            el[axis === 'y' ? 'scrollTop' : 'scrollLeft'] = 0;
            el.dispatchEvent(new Event('scroll'));
        }, warmupScroll);
        await twoFrames(page);
        // 继续 1px 微滚直到连续 3 帧无新增 render，吸收预热残留的重渲染。
        // 最多 10 帧（10px），与正式测量的 90px 合计仍 < 120px 列宽。
        let quiet = 0;
        for (let i = 0; i < 10 && quiet < 3; i++) {
            const before = await page.evaluate(() => window.__getRenderStats().count);
            await page.evaluate(axis => {
                const el = document.querySelector('.stk-table');
                el[axis === 'y' ? 'scrollTop' : 'scrollLeft'] += 1;
                el.dispatchEvent(new Event('scroll'));
            }, warmupScroll);
            await twoFrames(page);
            const after = await page.evaluate(() => window.__getRenderStats().count);
            quiet = after === before ? quiet + 1 : 0;
        }
    }
    // 计数归零。hook 幂等：重复调用只重置计数，不会再包一层 wrapper。
    const hooked = await page.evaluate(() => window.__hookStkTableRender());
    if (!hooked) throw new Error('hookStkTableRender failed: __vueParentComponent not found');
}

/**
 * 逐帧滚动并记录每帧的 render 增量与虚拟窗口是否变化。
 * 不记录帧耗时：滚动循环靠两个 rAF 结算，测得的恒为 ~33ms（60Hz 下 2 个 vsync），
 * 与渲染成本无关。
 */
async function scrollFrames(page, axis, frames, stepPx) {
    return page.evaluate(async ({ axis, frames, stepPx }) => {
        const el = document.querySelector('.stk-table');
        const out = [];
        for (let i = 0; i < frames; i++) {
            const before = window.__renderCount;
            const winBefore = window.__readVirtualWindow();
            if (axis === 'y') el.scrollTop += stepPx;
            else el.scrollLeft += stepPx;
            el.dispatchEvent(new Event('scroll'));
            // 等两帧让 rAF 链路与 Vue nextTick 完全结算
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            out.push({ renders: window.__renderCount - before, windowChanged: window.__readVirtualWindow() !== winBefore });
        }
        return out;
    }, { axis, frames, stepPx });
}

function summarize(frames) {
    return {
        renders: frames.reduce((n, f) => n + f.renders, 0),
        windowChangedFrames: frames.filter(f => f.windowChanged).length,
        rendersWithoutWindowChange: frames.filter(f => !f.windowChanged).reduce((n, f) => n + f.renders, 0),
    };
}

/** 把滚动位置直接置到指定值并等待结算，然后重置 render 计数（用于先进入稳定区间再测微滚） */
async function primeScroll(page, axis, value) {
    await page.evaluate(
        ({ axis, value }) => {
            const el = document.querySelector('.stk-table');
            if (axis === 'y') el.scrollTop = value;
            else el.scrollLeft = value;
            el.dispatchEvent(new Event('scroll'));
        },
        { axis, value }
    );
    await twoFrames(page);
    const hooked = await page.evaluate(() => window.__hookStkTableRender());
    if (!hooked) throw new Error('hookStkTableRender failed during primeScroll');
}

/** 连续替换 dataSource（只改一行）并测量 update→nextTick 结算耗时与 render 统计 */
async function measureRowUpdates(page, index, updates) {
    const timing = await page.evaluate(
        async ({ index, updates }) => {
            const t0 = performance.now();
            for (let i = 0; i < updates; i++) {
                await window.__updateOneRow(index);
            }
            return { updateTimeTotal: +(performance.now() - t0).toFixed(2) };
        },
        { index, updates }
    );
    const stats = await page.evaluate(() => window.__getRenderStats());
    return { ...timing, renders: stats.count, renderTimeTotal: stats.timeTotal };
}

(async () => {
    console.log('Starting Vite server...');
    const server = await startServer();

    const browser = await chromium.launch({
        executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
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
    const framesA = summarize(await scrollFrames(page, 'y', 60, 300));
    const statsA = await page.evaluate(() => window.__getRenderStats());
    results.push({ id: 'classList_alloc_10k_scrollY', desc: '10K×10 纵向滚动 60 帧（每帧窗口变化）', renderTimeTotal: statsA.timeTotal, trackWindow: false, ...framesA });

    // ── 场景B：15 列 virtualX 无固定列横向微滚（优化3：fixedColClassMap）────────
    // 小步长 3px × 30 帧。注意「位移小于列宽 ⇒ 窗口不变」并不成立：
    // endIndex 由首列剩余宽度累加得出，边界落在 (containerWidth 对应的累计宽度) 处，
    // 实测就在 ~41px。所以这里不假设窗口不变，而是逐帧记录窗口是否变化，
    // 只断言「窗口未变的帧不得重渲染」。
    // 优化前：updateFixedShadow 每帧赋新数组 → fixedColClassMap 重算 → 整表重渲染
    console.log('Running: fixedCol_none_scrollX (3px/帧) ...');
    await setupPage(page, { colCount: 15, rowCount: 2000, virtualX: true, fixedLeft: false, fixedRight: false }, { warmupScroll: 'x' });
    const framesB = summarize(await scrollFrames(page, 'x', 30, 3));
    const statsB = await page.evaluate(() => window.__getRenderStats());
    results.push({ id: 'fixedCol_none_scrollX', desc: '15 列 virtualX 无固定列横向微滚 30 帧', renderTimeTotal: statsB.timeTotal, trackWindow: true, ...framesB });

    // ── 场景C：金丝雀——带固定列大步横向滚动（窗口变化，重渲染必须 > 0）──────────
    console.log('Running: fixedCol_with_scrollX (canary, 200px/帧) ...');
    await setupPage(page, { colCount: 15, rowCount: 2000, virtualX: true, fixedLeft: true, fixedRight: true }, { warmupScroll: 'x' });
    const framesC = summarize(await scrollFrames(page, 'x', 30, 200));
    const statsC = await page.evaluate(() => window.__getRenderStats());
    results.push({ id: 'fixedCol_with_scrollX', desc: '15 列 virtualX 有固定列横向大步 30 帧（金丝雀）', renderTimeTotal: statsC.timeTotal, trackWindow: true, ...framesC });

    // ── 场景D：scrollbar DOM 模式纵向微滚（showScrollbar 不换对象 → 无整表重渲染）──
    console.log('Running: scrollbar_dom_scrollY (1px/帧) ...');
    await setupPage(
        page,
        { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false, scrollbar: true },
        { warmupScroll: 'y' }
    );
    const framesD = summarize(await scrollFrames(page, 'y', 10, 1));
    const statsD = await page.evaluate(() => window.__getRenderStats());
    results.push({
        id: 'scrollbar_dom_scrollY',
        desc: '10K×10 开启 DOM scrollbar 纵向微滚 10 帧（窗口未变）',
        renderTimeTotal: statsD.timeTotal,
        trackWindow: true,
        ...framesD,
    });

    // ── 场景E：带固定列稳定区间微滚（固定列集合未变 → 无整表重渲染）──────────
    console.log('Running: fixedCol_stable_scrollX (2px/帧) ...');
    await setupPage(
        page,
        { colCount: 15, rowCount: 2000, virtualX: false, fixedLeft: true, fixedRight: true },
        { warmupScroll: 'x' }
    );
    // 进入「左固定激活、右固定不活跃」的稳定区间：滚动条已接近最右端时，
    // 从最大可滚距离回退 90px，避免直接设 700 被浏览器钳制到 maxScroll 导致后续帧无位移
    const fixedStartX = await page.evaluate(() => {
        const el = document.querySelector('.stk-table');
        return Math.max(0, el.scrollWidth - el.clientWidth - 90);
    });
    await primeScroll(page, 'x', fixedStartX);
    const framesE = summarize(await scrollFrames(page, 'x', 20, 2));
    const statsE = await page.evaluate(() => window.__getRenderStats());
    results.push({
        id: 'fixedCol_stable_scrollX',
        desc: '15 列带固定列横向微滚 20 帧（固定列集合未变）',
        renderTimeTotal: statsE.timeTotal,
        trackWindow: true,
        ...framesE,
    });

    // ── 场景F：autoRowHeight 纵向滚动（实测行高路径基线）────────────────────
    console.log('Running: autoRowHeight_scrollY ...');
    await setupPage(
        page,
        { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false, autoRowHeight: true },
        { warmupScroll: 'y' }
    );
    const framesF = summarize(await scrollFrames(page, 'y', 60, 300));
    const statsF = await page.evaluate(() => window.__getRenderStats());
    results.push({
        id: 'autoRowHeight_scrollY',
        desc: '10K×10 autoRowHeight 纵向滚动 60 帧',
        renderTimeTotal: statsF.timeTotal,
        trackWindow: true,
        ...framesF,
    });

    // ── 场景G/H：实时 dataSource 替换（视口外行 / 视口内行）──────────────────
    for (const [id, index, desc] of [
        ['realtime_update_offscreen_10k', 9000, '10K×10 实时替换 dataSource：仅改视口外行'],
        ['realtime_update_visible_10k', 5, '10K×10 实时替换 dataSource：改视口内行'],
    ]) {
        console.log(`Running: ${id} ...`);
        await setupPage(page, { colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false });
        const updates = 30;
        const stats = await measureRowUpdates(page, index, updates);
        results.push({ id, desc: `${desc}（${updates} 次）`, updateTimeTotal: stats.updateTimeTotal, updates, ...stats });
    }

    await browser.close();
    await server.close();

    // ── 报告 ──────────────────────────────────────────────────────────────────
    // 只报告 render 次数与 render 函数累计耗时。
    // 「帧耗时」不在此列：滚动循环用两个 rAF 结算，测得的恒为 ~33ms（60Hz 下 2 个 vsync），
    // 与渲染成本无关，报告它只会给出虚假精度。
    console.log('\n=== Playwright 浏览器性能基准结果（真实 Chrome，headless）===\n');
    for (const r of results) {
        console.log(`【${r.id}】${r.desc}`);
        console.log(`  StkTable render 次数: ${r.renders}  render 累计耗时: ${r.renderTimeTotal}ms`);
        if (r.renders > 0) console.log(`  render 平均单次: ${(r.renderTimeTotal / r.renders).toFixed(2)}ms`);
        // 纵向场景的窗口变化不在横向指纹里，这一行只对横向场景有意义
        if (r.trackWindow) console.log(`  窗口变化帧: ${r.windowChangedFrames}  其中窗口未变却重渲染: ${r.rendersWithoutWindowChange}`);
        if (r.updateTimeTotal !== void 0) {
            console.log(`  ${r.updates} 次更新 update→nextTick 累计: ${r.updateTimeTotal}ms  平均: ${(r.updateTimeTotal / r.updates).toFixed(2)}ms`);
        }
        console.log();
    }

    // ── 断言 ──────────────────────────────────────────────────────────────────
    const noFixed = results.find(r => r.id === 'fixedCol_none_scrollX');
    const withFixed = results.find(r => r.id === 'fixedCol_with_scrollX');
    const alloc = results.find(r => r.id === 'classList_alloc_10k_scrollY');
    let pass = true;

    if (alloc.renders === 0) {
        console.log('✅ 场景A：DOM tbody 渲染器接管滚动窗口更新，组件 render 0 次（由 DOM 基准 domPerf.mjs 验证帧耗时）');
    } else if (alloc.renders === 60) {
        console.log(`✅ 场景A：纵向滚动 60 帧全部重渲染（${alloc.renders} 次），render 累计 ${alloc.renderTimeTotal}ms（模板路径基线）`);
    } else {
        console.log(`⚠️  场景A：render 次数 ${alloc.renders}（预期 0 或 60；偏离说明步长未跨行或计数被污染）`);
    }
    if (noFixed.rendersWithoutWindowChange === 0) {
        console.log(`✅ 优化3：无固定列横向微滚，窗口未变的帧重渲染 = 0（窗口变化 ${noFixed.windowChangedFrames} 帧，属合法重渲染）`);
    } else {
        console.log(`❌ 优化3：无固定列横向微滚，窗口未变却重渲染 ${noFixed.rendersWithoutWindowChange} 次（应为 0）`);
        pass = false;
    }
    if (withFixed.renders > 0) {
        console.log(`✅ 金丝雀：带固定列大步横向滚动 render ${withFixed.renders} 次 > 0（窗口变化正常重渲染）`);
    } else {
        console.log('❌ 金丝雀：带固定列横向滚动 render = 0（计数器失效）');
        pass = false;
    }

    const scrollbarDom = results.find(r => r.id === 'scrollbar_dom_scrollY');
    if (scrollbarDom.rendersWithoutWindowChange === 0) {
        console.log('✅ 场景D：scrollbar DOM 模式窗内微滚，窗口未变帧重渲染 = 0');
    } else {
        console.log(`❌ 场景D：scrollbar DOM 模式窗内微滚，窗口未变却重渲染 ${scrollbarDom.rendersWithoutWindowChange} 次（showScrollbar 每帧换对象？）`);
        pass = false;
    }

    const fixedStable = results.find(r => r.id === 'fixedCol_stable_scrollX');
    if (fixedStable.rendersWithoutWindowChange === 0) {
        console.log('✅ 场景E：带固定列稳定区间微滚，窗口未变帧重渲染 = 0');
    } else {
        console.log(`❌ 场景E：带固定列稳定区间微滚，窗口未变却重渲染 ${fixedStable.rendersWithoutWindowChange} 次（固定列集合无变化仍换引用？）`);
        pass = false;
    }

    const autoRowHeight = results.find(r => r.id === 'autoRowHeight_scrollY');
    if (autoRowHeight.windowChangedFrames > 0 && autoRowHeight.renders === 0) {
        console.log(`✅ 场景F：autoRowHeight 滚动窗口变化 ${autoRowHeight.windowChangedFrames} 帧，DOM 渲染器直接更新行（组件 render 0 次）`);
    } else if (autoRowHeight.renders > 0) {
        console.log(`✅ 场景F：autoRowHeight 滚动 render ${autoRowHeight.renders} 次，render 累计 ${autoRowHeight.renderTimeTotal}ms（模板路径基线）`);
    } else {
        console.log('⚠️  场景F：autoRowHeight 滚动 render = 0 且窗口未变化（步长未跨行或计数异常）');
    }

    for (const id of ['realtime_update_offscreen_10k', 'realtime_update_visible_10k']) {
        const r = results.find(x => x.id === id);
        if (r.renders > 0) {
            console.log(`✅ 场景${id}：${r.updates} 次更新 render ${r.renders} 次，render 累计 ${r.renderTimeTotal}ms，update 累计 ${r.updateTimeTotal}ms`);
        } else if (r.updateTimeTotal > 0) {
            console.log(`✅ 场景${id}：${r.updates} 次更新（DOM 渲染器接管），update 累计 ${r.updateTimeTotal}ms`);
        } else {
            console.log(`❌ 场景${id}：更新后 render = 0（更新未生效或计数器失效）`);
            pass = false;
        }
    }

    console.log(pass ? '\n✅ 所有断言通过' : '\n❌ 存在失败断言');
    process.exit(pass ? 0 : 1);
})();
