import { expect, test } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// 使用文档中的组件路径定位示例，避免页面调整顺序后测错表格。
const widths = new Map([
    ['basic/merge-cells/MergeCellsColVirtual/Special.vue', 2670],
    ['basic/merge-cells/MergeCellsColVirtual/HugeColspan.vue', 19980],
]);
const huge = 'demos/HugeData/index.vue';
const editable = 'advanced/custom-cells/EditableCell/index.vue';
const multiSort = 'basic/sort/MultiSort.vue';
const checkbox = 'advanced/custom-cells/CheckboxCell/CheckboxComponentCell.vue';
const reuse = 'demos/ReuseCustomCell/index.vue';
const fixed = 'basic/fixed/FixedVirtual.vue';
const wide = 'advanced/virtual/VirtualX.vue';
const lazy = 'demos/LazyLoad/index.vue';
const coreDemos = new Set([huge, editable, multiSort, checkbox, reuse, fixed, wide, lazy, ...widths.keys()]);

async function checkFixedLayout(table) {
    // 缩窄容器模拟侧栏展开，让左右固定列同时吸附。
    await table.evaluate(el => (el.style.width = '480px'));
    await table.evaluate(el => el.scrollTo(300, el.scrollHeight));
    const last = table.locator('tr[data-row-key="105"]');
    await expect(last.locator('td[data-col-key="name"]')).toHaveText('John Brown105');
    const layoutErrors = () => table.evaluate(el => {
        const box = el.getBoundingClientRect();
        const left = box.left + el.clientLeft;
        const top = box.top + el.clientTop;
        const rect = selector => el.querySelector(selector).getBoundingClientRect();
        const errors = { scrollLeft: el.scrollLeft - 300, bottom: rect('tr[data-row-key="105"]').bottom - top - el.clientHeight };
        for (const key of ['name', 'email', 'operation']) {
            const head = rect(`th[data-col-key="${key}"]`);
            const cell = rect(`tr[data-row-key="105"] td[data-col-key="${key}"]`);
            errors[`${key}.top`] = head.top - top;
            errors[`${key}.left`] = head.left - cell.left;
            errors[`${key}.right`] = head.right - cell.right;
            // 姓名前还有 50px 的固定序号列。
            if (key === 'name') errors.fixedLeft = cell.left - left - 50;
            if (key === 'operation') errors.fixedRight = cell.right - left - el.clientWidth;
        }
        return Object.entries(errors).filter(([, delta]) => Math.abs(delta) > 1);
    });
    await expect.poll(layoutErrors).toEqual([]);
    await table.evaluate(el => el.scrollTo(0, 0));
    await expect(table.locator('tr[data-row-key="1"] td[data-col-key="name"]')).toHaveText('John Brown');
}

async function checkLazyLoad(container, table) {
    const name = id => table.locator(`tr[data-row-key="${id}"] td[data-col-key="name"]`);
    await table.evaluate(el => el.scrollTo(0, 0));
    await expect(name(1)).toHaveText('User1');
    await table.evaluate(el => el.scrollTo(0, el.scrollHeight));
    await expect(name(100000)).toHaveText('User100000');
    await expect(container.locator('footer')).toContainText('Loaded Count: 200');
    await container.getByRole('button', { name: 'GC', exact: true }).click();
    await expect(container.locator('footer')).toContainText('Loaded Count: 100');
    await expect(name(100000)).toHaveText('User100000');
    await table.evaluate(el => el.scrollTo(0, 0));
    await expect(name(1)).toHaveText('User1');
    await expect(container.locator('footer')).toContainText('Loaded Count: 200');
}

async function checkTable(table, demo) {
    await expect(table).toBeVisible();
    const initial = await table.evaluate(el => ({
        width: el.querySelector('.stk-table-main').offsetWidth,
        hasRows: !!el.querySelector('tbody tr[data-row-key]'),
        maxY: el.scrollHeight - el.clientHeight,
        maxX: el.scrollWidth - el.clientWidth,
    }));
    const width = widths.get(demo) ?? initial.width;
    const top = demo === huge ? 3300 : Math.min(initial.maxY, 180);
    if (demo === huge || widths.has(demo)) {
        expect(initial.hasRows).toBe(true);
        expect(initial.maxY).toBeGreaterThanOrEqual(demo === huge ? 3300 : 180);
        expect(initial.maxX).toBeGreaterThan(0);
    }
    const positions = [[0, 0]];
    if (top) positions.push([0, top]);
    if (initial.maxX) positions.push([Math.min(initial.maxX, 240), 0]);
    for (const [left, y] of positions) {
        await test.step(`${demo} scroll(${left}, ${y})`, async () => {
            await table.evaluate(
                async (el, pos) => {
                    el.scrollTo(pos);
                    // 滚动事件与虚拟窗口更新可能分属不同帧。
                    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                },
                { left, top: y },
            );
            const state = await table.evaluate(el => {
                const box = el.getBoundingClientRect();
                const visible = [...el.querySelectorAll('tbody .table-cell-wrapper')].some(cell => {
                    const r = cell.getBoundingClientRect();
                    return (
                        r.width &&
                        r.height &&
                        r.bottom > box.top &&
                        r.top < box.bottom &&
                        r.right > box.left &&
                        r.left < box.right &&
                        (cell.textContent.trim() || cell.childElementCount)
                    );
                });
                return { width: el.querySelector('.stk-table-main').offsetWidth, visible, top: el.scrollTop, left: el.scrollLeft };
            });
            if (initial.hasRows) expect(state.visible, JSON.stringify(state)).toBe(true);
            if (demo === huge || widths.has(demo)) {
                expect(state).toMatchObject({ width, top: y, left });
            } else if (y) {
                expect(Math.abs(state.width - width)).toBeLessThanOrEqual(Math.max(40, width * 0.2));
            }
        });
    }
}

