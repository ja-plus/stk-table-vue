/**
 * DOM 渲染器与 Vue 模板渲染器输出等价性校验（真实 Chrome）。
 * 对比同一场景、同一滚动位置下：tbody 结构/属性/文本、虚拟窗口状态、行高。
 * 运行：node test/perf/domEquivalence.mjs
 */
import { chromium } from '@playwright/test';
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
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    headless: true,
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(`http://localhost:${PORT}/test/perf/browser-app/index.html`);
await page.waitForFunction(() => window.__ready === true);

const scenarios = [
    { id: 'virtualY_10col', opts: { colCount: 10, rowCount: 5000, virtualX: false, fixedLeft: false, fixedRight: false }, scroll: { axis: 'y', top: 3000 } },
    { id: 'virtualY_30col_fixed', opts: { colCount: 30, rowCount: 5000, virtualX: false, fixedLeft: true, fixedRight: true }, scroll: { axis: 'y', top: 3000 } },
    { id: 'virtualX_30col', opts: { colCount: 30, rowCount: 1000, virtualX: true, fixedLeft: true, fixedRight: true }, scroll: { axis: 'x', left: 2400 } },
    { id: 'virtualY_customCell', opts: { colCount: 10, rowCount: 5000, virtualX: false, fixedLeft: true, fixedRight: false, customCell: true }, scroll: { axis: 'y', top: 3000 } },
    { id: 'autoRowHeight', opts: { colCount: 10, rowCount: 5000, virtualX: false, fixedLeft: false, fixedRight: false, autoRowHeight: true }, scroll: { axis: 'y', top: 4000 } },
    { id: 'non_virtual_300x10', opts: { colCount: 10, rowCount: 300, virtual: false, virtualX: false, fixedLeft: true, fixedRight: false }, scroll: null },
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
    const state = document.querySelector('.stk-table').__vueParentComponent?.setupState;
    const read = k => {
        const t = state?.[k];
        const v = t?.value ?? t;
        return v ? `${v.startIndex},${v.endIndex},${v.offsetLeft ?? v.offsetTop}` : '';
    };
    const heights = [...tbody.querySelectorAll('tr[data-row-key]')].map(tr => Math.round(tr.getBoundingClientRect().height));
    return { tree: ser(tbody), window: `${read('virtualScrollX')}|${read('virtualScroll')}`, heights };
};

/** 等待虚拟窗口连续 3 帧稳定，吸收 ResizeObserver / autoRowHeight 二次测量等异步时序 */
function waitStable() {
    return page.evaluate(
        () =>
            new Promise(resolve => {
                let last = '';
                let quiet = 0;
                let frames = 0;
                function tick() {
                    const state = document.querySelector('.stk-table')?.__vueParentComponent?.setupState;
                    const read = key => {
                        const t = state?.[key];
                        const v = t?.value ?? t;
                        return v ? `${v.startIndex},${v.endIndex},${v.offsetLeft ?? v.offsetTop}` : '';
                    };
                    const cur = `${read('virtualScrollX')}|${read('virtualScroll')}`;
                    if (cur === last) quiet++;
                    else {
                        quiet = 0;
                        last = cur;
                    }
                    if (quiet >= 3 || ++frames > 120) resolve();
                    else requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
            })
    );
}

async function snapshot(vueBody, s) {
    await page.evaluate(o => window.__initScenario(o), { ...s.opts, domBody: !vueBody });
    await page.waitForTimeout(60);
    await waitStable();
    if (s.scroll) {
        await page.evaluate(scroll => {
            const el = document.querySelector('.stk-table');
            if (scroll.axis === 'y') el.scrollTop = scroll.top;
            else el.scrollLeft = scroll.left;
            el.dispatchEvent(new Event('scroll'));
        }, s.scroll);
        await waitStable();
    }
    return page.evaluate(normalize);
}

let pass = true;
for (const s of scenarios) {
    const dom = await snapshot(false, s);
    const vue = await snapshot(true, s);
    const jsonEq = JSON.stringify(dom) === JSON.stringify(vue);
    console.log(`${jsonEq ? '✅' : '❌'} ${s.id}  (rows=${dom.heights.length}, window=${dom.window})`);
    if (!jsonEq) {
        pass = false;
        const dump = (label, obj) => console.log(label, JSON.stringify(obj).slice(0, 1000));
        if (JSON.stringify(dom.window) !== JSON.stringify(vue.window)) {
            dump('dom window:', dom.window);
            dump('vue window:', vue.window);
            dump('dom heights:', dom.heights);
            dump('vue heights:', vue.heights);
        } else if (JSON.stringify(dom.heights) !== JSON.stringify(vue.heights)) {
            dump('dom heights:', dom.heights);
            dump('vue heights:', vue.heights);
        } else {
            // 找出树的第一处差异
            const a = JSON.stringify(dom.tree);
            const b = JSON.stringify(vue.tree);
            let i = 0;
            while (i < a.length && i < b.length && a[i] === b[i]) i++;
            console.log('diff at', i);
            console.log('dom:', a.slice(Math.max(0, i - 120), i + 240));
            console.log('vue:', b.slice(Math.max(0, i - 120), i + 240));
        }
    }
}
await browser.close();
await server.close();
console.log(pass ? '\n✅ DOM/Vue 渲染输出等价' : '\n❌ 存在差异');
process.exit(pass ? 0 : 1);
