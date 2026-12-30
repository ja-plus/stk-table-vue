import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);

test('Vapor 表体按列复用组件，更新行数据并在销毁时卸载', async ({ page }) => {
    const files = {
        '/vue.js': require.resolve('vue/dist/vue.runtime-with-vapor.esm-browser.js'),
        '/StkTable.js': fileURLToPath(new URL('../../lib/StkTable.js', import.meta.url)),
        '/index.js': fileURLToPath(new URL('../../lib/stk-table-vue.js', import.meta.url)),
    };
    await page.route('**/*', route => {
        const path = files[new URL(route.request().url()).pathname];
        if (path) return route.fulfill({ path, contentType: 'text/javascript' });
        return route.fulfill({ contentType: 'text/html', body: '<script type="importmap">{"imports":{"vue":"/vue.js"}}</script><div id="app"></div>' });
    });
    await page.goto('/');
    await page.addStyleTag({ path: fileURLToPath(new URL('../../lib/style.css', import.meta.url)) });
    await page.evaluate(async () => {
        const { createApp, h, vaporInteropPlugin } = await import('/vue.js');
        const { StkTable, reuseCustomCell } = await import('/index.js');
        window.live = 0;
        const Cell = {
            props: ['row'],
            setup(props) {
                window.live++;
                return () => h('span', { class: 'probe' }, String(props.row.id));
            },
            unmounted() { window.live--; },
        };
        const columns = [
            { dataIndex: 'id', customCell: reuseCustomCell(Cell) },
            { dataIndex: 'name', customCell: Cell },
        ];
        const dataSource = Array.from({ length: 300 }, (_, id) => ({ id }));
        window.app = createApp({ render: () => h(StkTable, { columns, dataSource, virtual: true, rowKey: 'id', style: 'height:280px' }) });
        window.app.use(vaporInteropPlugin).mount('#app');
    });
    const cells = page.locator('.probe');
    await expect(cells.first()).toHaveText('0');
    await page.evaluate(() => {
        window.before = new Set(document.querySelectorAll('.probe'));
        const el = document.querySelector('.stk-table');
        el.scrollTop = 2800;
        el.dispatchEvent(new Event('scroll'));
    });
    await expect(cells.first()).toHaveText('100');
    await expect(cells.nth(1)).toHaveText('100');
    expect(await cells.evaluateAll(nodes => nodes.every((node, i) => window.before.has(node) === (i % 2 === 0)))).toBe(true);
    await page.evaluate(() => window.app.unmount());
    expect(await page.evaluate(() => window.live)).toBe(0);
});
