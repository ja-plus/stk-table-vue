/**
 * Vapor vs VDOM 浏览器端性能对比基准（真实 Chrome / Playwright）
 *
 * 用法：node test/perf/vapor-bench.mjs --root=/path/to/worktree --label=vapor [--rounds=5] [--port=5311]
 *
 * 对指定代码根目录的 test/perf/vapor-app 基准页启动 Vite dev server，测量：
 * - mount：组件创建 + 首屏渲染耗时（1 次预热 + ROUNDS 次取中位数）
 * - scroll：同步驱动 rAF 后，滚动 → 虚拟窗口更新 → Vue 调度/补丁的纯 JS 耗时 + DOM mutation 数
 * - updateCells：实时数据批量更新后的响应式 patch 耗时
 * 每个场景前重载页面，避免卸载残留影响；输出单行 JSON，便于多轮交错 A/B 对比。
 */
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');

function arg(name, fallback) {
    const hit = process.argv.find(a => a.startsWith(`--${name}=`));
    return hit ? hit.slice(name.length + 3) : fallback;
}
const ROOT = path.resolve(arg('root', REPO_ROOT));
const LABEL = arg('label', 'vapor');
const ROUNDS = Number(arg('rounds', '5'));
const PORT = Number(arg('port', '5311'));

function median(values) {
    const sorted = [...values].sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)];
}

const SCENARIOS = {
    vertical_10k_10col: { rowCount: 10000, colCount: 10 },
    non_virtual_500: { rowCount: 500, colCount: 5, virtual: false },
    merge_3k: { rowCount: 3000, colCount: 8, mergeCells: true },
    multi_header_3k: { rowCount: 3000, colCount: 8, multiHeader: true },
    virtualX_2000_15col: { rowCount: 2000, colCount: 15, virtualX: true },
};

async function main() {
    // vite.config.ts 内 `path.resolve('src')` 基于 process.cwd() 解析，
    // 基准其他 worktree 时必须先切到目标根目录，否则 alias 会指向当前仓库源码。
    process.chdir(ROOT);
    const server = await createServer({
        root: ROOT,
        configFile: path.resolve(ROOT, 'vite.config.ts'),
        server: { port: PORT, strictPort: true, fs: { allow: [ROOT, REPO_ROOT] } },
        logLevel: 'silent',
    });
    await server.listen();

    const browser = await chromium.launch({
        executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--enable-precise-memory-info'],
        headless: true,
    });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => {
        if (errors.length < 5) errors.push(e.message);
    });

    const url = `http://localhost:${PORT}/test/perf/vapor-app/index.html`;
    async function reload() {
        await page.goto(url);
        await page.waitForFunction(() => window.__ready === true, { timeout: 15000 });
    }

    const result = { label: LABEL, root: ROOT, mount: {}, scroll: {}, updateCells: {}, stats: {}, heapMB: {}, errors };

    for (const [name, opts] of Object.entries(SCENARIOS)) {
        await reload();
        await page.evaluate(o => window.__mount(o), opts); // warmup
        const times = [];
        for (let i = 0; i < ROUNDS; i++) {
            times.push(await page.evaluate(o => window.__mount(o), opts));
        }
        result.mount[name] = +median(times).toFixed(2);
        result.stats[name] = await page.evaluate(() => window.__stats());
        const heap = await page.evaluate(() => (performance.memory ? performance.memory.usedJSHeapSize / 1024 / 1024 : 0));
        result.heapMB[name] = +heap.toFixed(1);
    }

    // 纵向滚动 60 帧（每帧 300px）
    {
        await reload();
        await page.evaluate(o => window.__mount(o), { rowCount: 10000, colCount: 10 });
        await page.evaluate(() => window.__scroll('y', 10, 300)); // warmup
        const runs = [];
        for (let i = 0; i < ROUNDS; i++) {
            await page.evaluate(o => window.__mount(o), { rowCount: 10000, colCount: 10 });
            runs.push(await page.evaluate(() => window.__scroll('y', 60, 300)));
        }
        result.scroll.scrollY_10k = {
            ms: +median(runs.map(r => r.ms)).toFixed(2),
            mutations: Math.round(median(runs.map(r => r.mutations))),
        };
    }

    // 横向滚动 60 帧（virtualX，每帧 200px）
    {
        await reload();
        await page.evaluate(o => window.__mount(o), { rowCount: 2000, colCount: 15, virtualX: true });
        await page.evaluate(() => window.__scroll('x', 10, 200));
        const runs = [];
        for (let i = 0; i < ROUNDS; i++) {
            await page.evaluate(o => window.__mount(o), { rowCount: 2000, colCount: 15, virtualX: true });
            runs.push(await page.evaluate(() => window.__scroll('x', 60, 200)));
        }
        result.scroll.scrollX_virtualX = {
            ms: +median(runs.map(r => r.ms)).toFixed(2),
            mutations: Math.round(median(runs.map(r => r.mutations))),
        };
    }

    // 实时数据更新：30 轮 × 每轮 50 行
    {
        await reload();
        const runs = [];
        for (let i = 0; i < ROUNDS; i++) {
            await page.evaluate(o => window.__mount(o), { rowCount: 10000, colCount: 10 });
            runs.push(await page.evaluate(() => window.__updateCells(30, 50)));
        }
        result.updateCells.realtime_30x50 = {
            ms: +median(runs.map(r => r.ms)).toFixed(2),
            mutations: Math.round(median(runs.map(r => r.mutations))),
        };
    }

    await browser.close();
    await server.close();

    console.log(JSON.stringify(result));
}

main().catch(e => {
    console.error(e);
    process.exit(1);
});
