import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
import vue from '@vitejs/plugin-vue';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

const seconds = Number(process.argv[2] ?? 1800);
assert(Number.isFinite(seconds) && seconds >= 10);
const dir = 'test/perf/results';
mkdirSync(dir, { recursive: true });
const config = { configFile: false, logLevel: 'error', build: { outDir: `${dir}/memory-app` } };
const entry = 'test/perf/browser-app/memory.html';
await build({ ...config, plugins: [vue()], build: { ...config.build, rollupOptions: { input: entry } } });
const server = await preview({ ...config, preview: { host: '127.0.0.1', port: 5194, strictPort: true } });
const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
});

async function run(flash) {
    const mode = flash ? 'flash' : 'vue';
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:5194/${entry}`);
    const cdp = await page.context().newCDPSession(page);
    const samples = [];
    let start = performance.now();
    async function sample(phase) {
        await cdp.send('HeapProfiler.collectGarbage');
        const { usedSize } = await cdp.send('Runtime.getHeapUsage');
        const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters');
        const data = await page.evaluate(() => window.measure());
        const elapsed = (performance.now() - start) / 1000;
        const prev = samples.at(-1);
        const fps = phase === 'run' ? Math.round((data.frames - prev.frames) / (elapsed - prev.elapsed)) : null;
        const result = { phase, elapsed, heapMiB: +(usedSize / 1048576).toFixed(2), nodes, jsEventListeners, fps, ...data };
        samples.push(result);
        writeFileSync(`${dir}/memory-${mode}.json`, JSON.stringify({ mode, seconds, samples, errors }, null, 2));
        console.log(mode, JSON.stringify(result));
        assert.deepEqual(errors, []);
        return result;
    }
    const baseline = await sample('empty');
    await page.evaluate(flag => window.start(flag), flash);
    start = performance.now();
    assert.equal((await sample('mount')).flash, flash);
    const step = Math.min(60, seconds / 5);
    for (let i = 1; i <= Math.ceil(seconds / step); i++) {
        await delay(Math.max(0, Math.min(i * step, seconds) * 1000 - (performance.now() - start)));
        await sample('run');
    }
    await page.evaluate(() => window.stopTest());
    await delay(2000);
    const final = await sample('unmount');
    assert.equal(final.live, 0);
    assert.equal(final.detached, 0);
    assert.equal(final.jsEventListeners, baseline.jsEventListeners);
    assert.equal(final.nodes, baseline.nodes);
    assert.ok(final.updates > 0 && final.frames > 0);
    await page.close();
}

try {
    await Promise.all([run(true), run(false)]);
} finally {
    await browser.close();
    await server.close();
}
