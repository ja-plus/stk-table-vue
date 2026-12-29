import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5210/stk-table-vue/';

export default defineConfig({
    testMatch: '**/*.browser.mjs',
    workers: 2,
    fullyParallel: true,
    outputDir: '../../test-results',
    webServer: {
        command: 'pnpm exec vitepress preview docs-src --host 127.0.0.1 --port 5210',
        cwd: process.cwd(),
        url: baseURL,
    },
    use: {
        baseURL,
        viewport: { width: 1440, height: 900 },
        launchOptions: { executablePath: process.env.CHROME_PATH },
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
    },
});
