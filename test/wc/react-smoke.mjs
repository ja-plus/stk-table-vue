/**
 * React 18 宿主验收（openspec task 8.3）：不装任何桥接库，纯 ref + addEventListener 直连 `<stk-table>`，
 * 完成渲染 1 万行虚拟滚动、排序、滚动、主题、宿主 CSS 变量，并核对事件载荷全部经 event.detail 取得。
 *
 * JSX 由 vite 内置的 esbuild 处理（`jsx: 'automatic'`），因此无需引入 @vitejs/plugin-react。
 *
 * 运行：node test/wc/react-smoke.mjs   （需先 npm run build:wc）
 */
import { chromium } from '@playwright/test';
import { build, createServer } from 'vite';
import path from 'node:path';
import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PORT = 5208;
const OUT = 'test/wc/.react';

const results = [];
function check(id, title, pass, evidence) {
    results.push({ id, title, verdict: pass ? 'PASS' : 'FAIL', evidence });
    console.log(`${pass ? 'PASS' : 'FAIL'}  [${id}] ${title}\n      ${JSON.stringify(evidence)}`);
}

await build({
    configFile: false,
    root: ROOT,
    logLevel: 'warn',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    esbuild: { jsx: 'automatic' },
    build: {
        outDir: OUT,
        emptyOutDir: true,
        minify: false,
        target: ['chrome84'],
        cssCodeSplit: false,
        rollupOptions: { input: path.resolve(ROOT, 'test/wc/react-harness.html') },
    },
});

const server = await createServer({ root: ROOT, configFile: false, server: { port: PORT, strictPort: true }, logLevel: 'silent' });
await server.listen();

const browser = await chromium.launch();
const page = await browser.newPage();
const consoleErrors = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));

await page.goto(`http://localhost:${PORT}/test/wc/react-harness.html`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => window.__ready === true, null, { timeout: 60000 });
await page.waitForTimeout(600);

// 1) React 渲染出的元素确实是升级版自定义元素
const upgrade = await page.evaluate(() => {
    const el = document.querySelector('stk-table');
    const sr = el?.shadowRoot;
    return {
        defined: !!customElements.get('stk-table'),
        tag: el?.tagName,
        isCE: el instanceof HTMLElement && !!sr,
        hasTable: !!sr?.querySelector('table'),
        totalRows: el?.dataSource?.length,
        renderedRows: sr ? sr.querySelectorAll('tbody tr').length : 0,
        hostHeight: el ? Math.round(el.getBoundingClientRect().height) : 0,
    };
});
check('8.3a', 'React 渲染 <stk-table> 并完成自定义元素升级', upgrade.defined && upgrade.isCE && upgrade.hasTable, upgrade);
check('8.3b', 'React 侧 1 万行仍走虚拟窗口', upgrade.totalRows === 10000 && upgrade.renderedRows > 0 && upgrade.renderedRows < 300, {
    totalRows: upgrade.totalRows, renderedRows: upgrade.renderedRows,
});

// 2) 排序：事件经 event.detail 取数
await page.evaluate(() => document.querySelector('stk-table').shadowRoot.querySelector('thead th.sortable').dispatchEvent(new MouseEvent('click', { bubbles: true })));
await page.waitForTimeout(300);
const sortLog = (await page.textContent('#log')).trim();
check('8.3c', 'React 通过 addEventListener 拿到 event.detail 参数数组', sortLog.includes('sort-detail: [') && !sortLog.includes('none'), { sortLog });

// 3) 实例方法经 ref/查询直接调用
const viaMethod = await page.evaluate(async () => {
    const el = document.querySelector('stk-table');
    const c = el.shadowRoot.querySelector('.stk-table');
    el.scrollTo(28000, 0);
    await new Promise(r => setTimeout(r, 200));
    return { scrollTop: c.scrollTop, firstCell: c.querySelector('tbody tr td')?.innerText.trim() };
});
check('8.3d', 'React 侧调用 el.scrollTo 生效（expose 代理可用）', viaMethod.scrollTop > 20000, viaMethod);

// 4) 宿主 CSS 变量由 React style 传入并穿透 shadow
const varThrough = await page.evaluate(() => {
    const el = document.querySelector('stk-table');
    const th = el.shadowRoot.querySelector('thead th');
    return { hostVar: getComputedStyle(el).getPropertyValue('--stk-th-bgc').trim(), thBg: getComputedStyle(th).backgroundColor };
});
check('8.3e', 'React style 传入的 --stk-* 变量穿透 shadow 生效', varThrough.thBg === 'rgb(232, 240, 254)', varThrough);

// 5) React 重渲染（改变 height）不丢状态、不重复注册
const rerender = await page.evaluate(async () => {
    document.getElementById('btn-resize').click();
    await new Promise(r => setTimeout(r, 300));
    const el = document.querySelector('stk-table');
    const c = el.shadowRoot.querySelector('.stk-table');
    return {
        hostHeight: Math.round(el.getBoundingClientRect().height),
        stillRendered: c.querySelectorAll('tbody tr').length,
        rowsPreserved: el.dataSource.length,
    };
});
check('8.3f', 'React 重渲染后表格状态与数据保持', rerender.hostHeight === 480 && rerender.stillRendered > 0 && rerender.rowsPreserved === 10000, rerender);

check('8.3', 'React 验收全程无控制台报错', consoleErrors.length === 0, { consoleErrors: consoleErrors.slice(0, 5) });

const pass = results.filter(r => r.verdict === 'PASS').length;
console.log('\n===== REACT 18 SMOKE =====');
console.log(`${pass}/${results.length} PASS`);
for (const r of results) console.log(`  ${r.verdict.padEnd(4)} ${r.id} ${r.title}`);
await page.screenshot({ path: path.join(__dirname, 'react-smoke-screenshot.png') });
await browser.close();
await server.close();
await rm(path.join(ROOT, OUT), { recursive: true, force: true });
process.exit(pass === results.length ? 0 : 1);
