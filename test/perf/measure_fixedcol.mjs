/** 场景B：15 列 virtualX 无固定列横向微滚（3px×30帧，X窗口不变），统计 render 次数 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';

const ROOT = '/home/cja/mycode/stk-table-vue';
const PORT = 5200;

async function run() {
    const server = await createServer({ root: ROOT, configFile: path.resolve(ROOT, 'vite.config.ts'), server: { port: PORT, strictPort: true }, logLevel: 'silent' });
    await server.listen();
    const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'], headless: true });
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/test/perf/browser-app/index.html`);
    await page.waitForFunction(() => window.__ready, { timeout: 15000 });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    await page.evaluate(() => window.__initScenario({ colCount: 15, rowCount: 2000, virtualX: true, fixedLeft: false, fixedRight: false }));
    await page.waitForFunction(() => !!document.querySelector('.stk-table'), { timeout: 5000 });
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    // 20 帧预热吸收初始化
    for (let i = 0; i < 20; i++) {
        await page.evaluate(() => { const el = document.querySelector('.stk-table'); el.scrollLeft += 2; el.dispatchEvent(new Event('scroll')); });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    await page.evaluate(() => window.__hookStkTableRender());

    // 30 帧微滚 3px
    for (let i = 0; i < 30; i++) {
        await page.evaluate(() => { const el = document.querySelector('.stk-table'); el.scrollLeft += 3; el.dispatchEvent(new Event('scroll')); });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }
    const stats = await page.evaluate(() => window.__getRenderStats());
    await browser.close();
    await server.close();
    return stats;
}

run().then(r => console.log(JSON.stringify(r))).catch(e => { console.error(e.message); process.exit(1); });
