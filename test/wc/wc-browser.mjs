/**
 * Web Component 真实浏览器回归（openspec task 5.1 / 5.2 / 5.3 / 8.2）
 *
 * 覆盖 happy-dom 无法验证的行为：::part 导出、静态/作用域插槽、CSS 变量穿透 Shadow 边界、
 * 主题 attribute、主题过渡的 shadow 限制与文档级修复、scroll→stk-scroll 改名，以及原生 HTML 场景下的 1 万行虚拟滚动 + 排序 + 行选中 + 高亮。
 *
 * 取证口径（本轮踩过的坑，写在这里防止再次自欺）：
 * - 插槽是否"真的渲染出来了"，必须看布局后的文本（Playwright locator 会自动穿透 open shadow root）。
 *   `slot.textContent` 恒包含 fallback 文本、`assignedNodes()` 只说明分配关系，两者都不等于渲染结果。
 * - `innerText` 依赖布局，元素尺寸为 0 时返回空串，不能用来区分"没渲染"与"没尺寸"。
 * - 状态类断言（行选中/高亮）要在未排序的小表上做：虚拟模式下窗口外的行根本没有 DOM。
 *
 * 运行：node test/wc/wc-browser.mjs   （需先 npm run build:wc）
 */
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PORT = 5205;
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };

const srv = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(ROOT, url === '/' ? 'test/wc/browser.html' : url);
    if (!file.startsWith(ROOT)) return void res.writeHead(403).end();
    try {
        const buf = await readFile(file);
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(buf);
    } catch {
        res.writeHead(404).end();
    }
});
await new Promise(r => srv.listen(PORT, r));

const results = [];
function check(id, title, pass, evidence) {
    results.push({ id, title, verdict: pass ? 'PASS' : 'FAIL', evidence });
    console.log(`${pass ? 'PASS' : 'FAIL'}  [${id}] ${title}\n      ${JSON.stringify(evidence)}`);
}

const browser = await chromium.launch();
const page = await browser.newPage();
const consoleErrors = [];
const scopedWarns = [];
page.on('console', m => {
    if (m.type() === 'error') consoleErrors.push(m.text());
    // 必须在 goto 之前注册，否则防护提示（发生在元素升级时）已被漏掉
    if (m.type() === 'warning' && m.text().includes('作用域插槽')) scopedWarns.push(m.text());
});
page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));

