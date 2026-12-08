/**
 * 只测场景 A：10K×10 纵向滚动 60 帧，统计 StkTable render 累计耗时。
 * 用于前后对比（优化1/2 的 classList 分配收益）。
 *
 * 运行：node test/perf/measure_render.mjs
 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 5200;

async function run() {
    const server = await createServer({
        root: ROOT,
        configFile: path.resolve(ROOT, 'vite.config.ts'),
        server: { port: PORT, strictPort: true },
        logLevel: 'silent',
    });
    await server.listen();

    const browser = await chromium.launch({
        executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
        args: ['--no-sandbox', '--disable-setuid-sandbox'],
        headless: true,
    });
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/test/perf/browser-app/index.html`);
    await page.waitForFunction(() => window.__ready, { timeout: 15000 });
    // 两帧稳定
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    // 切到 10K×10 纵向场景
    await page.evaluate(() => window.__initScenario({
        colCount: 10, rowCount: 10000, virtualX: false, fixedLeft: false, fixedRight: false
    }));
    await page.waitForFunction(() => !!document.querySelector('.stk-table'), { timeout: 5000 });
    // 20 帧预热（吸收初始化渲染）
    for (let i = 0; i < 20; i++) {
        await page.evaluate(() => { const el = document.querySelector('.stk-table'); el.scrollTop += 2; el.dispatchEvent(new Event('scroll')); });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    // 计数归零（hook 幂等，重复调用不会重复包装 render）
    await page.evaluate(() => window.__hookStkTableRender());

    // 60 帧正式测量（每帧 300px，10K 行，窗口必然变化 → 必然重渲染）
    for (let i = 0; i < 60; i++) {
        await page.evaluate(() => { const el = document.querySelector('.stk-table'); el.scrollTop += 300; el.dispatchEvent(new Event('scroll')); });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    const stats = await page.evaluate(() => window.__getRenderStats());

    await browser.close();
    await server.close();

    return {
        renderCount: stats.count,
        renderTimeTotal: stats.timeTotal,
        renderAvg: stats.count > 0 ? +(stats.timeTotal / stats.count).toFixed(2) : 0,
    };
}

run().then(r => { console.log(JSON.stringify(r)); }).catch(e => { console.error(e.message); process.exit(1); });
