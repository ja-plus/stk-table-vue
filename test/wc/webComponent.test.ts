/**
 * @vitest-environment happy-dom
 *
 * Web Component 入口的单元用例（openspec task 6.1）。
 * 覆盖：注册幂等、attribute 同步（含 boolean 无值 / 移除）、事件 detail 载荷、expose 方法代理。
 *
 * 测的是 `src/wc/index.ts` 源码入口而非 `lib-wc/` 产物：vitest 由 vite 驱动，
 * `?inline` 与 vue 插件均可复用，且与其余用例共用同一个 Vue 实例。
 * Shadow DOM 下的样式隔离 / ::part / 插槽等行为断言在真实浏览器里覆盖（见同目录 wc-browser.mjs）。
 */
import { afterAll, describe, expect, it, vi } from 'vitest';
import { DEFAULT_TAG, defineStkTable, StkTableElement } from '../../src/wc/index';

type AnyEl = any;

const TAG = 'stk-table';

let host: AnyEl;

afterAll(() => {
    host?.remove();
});

function mount(attrs: Record<string, string> = {}): AnyEl {
    host?.remove();
    const el = document.createElement(TAG) as AnyEl;
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    el.columns = [
        { title: 'Name', dataIndex: 'name', width: 120, sorter: true },
        { title: 'Age', dataIndex: 'age', width: 80 },
    ];
    el.dataSource = [
        { id: 1, name: 'a', age: 1 },
        { id: 2, name: 'b', age: 2 },
    ];
    el.rowKey = 'id';
    document.body.appendChild(el);
    return el;
}

/** 等待 Vue CE 完成挂载（connectedCallback 内同步 mount，属性变化经 microtask 落盘） */
async function settle(times = 3) {
    for (let i = 0; i < times; i++) await Promise.resolve();
    await new Promise(r => setTimeout(r, 0));
}

describe('元素注册与幂等守卫', () => {
    it('模块加载即注册 stk-table', () => {
        expect(customElements.get(TAG)).toBeTruthy();
    });

    it('重复调用 defineStkTable 不抛错且返回同一个类', () => {
        expect(() => defineStkTable()).not.toThrow();
        expect(() => defineStkTable()).not.toThrow();
        expect(defineStkTable()).toBe(StkTableElement);
        expect(customElements.get(TAG)).toBe(StkTableElement);
    });
});

describe('attribute → prop 同步', () => {
    it('挂载时读取已存在的 attribute', async () => {
        const el = mount({ stripe: '', theme: 'dark', 'row-height': '40' });
        await settle();
        expect(el.stripe).toBe('');
        expect(el.theme).toBe('dark');
        const container = el.shadowRoot?.querySelector('.stk-table');
        expect(container).toBeTruthy();
        expect(container.classList.contains('stripe')).toBe(true);
        expect(container.classList.contains('dark')).toBe(true);
    });

    it('挂载后新增 / 移除 boolean attribute 会驱动组件更新', async () => {
        const el = mount();
        await settle();
        const container = el.shadowRoot.querySelector('.stk-table');
        expect(container.classList.contains('stripe')).toBe(false);

        el.setAttribute('stripe', '');
        await settle();
        expect(container.classList.contains('stripe')).toBe(true);

        el.removeAttribute('stripe');
        await settle();
        expect(container.classList.contains('stripe')).toBe(false);
    });

    it('number 型 prop 的 attribute 被解析为数字', async () => {
        const el = mount({ 'row-height': '36' });
        await settle();
        expect(el.rowHeight).toBe(36);
    });
});

