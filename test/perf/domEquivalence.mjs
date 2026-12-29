/**
 * DOM 渲染器与 Vue 模板渲染器输出等价性校验（真实 Chrome）。
 * 对比 tbody 结构、属性、文本、虚拟窗口、单元格位置与尺寸，并验证换窗和渲染器切换。
 * 运行：pnpm test:flash
 */
import { chromium, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const PORT = 5193;

const server = await createServer({
    root: ROOT,
    configFile: path.resolve(ROOT, 'vite.config.ts'),
    server: { port: PORT, strictPort: true },
    logLevel: 'silent',
});
await server.listen();
const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    headless: true,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));

const scenarios = [
    { id: 'virtualY_10col', opts: { colCount: 10, rowCount: 5000, virtualX: false, fixedLeft: false, fixedRight: false }, scroll: { axis: 'y', top: 3000 } },
    { id: 'virtualY_30col_fixed', opts: { colCount: 30, rowCount: 5000, virtualX: false, fixedLeft: true, fixedRight: true }, scroll: { axis: 'y', top: 3000 } },
    { id: 'virtualX_30col', opts: { colCount: 30, rowCount: 1000, virtualX: true, fixedLeft: true, fixedRight: true }, scroll: { axis: 'x', left: 2400 } },
    { id: 'virtualY_customCell', opts: { colCount: 10, rowCount: 5000, virtualX: false, fixedLeft: true, fixedRight: false, customCell: true }, scroll: { axis: 'y', top: 3000 } },
    { id: 'autoRowHeight', opts: { colCount: 10, rowCount: 5000, virtualX: false, fixedLeft: false, fixedRight: false, autoRowHeight: true }, scroll: { axis: 'y', top: 4000 } },
    { id: 'non_virtual_300x10', opts: { colCount: 10, rowCount: 300, virtual: false, virtualX: false, fixedLeft: true, fixedRight: false }, scroll: null },
    { id: 'stripe_fixed_xy', opts: { colCount: 40, rowCount: 500, virtualX: true, fixedLeft: true, fixedRight: true, stripe: true } },
    { id: 'colspan_xy', opts: { colCount: 40, rowCount: 500, virtualX: true, fixedLeft: false, fixedRight: false, merge: true } },
    { id: 'stateful_fixed_xy', opts: { colCount: 40, rowCount: 500, virtualX: true, fixedLeft: true, fixedRight: true, statefulCell: true } },
];

const normalize = () => {
    const tbody = document.querySelector('.stk-tbody-main');
    const normStyle = s => (s || '').split(';').map(x => x.trim()).filter(Boolean).sort().join(';').replace(/\s+/g, ' ');
    const ser = n => {
        if (n.nodeType === 8) return '';
        if (n.nodeType === 3) return n.textContent;
        if (n.nodeType !== 1) return '';
        const attrs = {};
        for (const a of n.attributes) {
            if (a.name === 'id') attrs[a.name] = a.value.replace(/^stk[^-]+-/, 'stk-');
            else if (a.name === 'style') attrs[a.name] = normStyle(a.value);
            else attrs[a.name] = a.value;
        }
        const keys = Object.keys(attrs).sort();
        return {
            tag: n.tagName,
            attrs: keys.map(k => [k, attrs[k]]),
            children: [...n.childNodes].map(ser).filter(x => x !== ''),
        };
    };
    const table = document.querySelector('.stk-table');
    const layout = [...tbody.querySelectorAll('td')].map(td => {
        const { x, y, width, height } = td.getBoundingClientRect();
        return [x, y, width, height];
    });
    const heights = [...tbody.querySelectorAll('tr[data-row-key]')].map(tr => Math.round(tr.getBoundingClientRect().height));
    return { window: window.__readVirtualWindow(), heights, width: table.scrollWidth, layout, tree: ser(tbody) };
};

/** 等待虚拟窗口连续 3 帧稳定，吸收 ResizeObserver / autoRowHeight 二次测量等异步时序 */
function waitStable() {
    return page.evaluate(
        () =>
            new Promise((resolve, reject) => {
                let last = '';
                let quiet = 0;
                let frames = 0;
                function tick() {
                    const cur = window.__readVirtualWindow();
                    if (cur === last) quiet++;
                    else {
                        quiet = 0;
                        last = cur;
                    }
                    if (quiet >= 3) resolve();
                    else if (++frames > 120) reject(new Error(`虚拟窗口未稳定: ${cur}`));
                    else requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            })
    );
}

const table = page.locator('.stk-table');
async function checkMode(flash) {
    await waitStable();
    expect(await table.evaluate(el => el.__vueParentComponent.setupState.flashEnabled)).toBe(flash);
}

async function snapshots(s, flash) {
    await page.evaluate(o => window.__initScenario(o), { ...s.opts, flash });
    await checkMode(flash);
    const results = [];
    const counter = table.locator('tr[data-row-key="5"] td[data-col-key="col0"] button');
    if (s.opts.statefulCell) {
        await counter.click();
        await page.mouse.move(1279, 799);
        await page.evaluate(() => window.__updateOneRow(5));
        await expect(counter).toHaveText('r5c0!:1');
    }
    const positions = s.opts.statefulCell ? [[1200, 56], [2400, 2800], [0, 0]]
        : s.opts.merge || s.opts.stripe ? [[0, 3300], [1200, 3300], [3360, 56], [0, 0]]
        : [[s.scroll?.left ?? 0, s.scroll?.top ?? 0]];
    for (const [left, top] of positions) {
        await table.evaluate((el, pos) => el.scrollTo(pos), { left, top });
        await checkMode(flash);
        if (s.opts.merge || s.opts.stripe || s.opts.statefulCell) {
            expect(await table.evaluate(el => [el.scrollLeft, el.scrollTop, el.scrollWidth])).toEqual([left, top, s.opts.colCount * 120]);
        }
        if (s.opts.merge && left < 3120) {
            const anchor = table.locator('tbody td[data-col-key="col2"][colspan="24"]').first();
            await expect(anchor).toBeVisible();
            expect(await anchor.evaluate(el => el.offsetWidth)).toBe(24 * 120);
        }
        if (s.opts.statefulCell) {
            if (top === 2800) await expect(counter).toHaveCount(0);
            else await expect(counter).toHaveText(top ? 'r5c0!:1' : 'r5c0!:0');
        }
        results.push(await page.evaluate(normalize));
    }
    if (s.opts.statefulCell) {
        for (const enabled of [!flash, flash]) {
            await page.evaluate(value => window.__setFlash(value), enabled);
            await checkMode(enabled);
            await expect(counter).toHaveText('r5c0!:0');
            results.push(await page.evaluate(normalize));
        }
    }
    return results;
}

try {
    await page.goto(`http://localhost:${PORT}/test/perf/browser-app/index.html`);
    await page.waitForFunction(() => window.__ready === true);
    for (const s of scenarios) {
        console.log(s.id);
        const dom = await snapshots(s, true);
        const vue = await snapshots(s, false);
        for (const [i, state] of dom.entries()) {
            const a = JSON.stringify(state);
            const b = JSON.stringify(vue[i]);
            if (a === b) continue;
            let j = 0;
            while (a[j] === b[j]) j++;
            const context = str => str.slice(Math.max(0, j - 100), j + 180);
            throw new Error(`${s.id} 第 ${i + 1} 步不同\nFlash: ${context(a)}\nVue: ${context(b)}`);
        }
    }
    expect(errors).toEqual([]);
    console.log(`✅ ${scenarios.length} 个场景 DOM/Vue 渲染输出等价`);
} finally {
    await browser.close();
    await server.close();
}