await page.goto(`http://localhost:${PORT}/test/wc/browser.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__ready === true, { timeout: 30000 });
await page.waitForTimeout(400);

// ---------- 5.3 静态插槽：以是否参与渲染（几何盒存在）为准 ----------
// 未命中 slot 的 light DOM 节点不生成盒子，rect 恒为 0×0；比 innerText 穿透 shadow 的语义稳定。
const slotState = await page.evaluate(() => {
    const el = document.getElementById('t1');
    const sr = el.shadowRoot;
    const measure = name => {
        const slot = sr.querySelector(`slot[name="${name}"]`);
        const assigned = slot ? slot.assignedNodes({ flatten: true }).filter(n => n.nodeType === 1) : [];
        const r = assigned[0]?.getBoundingClientRect();
        return {
            slotExists: !!slot,
            assignedCount: assigned.length,
            assignedText: assigned[0]?.textContent.trim() || null,
            box: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
        };
    };
    return { empty: measure('empty'), customBottom: measure('customBottom') };
});
check('5.3a', 'empty 静态插槽内容被渲染（有几何盒）',
    slotState.empty.assignedCount === 1 && slotState.empty.box.w > 0 && slotState.empty.box.h > 0 && slotState.empty.assignedText === '宿主提供的空态内容', slotState.empty);
check('5.3b', 'customBottom 静态插槽内容被渲染（有几何盒）',
    slotState.customBottom.assignedCount === 1 && slotState.customBottom.box.w > 0 && slotState.customBottom.box.h > 0, slotState.customBottom);

// ---------- 5.3 作用域插槽：入口防护（摘掉 scoped slot 的 slot 属性，保住内置渲染） ----------
const scopedDump = await page.evaluate(() => ({
    bodyHasTemplateText: document.body.innerText.includes('不该被渲染的表头模板'),
}));
const scoped = await page.evaluate(() => {
    const slot = document.getElementById('t5').shadowRoot.querySelector('slot[name="tableHeader"]');
    return {
        slotAssigned: slot.assignedNodes({ flatten: true }).filter(n => n.nodeType === 1).map(n => n.tagName),
        fallbackText: slot.textContent.trim(),
        slotAttrStripped: !document.getElementById('t5').querySelector('[slot="tableHeader"]'),
    };
});
const scopedHeaderRendered = (await page.locator('#t5 thead th').first().innerText()).trim();
scoped.templateTextRendered = scopedDump.bodyHasTemplateText;
scoped.warnedOnce = scopedWarns.length === 1;
// 入口防护生效的判据是「渲染结果」：内置表头标题保持，且宿主写死的插槽文本没有被渲染出来。
// 注意 assignedNodes 可能返回 Vue CE 为 template 生成的 SPAN 占位，不能当作"接管与否"的判据。
check('5.3c', '作用域插槽防护：light DOM 的 scoped slot 不破坏内置渲染',
    scopedHeaderRendered === 'Name' && !scoped.templateTextRendered && scoped.warnedOnce,
    { ...scoped, renderedHeader: scopedHeaderRendered });

// ---------- 5.2 ::part 导出 ----------
const partScrollbar = await page.evaluate(() => {
    const thumb = document.getElementById('t2').shadowRoot.querySelector('.stk-sb-thumb.vertical');
    return { exists: !!thumb, bg: thumb ? getComputedStyle(thumb).backgroundColor : null, part: thumb?.getAttribute('part') };
});
check('5.2a', '::part(scrollbar) 可被宿主定制', partScrollbar.exists && partScrollbar.bg === 'rgb(255, 0, 0)', partScrollbar);

const partContainer = await page.evaluate(() => {
    const c = document.getElementById('t3').shadowRoot.querySelector('.stk-table');
    return { part: c.getAttribute('part'), outline: getComputedStyle(c).outlineColor, outlineWidth: getComputedStyle(c).outlineWidth };
});
check('5.2b', '::part(container) 可被宿主定制', partContainer.outline === 'rgb(0, 128, 0)' && partContainer.outlineWidth === '4px', partContainer);

// ---------- 5.1 主题双路径 ----------
const themeAttr = await page.evaluate(async () => {
    const el = document.getElementById('t3');
    const c = el.shadowRoot.querySelector('.stk-table');
    const before = c.classList.contains('dark');
    el.setAttribute('theme', 'light');
    await new Promise(r => setTimeout(r, 200));
    return { before, afterLight: c.classList.contains('dark'), cls: c.className };
});
check('5.1a', 'theme attribute 切换暗/亮生效', themeAttr.before === true && themeAttr.afterLight === false, themeAttr);

const cssVars = await page.evaluate(() => {
    const c = document.getElementById('t4').shadowRoot.querySelector('.stk-table');
    return {
        thBg: getComputedStyle(c.querySelector('thead th')).backgroundColor,
        trBg: getComputedStyle(c.querySelector('tbody tr')).backgroundColor,
        borderVarOnInner: getComputedStyle(c).getPropertyValue('--border-color').trim(),
    };
});
check('5.1b', '宿主 --stk-* CSS 变量穿透 Shadow 边界定制主题',
    cssVars.thBg === 'rgb(240, 250, 240)' && cssVars.trBg === 'rgb(250, 240, 250)', cssVars);

// ---------- 5.5 主题切换过渡：默认硬切，注入文档级 @property 后可插值 ----------
// 根因：`@property` 的注册作用域是样式表所在 tree scope，写在 shadow 样式表里的注册在 Chrome 下不生效，
// 而主题过渡依赖已注册的自定义属性才可插值 → WC 默认硬切。enableThemeTransition() 把注册补到文档级。
const themeTransition = await page.evaluate(async () => {
    const el = document.getElementById('t5');
    const c = el.shadowRoot.querySelector('.stk-table');
    const th = () => getComputedStyle(c.querySelector('thead th')).backgroundColor;
    const before = th();
    void el.offsetWidth;
    el.setAttribute('theme', 'dark');
    const seen = new Set([before]);
    const t0 = performance.now();
    while (performance.now() - t0 < 700) {
        await new Promise(r => requestAnimationFrame(r));
        seen.add(th());
    }
    const after = th();
    return { distinct: seen.size, intermediates: [...seen].filter(v => v !== before && v !== after).length, before, after };
});
check('5.5a', '未调用 enableThemeTransition 时主题切换为硬切（无中间色）',
    themeTransition.intermediates === 0 && themeTransition.before !== themeTransition.after, themeTransition);

const themeTransitionOn = await page.evaluate(async () => {
    // 复位到亮色再测，避免受上一用例残留状态影响
    const el = document.getElementById('t3');
    el.setAttribute('theme', 'light');
    await new Promise(r => setTimeout(r, 250));
    const ok = window.__wc.enableThemeTransition();
    const c = el.shadowRoot.querySelector('.stk-table');
    const th = () => getComputedStyle(c.querySelector('thead th')).backgroundColor;
    const before = th();
    void el.offsetWidth;
    el.setAttribute('theme', 'dark');
    const seen = new Set([before]);
    const t0 = performance.now();
    while (performance.now() - t0 < 700) {
        await new Promise(r => requestAnimationFrame(r));
        seen.add(th());
    }
    const after = th();
    const intermediates = [...seen].filter(v => v !== before && v !== after);
    // 幂等：第二次调用不再重复注入 style 标签
    const tagsBefore = document.querySelectorAll('style[data-stk-wc]').length;
    window.__wc.enableThemeTransition();
    return {
        ok, distinct: seen.size, intermediates: intermediates.length,
        sample: intermediates[Math.floor(intermediates.length / 2)] || null, before, after,
        idempotent: tagsBefore === document.querySelectorAll('style[data-stk-wc]').length,
    };
});
check('5.5b', '调用 enableThemeTransition 后主题切换出现多帧中间色（且幂等）',
    themeTransitionOn.ok && themeTransitionOn.intermediates > 3 && themeTransitionOn.idempotent, themeTransitionOn);

// ---------- 8.2 原生 HTML 端到端（虚拟滚动 + 排序） ----------
const virtualSmoke = await page.evaluate(async () => {
    const el = document.getElementById('t2');
    const c = el.shadowRoot.querySelector('.stk-table');
    const out = {};
    out.total = el.dataSource.length;
    out.renderedRows = c.querySelectorAll('tbody tr').length;

    c.scrollTop = 50000;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 150))));
    out.scrolledFirstCell = c.querySelector('tbody tr td')?.innerText.trim();
    out.scrollTopAfter = c.scrollTop;

    const sorted = new Promise(res => el.addEventListener('sort-change', e => res(e.detail), { once: true }));
    c.querySelector('thead th.sortable').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const detail = await sorted;
    out.sortDetailIsArray = Array.isArray(detail);
    out.sortDetailLen = detail?.length;
    return out;
});
check('8.2a', '原生 HTML：1 万行只渲染虚拟窗口', virtualSmoke.total === 10000 && virtualSmoke.renderedRows > 0 && virtualSmoke.renderedRows < 300, {
    total: virtualSmoke.total, renderedRows: virtualSmoke.renderedRows,
});
check('8.2b', '原生 HTML：滚动驱动窗口变化', virtualSmoke.scrollTopAfter > 0 && virtualSmoke.scrolledFirstCell !== 'name-0', {
    scrollTopAfter: virtualSmoke.scrollTopAfter, scrolledFirstCell: virtualSmoke.scrolledFirstCell,
});
check('8.2c', '原生 HTML：点击表头排序生效且 detail 为参数数组',
    virtualSmoke.sortDetailIsArray && virtualSmoke.sortDetailLen === 4,
    { sortDetailIsArray: virtualSmoke.sortDetailIsArray, sortDetailLen: virtualSmoke.sortDetailLen });

// 状态断言在未排序、非虚拟的小表 t3 上做
const stateSmoke = await page.evaluate(async () => {
    const el = document.getElementById('t6');
    const c = el.shadowRoot.querySelector('.stk-table');
    const out = {};
    el.setCurrentRow(el.dataSource[3]);
    await new Promise(r => setTimeout(r, 150));
    out.activeRows = c.querySelectorAll('tbody tr.active').length;
    const target = c.querySelector('tbody tr[data-row-key="3"]');
    out.targetRowClass = target ? target.className : 'ROW_NOT_FOUND';
    el.setHighlightDimRow([6]);
    await new Promise(r => setTimeout(r, 150));
    const hr = c.querySelector('tbody tr[data-row-key="6"]');
    out.highlightAnimations = hr ? hr.getAnimations().length : -1;
    out.highlightRowClass = hr ? hr.className : 'NOT_FOUND';
    out.highlightDurationUsed = el.highlightConfig?.duration;
    out.darkThemeApplied = c.classList.contains('dark');
    // t6 的行属性取证：确认 data-row-key 是否真的落在 tr 上
    const anyTr = c.querySelector('tbody tr');
    out.firstRowAttrs = anyTr ? Array.from(anyTr.attributes).map(a => `${a.name}=${a.value}`) : 'NO_TR';
    out.activeRowAttrs = (() => { const a = c.querySelector('tbody tr.active'); return a ? Array.from(a.attributes).map(x => `${x.name}=${x.value}`) : null; })();
    return out;
});
check('8.2d', '原生 HTML：setCurrentRow 行选出生效', stateSmoke.activeRows >= 1, stateSmoke);
check('8.2e', '原生 HTML：高亮动画生效', stateSmoke.highlightAnimations > 0, { highlightAnimations: stateSmoke.highlightAnimations });
check('8.2f', '原生 HTML：暗色主题类生效', stateSmoke.darkThemeApplied === true, { darkThemeApplied: stateSmoke.darkThemeApplied });

// ---------- 事件改名：scroll → stk-scroll（spec R3 要求） ----------
const scrollRename = await page.evaluate(async () => {
    const el = document.getElementById('t2');
    const c = el.shadowRoot.querySelector('.stk-table');
    const raw = [];
    const renamed = [];
    const onRaw = e => raw.push({ isCustom: e instanceof CustomEvent, detail: e instanceof CustomEvent ? e.detail : undefined, target: e.target === el ? 'host' : String(e.target) });
    const onRenamed = e => renamed.push({ isCustom: e instanceof CustomEvent, len: Array.isArray(e.detail) ? e.detail.length : null, keys: e.detail && e.detail[1] ? Object.keys(e.detail[1]) : null });
    el.addEventListener('scroll', onRaw);
    el.addEventListener('stk-scroll', onRenamed);
    c.scrollTop = 1200;
    await new Promise(r => setTimeout(r, 250));
    c.scrollLeft = 60;
    await new Promise(r => setTimeout(r, 250));
    const x = [];
    const onX = e => x.push(Array.isArray(e.detail) ? e.detail.length : null);
    el.addEventListener('stk-scroll-x', onX);
    c.scrollLeft = 160;
    await new Promise(r => setTimeout(r, 250));
    el.removeEventListener('scroll', onRaw);
    el.removeEventListener('stk-scroll', onRenamed);
    el.removeEventListener('stk-scroll-x', onX);
    // 组件发出的 scroll 必须已被拦下：host 上不应收到带数组 detail 的 CustomEvent
    const polluted = raw.filter(r => r.isCustom && Array.isArray(r.detail));
    return { rawCount: raw.length, pollutedCount: polluted.length, renamedCount: renamed.length, sample: renamed[0] || null, xCount: x.length };
});
check('5.4', 'scroll 改名为 stk-scroll 且不污染宿主上的原生 scroll',
    scrollRename.pollutedCount === 0 && scrollRename.renamedCount > 0 && scrollRename.sample && scrollRename.sample.len === 2 && scrollRename.sample.keys.includes('startIndex') && scrollRename.xCount > 0,
    scrollRename);

// ---------- 样式隔离回归 ----------
const iso = await page.evaluate(() => {
    const c = document.getElementById('t2').shadowRoot.querySelector('.stk-table');
    const td = c.querySelector('tbody tr td');
    const wrap = document.getElementById('wrap');
    return {
        innerTdBorder: getComputedStyle(td).borderLeftWidth,
        innerTableBorder: getComputedStyle(c.querySelector('table')).borderLeftWidth,
        hostDivBorder: getComputedStyle(wrap).borderLeftWidth,
        docLevelStkRules: Array.from(document.styleSheets).flatMap(s => {
            try { return Array.from(s.cssRules).filter(r => (r.selectorText || '').includes('.stk-table')).length; } catch { return []; }
        }).reduce((a, b) => a + b, 0),
    };
});
check('8.4a', '样式隔离：宿主全局 td/table 样式不侵入、组件样式不外泄',
    parseFloat(iso.innerTdBorder) !== 4 && parseFloat(iso.innerTableBorder) !== 5 && parseFloat(iso.hostDivBorder) === 3 && iso.docLevelStkRules === 0, iso);

check('SUITE', '浏览器回归无控制台报错', consoleErrors.length === 0, { consoleErrors: consoleErrors.slice(0, 6) });

const pass = results.filter(r => r.verdict === 'PASS').length;
console.log('\n===== BROWSER SUITE SUMMARY =====');
console.log(`${pass}/${results.length} PASS`);
for (const r of results) console.log(`  ${r.verdict.padEnd(4)} ${r.id} ${r.title}`);
await page.screenshot({ path: path.join(__dirname, 'wc-browser-screenshot.png') });
await browser.close();
srv.close();
process.exit(pass === results.length ? 0 : 1);