describe('Vue emit → CustomEvent', () => {
    // 说明：Vue 的 CE 派发逻辑为 `isPlainObject(args[0]) ? {...args[0], detail: args} : { detail: args }`。
    // happy-dom 的 `Object.prototype.toString.call(new MouseEvent())` 返回 '[object Object]'，
    // 会把首参数为 Event 的事件误判进铺平分支（真实浏览器返回 '[object MouseEvent]' → 数组）。
    // 故此处用首参数为 null 的 current-change 断言数组语义；MouseEvent 首参数的形态在真实浏览器用例中覆盖。
    it('detail 为 emit 参数数组，顺序与 Vue 版一致', async () => {
        const el = mount();
        await settle();
        const received: CustomEvent[] = [];
        el.addEventListener('current-change', (e: Event) => received.push(e as CustomEvent));
        el.setCurrentRow(el.dataSource[0]);
        await settle();
        expect(received.length).toBe(1);
        const evt = received[0];
        expect(evt instanceof CustomEvent).toBe(true);
        // Vue 版：emit('current-change', ev | null, row, { select })
        expect(Array.isArray(evt.detail)).toBe(true);
        expect(evt.detail).toHaveLength(3);
        expect(evt.detail[0]).toBeNull();
        expect(evt.detail[1]).toMatchObject({ id: 1, name: 'a' });
        expect(evt.detail[2]).toMatchObject({ select: true });
    });

    it('事件不冒泡，监听必须绑在元素自身', async () => {
        const el = mount();
        await settle();
        const onBody = vi.fn();
        document.body.addEventListener('row-click', onBody);
        el.shadowRoot.querySelector('tbody tr td').dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await settle();
        document.body.removeEventListener('row-click', onBody);
        expect(onBody).not.toHaveBeenCalled();
    });
});

describe('defineExpose 代理', () => {
    it('暴露的方法与状态直接挂在元素上', async () => {
        const el = mount();
        await settle();
        for (const name of ['initVirtualScroll', 'setCurrentRow', 'setSelectedCell', 'setHighlightDimCell', 'scrollTo', 'getTableData', 'setSorter', 'resetSorter', 'getRowIndex']) {
            expect(typeof el[name], name).toBe('function');
        }
    });

    it('getTableData 返回当前数据；ref 状态已解包', async () => {
        const el = mount();
        await settle();
        expect(el.getTableData()).toHaveLength(2);
        // sortCol 为 ComputedRef，运行时 unref 后是值而非 ref 对象
        expect(el.sortCol && typeof el.sortCol === 'object' && 'value' in el.sortCol ? 'ref' : 'unref').toBe('unref');
    });
});

describe('注册守卫：幂等、版本错位可见、别名并行', () => {
    /** 用一个与产物无关的类占住某个标签名，模拟"页面已存在另一个版本" */
    class ForeignTable extends HTMLElement {
        connectedCallback(): void {
            this.innerHTML = '<b>foreign</b>';
        }
    }

    it('同名字被其它构建占用时不生效但会告警（此前是静默失败）', () => {
        const tag = 'stk-table-taken';
        customElements.define(tag, ForeignTable);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

        const active = defineStkTable(tag);

        // 返回的是占用者，而不是本产物；且没有覆盖注册
        expect(active).toBe(ForeignTable);
        expect(customElements.get(tag)).toBe(ForeignTable);
        // 每个标签名只提示一次
        expect(warn).toHaveBeenCalledTimes(1);
        defineStkTable(tag);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toContain('已被其他实现');
        warn.mockRestore();
    });

    it('非法标签名（无连字符）跳过注册且不抛错', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(() => defineStkTable('stktable')).not.toThrow();
        expect(customElements.get('stktable')).toBeUndefined();
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('必须含连字符'));
        warn.mockRestore();
    });

    it('另起标签名可与已有版本并行注册并正常渲染', async () => {
        const tag = 'stk-table-alt';
        expect(customElements.get(tag)).toBeUndefined();
        const alt = defineStkTable(tag);
        // 规范限制：一个构造器只能 define 一次，所以别名必须用新建的类
        expect(alt).toBeDefined();
        expect(alt).not.toBe(StkTableElement);
        // 默认标签不受影响
        expect(customElements.get('stk-table')).toBe(StkTableElement);

        const el: AnyEl = document.createElement(tag);
        el.rowKey = 'id';
        el.columns = [{ title: 'Name', dataIndex: 'name', width: 100 }];
        el.dataSource = [{ id: 1, name: 'a' }];
        document.body.appendChild(el);
        await settle();

        expect(el.shadowRoot?.querySelector('table')).toBeTruthy();
        expect(el.getTableData()).toHaveLength(1);
        el.remove();
    });

    it('默认名由本产物持有，重复调用静默幂等', () => {
        expect(customElements.get(DEFAULT_TAG)).toBe(StkTableElement);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(defineStkTable()).toBe(StkTableElement);
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });
});
