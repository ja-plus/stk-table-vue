/**
 * 验证 1.1a 的失败根因是否为「宿主高度未传递给 shadow 内的滚动容器」。
 * 运行：node test/wc/_probe-height.mjs  （需先构建 WC 产物）
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = '/home/cja/mycode/stk-table-vue';
const PORT = 5203;
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(ROOT, url === '/' ? 'test/wc/poc.html' : url);
    try { const b = await readFile(file); res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' }); res.end(b); }
    catch { res.writeHead(404).end(); }
});
await new Promise(r => srv.listen(PORT, r));
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`http://localhost:${PORT}/test/wc/poc.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, { timeout: 30000 });
await page.waitForTimeout(400);

const before = await page.evaluate(() => {
    const c = document.getElementById('tbl').shadowRoot.querySelector('.stk-table');
    return { rows: c.querySelectorAll('tbody tr').length, clientH: c.clientHeight, scrollH: c.scrollHeight, inlineStyle: c.getAttribute('style') };
});

// 仅给 shadow 内的滚动容器一个确定高度，其余不变
const after = await page.evaluate(async () => {
    const el = document.getElementById('tbl');
    const c = el.shadowRoot.querySelector('.stk-table');
    c.style.height = '420px';
    el.initVirtualScroll();
    await new Promise(r => setTimeout(r, 200));
    const rows = c.querySelectorAll('tbody tr').length;
    c.scrollTop = 30000;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 150))));
    return {
        rows, clientH: c.clientHeight, scrollH: c.scrollHeight,
        firstCell: c.querySelector('tbody tr td')?.innerText.trim(),
        scrollTopAfter: c.scrollTop,
    };
});

// 再验证主题背景（修正 1.3c 的断言对象：背景在 tr 上而非 td 上）
const bg = await page.evaluate(() => {
    const sr = document.getElementById('tbl').shadowRoot;
    const tr = sr.querySelector('tbody tr');
    const td = sr.querySelector('tbody tr td');
    return { trBg: getComputedStyle(tr).backgroundColor, tdBg: getComputedStyle(td).backgroundColor, rowHeightVar: getComputedStyle(sr.querySelector('.stk-table')).getPropertyValue('--row-height').trim() };
});

console.log('容器无确定高度时 :', JSON.stringify(before));
console.log('给容器 420px 后   :', JSON.stringify(after));
console.log('行/格背景         :', JSON.stringify(bg));
console.log('\n判定:', after.rows < 400 && before.rows === 10000
    ? '虚拟滚动本身工作正常，1.1 失败的原因是「宿主尺寸未传导到 shadow 内滚动容器」——需要 :host 尺寸契约。'
    : '虚拟滚动在 shadow DOM 下确实不工作，需要进一步排查。');
await browser.close();
srv.close();
