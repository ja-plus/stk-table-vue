/**
 * 场景B：15 列 virtualX 无固定列横向微滚（3px×30帧），统计 render 次数。
 * 不假设「位移 < 列宽 ⇒ 窗口不变」：endIndex 的边界落在 containerWidth 对应的
 * 累计宽度处（实测 ~41px），与列宽无关。因此逐帧记录窗口是否变化，
 * 只统计「窗口未变却重渲染」的次数——那才是 fixedColClassMap 优化要消除的。
 *
 * 运行：node test/perf/measure_fixedcol.mjs
 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5200;

async function run() {
    const server = await createServer({ root: ROOT, configFile: path.resolve(ROOT, 'vite.config.ts'), server: { port: PORT, strictPort: true }, logLevel: 'silent' });
    await server.listen();
    const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: true });
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/test/perf/browser-app/index.html`);
    await page.waitForFunction(() => window.__ready, { timeout: 15000 });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    await page.evaluate(() => window.__initScenario({ colCount: 15, rowCount: 2000, virtualX: true, fixedLeft: false, fixedRight: false }));
    await page.waitForFunction(() => !!document.querySelector('.stk-table'), { timeout: 5000 });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    // 先装 hook 以便观察预热尾巴（幂等，重复调用只重置计数）
    await page.evaluate(() => window.__hookStkTableRender());
    // 20 帧预热吸收初始化
    for (let i = 0; i < 20; i++) {
        await page.evaluate(() => { const el = document.querySelector('.stk-table'); el.scrollLeft += 2; el.dispatchEvent(new Event('scroll')); });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    // 回到滚动起点：正式测量的 90px 预算必须从 0 起算
    await page.evaluate(() => { const el = document.querySelector('.stk-table'); el.scrollLeft = 0; el.dispatchEvent(new Event('scroll')); });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    // 1px 微滚直到连续 3 帧无新增 render（最多 10 帧，与正式测量合计 < 120px 列宽）
    let quiet = 0;
    for (let i = 0; i < 10 && quiet < 3; i++) {
        const before = await page.evaluate(() => window.__getRenderStats().count);
        await page.evaluate(() => { const el = document.querySelector('.stk-table'); el.scrollLeft += 1; el.dispatchEvent(new Event('scroll')); });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const after = await page.evaluate(() => window.__getRenderStats().count);
        quiet = after === before ? quiet + 1 : 0;
    }
    // 计数归零
    await page.evaluate(() => window.__hookStkTableRender());

    // 30 帧微滚 3px，逐帧记录 render 增量与窗口是否变化
    const frames = await page.evaluate(async () => {
        const el = document.querySelector('.stk-table');
        const out = [];
        for (let i = 0; i < 30; i++) {
            const before = window.__renderCount;
            const winBefore = window.__readVirtualWindow();
            el.scrollLeft += 3;
            el.dispatchEvent(new Event('scroll'));
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            out.push({ renders: window.__renderCount - before, windowChanged: window.__readVirtualWindow() !== winBefore });
        }
        return out;
    });
    const stats = await page.evaluate(() => window.__getRenderStats());
    await browser.close();
    await server.close();
    return {
        renders: frames.reduce((n, f) => n + f.renders, 0),
        renderTimeTotal: stats.timeTotal,
        windowChangedFrames: frames.filter(f => f.windowChanged).length,
        rendersWithoutWindowChange: frames.filter(f => !f.windowChanged).reduce((n, f) => n + f.renders, 0),
    };
}

run().then(r => console.log(JSON.stringify(r))).catch(e => { console.error(e.message); process.exit(1); });
