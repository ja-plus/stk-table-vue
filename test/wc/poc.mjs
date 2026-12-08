/**
 * Web Component POC 取证脚本（openspec task 1.1 / 1.2 / 1.3 / 1.5）
 *
 * 目的不是"跑通"，而是在真实 Chrome + 真实 Shadow DOM 下确认哪些能力成立、哪些静默失效，
 * 作为 M0 硬关卡的判定依据。每项输出 PASS/FAIL + 证据。
 *
 * 运行：node test/wc/poc.mjs   （需先 npm run build:wc）
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PORT = 5201;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json' };

function startServer() {
    return new Promise(resolve => {
        const srv = createServer(async (req, res) => {
            const url = decodeURIComponent(req.url.split('?')[0]);
            const file = path.join(ROOT, url === '/' ? 'test/wc/poc.html' : url);
            if (!file.startsWith(ROOT)) return void res.writeHead(403).end();
            try {
                const buf = await readFile(file);
                res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
                res.end(buf);
            } catch {
                res.writeHead(404).end('not found');
            }
        });
        srv.listen(PORT, () => resolve(srv));
    });
}

const results = [];
function check(id, title, pass, evidence) {
    results.push({ id, title, verdict: pass ? 'PASS' : 'FAIL', evidence });
    console.log(`${pass ? 'PASS' : 'FAIL'}  [${id}] ${title}`);
    console.log('      ' + JSON.stringify(evidence));
}

const srv = await startServer();
const browser = await chromium.launch();
const page = await browser.newPage();
const consoleErrors = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));

await page.goto(`http://localhost:${PORT}/test/wc/poc.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, { timeout: 15000 });
await page.waitForTimeout(300);

// ---------- 1.1 渲染 + 虚拟滚动 ----------
const render = await page.evaluate(() => {
    const el = document.getElementById('tbl');
    const sr = el.shadowRoot;
    const container = sr && sr.querySelector('.stk-table');
    return {
        hasShadowRoot: !!sr,
        hasContainer: !!container,
        tbodyRows: container ? container.querySelectorAll('tbody tr').length : 0,
        totalData: el.dataSource ? el.dataSource.length : 0,
        firstCellText: container ? (container.querySelector('tbody tr td')?.innerText || '').trim() : null,
        containerScrollHeight: container ? container.scrollHeight : 0,
        containerClientHeight: container ? container.clientHeight : 0,
    };
});
check('1.1a', 'defineCustomElement 渲染出表格且虚拟窗口生效', 
    render.hasShadowRoot && render.hasContainer && render.tbodyRows > 0 && render.tbodyRows < 300 && render.totalData === 10000,
    render);

const scrollTest = await page.evaluate(async () => {
    const container = document.getElementById('tbl').shadowRoot.querySelector('.stk-table');
    const before = container.querySelector('tbody tr td')?.innerText.trim();
    container.scrollTop = 40000;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120))));
    const after = container.querySelector('tbody tr td')?.innerText.trim();
    return { before, after, scrollTop: container.scrollTop, moved: before !== after };
});
check('1.1b', 'Shadow DOM 内滚动驱动虚拟窗口重算', scrollTest.moved && scrollTest.scrollTop > 0, scrollTest);

// ---------- 1.3 样式内联 + 隔离 ----------
const styleIso = await page.evaluate(() => {
    const el = document.getElementById('tbl');
    const td = el.shadowRoot.querySelector('tbody tr td');
    const hostDiv = document.getElementById('host-wrap');
    const tdCS = getComputedStyle(td);
    // 组件把行背景写在 tr 上（`.stk-table tbody tr { background-color: var(--td-bgc) }`），td 本身透明
    const trCS = getComputedStyle(td.parentElement);
    const divCS = getComputedStyle(hostDiv);
    const docRulesWithStk = Array.from(document.styleSheets).flatMap(s => {
        try { return Array.from(s.cssRules).filter(r => (r.selectorText || '').includes('.stk-table')).length; } catch { return []; }
    }).reduce((a, b) => a + b, 0);
    return {
        // 宿主 `td { 4px dashed green }` 若侵入则 borderLeftWidth 为 4px
        innerTdBorderWidth: tdCS.borderLeftWidth,
        // 组件自身样式（--row-height 驱动的行高）在 shadow 内生效
        innerTdHeight: tdCS.height,
        innerRowBg: trCS.backgroundColor,
        // 表格样式不得外泄：宿主 div 仍应保持 3px solid red
        hostDivBorder: divCS.borderLeftWidth + ' ' + divCS.borderLeftStyle,
        hostDivBorderColor: divCS.borderLeftColor,
        docLevelStkRules: docRulesWithStk,
        shadowStyleTags: el.shadowRoot.querySelectorAll('style').length,
    };
});
check('1.3a', '样式内联注入 shadow root 且不外泄到文档', styleIso.shadowStyleTags > 0 && styleIso.docLevelStkRules === 0, {
    shadowStyleTags: styleIso.shadowStyleTags, docLevelStkRules: styleIso.docLevelStkRules,
});
check('1.3b', '宿主全局 td/div 样式不侵入表格内部', parseFloat(styleIso.innerTdBorderWidth) !== 4, {
    innerTdBorderWidth: styleIso.innerTdBorderWidth, hostDivBorder: styleIso.hostDivBorder, hostDivBorderColor: styleIso.hostDivBorderColor,
});
check('1.3c', '组件样式在 shadow 内正常生效（行高/行背景）', parseFloat(styleIso.innerTdHeight) > 0 && styleIso.innerRowBg !== 'rgba(0, 0, 0, 0)', {
    innerTdHeight: styleIso.innerTdHeight, innerRowBg: styleIso.innerRowBg,
});

// ---------- D1 前提：attribute 是否自动同步 ----------
const attrSync = await page.evaluate(async () => {
    const el = document.getElementById('tbl');
    el.setAttribute('stripe', '');
    el.setAttribute('row-height', '44');
    el.setAttribute('theme', 'dark');
    await new Promise(r => setTimeout(r, 120));
    const container = el.shadowRoot.querySelector('.stk-table');
    return {
        observedAttributes: Object.getPrototypeOf(el).constructor.observedAttributes ?? null,
        hasOwnGetters: { stripe: 'stripe' in el, theme: 'theme' in el, rowHeight: 'rowHeight' in el },
        containerHasStripeClass: container.classList.contains('stripe'),
        containerHasDarkClass: container.classList.contains('dark'),
        rowHeightVar: getComputedStyle(container).getPropertyValue('--row-height').trim(),
        elProps: { stripe: el.stripe, theme: el.theme, rowHeight: el.rowHeight },
    };
});
check('D1', '标量 attribute 自动同步到组件（Vue CE 原生能力）',
    attrSync.containerHasStripeClass && attrSync.containerHasDarkClass, attrSync);

// ---------- 1.5 事件映射取证 ----------
await page.evaluate(() => { document.getElementById('tbl').scrollTop = 0; });
await page.waitForTimeout(100);
// 触发排序：点击表头
await page.evaluate(() => {
    const th = document.getElementById('tbl').shadowRoot.querySelector('th.sortable');
    th.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await page.evaluate(() => {
    const td = document.getElementById('tbl').shadowRoot.querySelector('tbody tr td');
    td.dispatchEvent(new MouseEvent('click', { bubbles: true }));
});
await page.waitForTimeout(200);
const events = await page.evaluate(() => JSON.parse(JSON.stringify(window.__poc.seen)));
check('1.5a', 'kebab-case 自定义事件可被宿主监听', !!events['sort-change'], { fired: Object.keys(events), sortChange: events['sort-change'] || null });
// 按已定稿的数组语义断言：detail = Vue emit 的参数数组，顺序与 Vue 版一一对应
check('1.5b', 'sort-change 的 detail 为参数数组且长度与 Vue emit 一致（4）',
    !!events['sort-change'] && events['sort-change'].detailType === 'array' && events['sort-change'].detailLen === 4
    && !!events['sort-change'].firstItemKeys && events['sort-change'].firstItemKeys.includes('dataIndex'),
    { sortChange: events['sort-change'] || null, rowClick: events['row-click'] || null, cellClick: events['cell-click'] || null });
check('1.5c', '事件 bubbles/composed 取值（决定能否在祖先节点监听）', !!events['sort-change'], {
    bubbles: events['sort-change']?.bubbles, composed: events['sort-change']?.composed,
});

// ---------- 2.4 前提：defineExpose 方法是否自动代理到元素 ----------
const exposeProbe = await page.evaluate(() => {
    const el = document.getElementById('tbl');
    const names = ['initVirtualScroll','setCurrentRow','setSelectedCell','setHighlightDimCell','scrollTo','getTableData','sortCol','setSorter','getRowIndex'];
    const own = {};
    for (const n of names) own[n] = typeof el[n];
    return { own, hasInternalInstance: !!el._instance, proxyKeys: el._instance ? Object.keys(el._instance.exposed || {}) : null };
});
check('2.4', 'defineExpose 方法在 CE 元素上可直接调用',
    exposeProbe.own.scrollTo === 'function' && exposeProbe.own.getTableData === 'function', exposeProbe);

// ---------- 1.2 键盘导航（D7/R4 硬关卡） ----------
const focusBehaviour = await page.evaluate(() => {
    const el = document.getElementById('tbl');
    const container = el.shadowRoot.querySelector('.stk-table');
    container.setAttribute('tabindex', '-1');
    container.focus();
    return {
        documentActiveElement: document.activeElement === el ? 'HOST(stk-table)' : document.activeElement.tagName,
        shadowActiveElement: el.shadowRoot.activeElement ? el.shadowRoot.activeElement.className : null,
        containerContainsActive: container.contains(document.activeElement),
    };
});
check('1.2a', 'shadow 内聚焦时 document.activeElement 是否被重定向为宿主', 
    focusBehaviour.documentActiveElement === 'HOST(stk-table)', focusBehaviour);

const keyboard = await page.evaluate(async () => {
    const el = document.getElementById('tbl');
    const container = el.shadowRoot.querySelector('.stk-table');
    container.scrollTop = 0;
    container.focus();
    await new Promise(r => setTimeout(r, 50));
    const before = container.scrollTop;
    for (let i = 0; i < 8; i++) {
        container.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, composed: true }));
        await new Promise(r => setTimeout(r, 40));
    }
    await new Promise(r => setTimeout(r, 200));
    return { before, after: container.scrollTop, delta: container.scrollTop - before };
});
check('1.2b', '方向键滚动在 Shadow DOM 内仍生效（useKeyboardArrowScroll）',
    keyboard.delta > 0, keyboard);

// ---------- 区域选取（document 级 mousemove 的 target 重定向） ----------
const areaSel = await page.evaluate(async () => {
    const el = document.getElementById('tbl');
    const sr = el.shadowRoot;
    sr.querySelector('.stk-table').scrollTop = 0;
    await new Promise(r => setTimeout(r, 80));
    const tds = sr.querySelectorAll('tbody tr td');
    const a = tds[0], b = tds[4];
    const r1 = a.getBoundingClientRect(), r2 = b.getBoundingClientRect();
    a.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, composed: true, clientX: r1.x + 5, clientY: r1.y + 5 }));
    await new Promise(r => setTimeout(r, 30));
    // 必须派发到目标单元格：真实鼠标的 mousemove 从 td 起、冒泡到 document，composedPath 才含内部元素。
    // 直接 dispatch 到 document 会让 composedPath()[0] === document，等价于伪造了一个树外事件。
    b.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, composed: true, clientX: r2.x + 5, clientY: r2.y + 5 }));
    await new Promise(r => setTimeout(r, 120));
    document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, composed: true }));
    await new Promise(r => setTimeout(r, 120));
    return {
        selectedCells: sr.querySelectorAll('td[data-cs-s]').length,
        fired: 'area-selection-change' in window.__poc.seen,
        detailShape: window.__poc.seen['area-selection-change'] || null,
    };
});
check('1.2c', '鼠标拖拽区域选取在 Shadow DOM 内可扩展选区', areaSel.selectedCells > 1, areaSel);

// ---------- 高亮（shadow 内 id 查找 + 端到端动画） ----------
const highlight = await page.evaluate(async () => {
    const el = document.getElementById('tbl');
    const sr = el.shadowRoot;
    // 虚拟滚动的第一个 tr 是占位行（无 id），必须取真实数据行
    const dataRows = Array.from(sr.querySelectorAll('tbody tr')).filter(tr => tr.id);
    const row = dataRows[1] || dataRows[0];
    const id = row ? row.id : null;
    // tr.id = `${stkTableId}-${rowKey}`，而 stkTableId 自身含连字符 → 只能取最后一段
    const rowKeyValue = id ? id.slice(id.lastIndexOf('-') + 1) : null;
    const matchedByData = rowKeyValue !== null && el.dataSource.some(d => String(d.id) === rowKeyValue);
    // 不传 duration：虚拟模式下 duration 单位是毫秒且用于 rAF 循环判定，传 1 会让动画在首帧即结束
    el.setHighlightDimRow([rowKeyValue]);
    await new Promise(r => setTimeout(r, 150));
    return {
        dataRowCount: dataRows.length,
        id,
        rowKeyValue,
        matchedByData,
        foundByDocument: id ? !!document.getElementById(id) : false,
        foundByShadowRoot: id ? !!sr.getElementById(id) : false,
        // 端到端证据：动画是否真的挂到了行上
        gotHighlightClass: row ? row.classList.contains('highlight-row') : false,
        animations: row ? row.getAnimations().length : 0,
    };
});
check('1.2d', '高亮行动画在 Shadow DOM 内生效（useHighlight 的 id 查找）',
    highlight.foundByShadowRoot && (highlight.animations > 0 || highlight.gotHighlightClass), highlight);

// ---------- 控制台错误 ----------
check('M0', '全流程无控制台报错', consoleErrors.length === 0, { consoleErrors: consoleErrors.slice(0, 8) });

console.log('\n===== POC SUMMARY =====');
const pass = results.filter(r => r.verdict === 'PASS').length;
console.log(`${pass}/${results.length} PASS`);
for (const r of results) console.log(`  ${r.verdict.padEnd(4)} ${r.id} ${r.title}`);
await page.screenshot({ path: path.join(__dirname, 'poc-screenshot.png') });
await browser.close();
srv.close();