for (const dir of ['main', 'demos']) {
    const root = join('docs-src', dir);
    for (const file of readdirSync(root, { recursive: true }).sort()) {
        if (!file.endsWith('.md')) continue;
        const md = readFileSync(join(root, file), 'utf8');
        const demos = [...md.matchAll(/<demo\b[^>]*\bvue="([^"]+)"/g)].map(m => m[1]);
        if (!demos.length) continue;
        const url = `${dir}/${file.replaceAll('\\', '/').replace(/\.md$/, '.html')}`;
        const core = demos.some(d => coreDemos.has(d));
        test(url, { tag: core ? '@core' : '@docs' }, async ({ page, baseURL }) => {
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            page.on('console', msg => {
                if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource:')) errors.push(msg.text());
            });
            page.on('response', res => {
                if (res.status() >= 400 && res.url().startsWith(baseURL)) errors.push(`${res.status()} ${res.url()}`);
            });
            await page.goto(url, { waitUntil: 'domcontentloaded' });
            const containers = page.locator('.vitepress-demo-plugin__container');
            await expect(containers).toHaveCount(demos.length);
            for (const [i, demo] of demos.entries()) {
                const tables = containers.nth(i).locator('.stk-table');
                await expect(tables.first(), demo).toBeVisible();
                for (const table of await tables.all()) await checkTable(table, demo);
                if (demo === fixed) {
                    await checkFixedLayout(tables);
                } else if (demo === lazy) {
                    await checkLazyLoad(containers.nth(i), tables);
                } else if (demo === wide) {
                    await tables.scrollIntoViewIfNeeded();
                    await tables.evaluate(el => el.scrollTo(el.scrollWidth, 0));
                    await expect(tables.locator('th[data-col-key="column-4999"]')).toBeInViewport();
                    await tables.evaluate(el => el.scrollTo(0, 0));
                    await expect(tables.locator('td[data-col-key="name"]').first()).toHaveText('Jack');
                    await expect(tables.locator('th[data-col-key="column-4999"]')).toHaveCount(0);
                } else if (demo === reuse) {
                    const instances = () => tables.locator('tbody [data-instance]').evaluateAll(nodes => nodes.map(node => node.dataset.instance));
                    const before = await instances();
                    expect(before.length).toBeGreaterThan(1);
                    await containers.nth(i).getByRole('button', { name: 'ID 100' }).click();
                    await expect(tables.locator('tr[data-row-key="100"]')).toBeVisible();
                    const after = await instances();
                    expect(before).not.toContain(after[0]);
                    expect(before).toContain(after[1]);
                    await expect(tables.locator('tr[data-row-key="101"] [data-instance]').last()).toContainText('Open');
                } else if (demo === editable) {
                    const cell = tables.locator('.stk-editable-cell').first();
                    await cell.dblclick();
                    await cell.locator('input').fill('Edited');
                    await cell.locator('input').press('Enter');
                    await expect(cell).toHaveText('Edited');
                } else if (demo === checkbox) {
                    const box = tables.locator('td[data-col-key="chkNaive"] .n-checkbox').first();
                    const checked = await box.getAttribute('aria-checked');
                    await box.click();
                    await expect(box).toHaveAttribute('aria-checked', checked === 'true' ? 'false' : 'true');
                } else if (demo === multiSort) {
                    let message;
                    page.once('dialog', dialog => {
                        message = dialog.message();
                        return dialog.accept();
                    });
                    await containers.nth(i).getByRole('button', { name: 'Get Sort Info' }).click();
                    expect(message).toContain('Sort States: []');
                }
            }
            expect(errors).toEqual([]);
        });
    }
}
