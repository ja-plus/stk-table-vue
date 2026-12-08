import { defineCustomElement } from 'vue';
// 直接引入 SFC 而非 `src/StkTable/index.ts`：
// index.ts 的 `import './style.less'` 会把样式注入 document.head（Shadow DOM 不继承文档样式表），
// 且其再导出的自定义单元格工厂会被打进本应自包含的 WC 产物。
import StkTable from '../StkTable/StkTable.vue';
import { registerFeature } from '../StkTable/registerFeature';
import { useAreaSelection } from '../StkTable/features/index';
// `?inline` 让样式产物以字符串返回，交给 defineCustomElement 注入 shadow root，不产出独立 CSS 文件。
import styles from '../StkTable/style.less?inline';
import hostStyles from './host.css?inline';

/**
 * 区域选取是 on-demand feature，Vue 宿主需自行 `registerFeature(useAreaSelection)`。
 * WC 的定位是"非 Vue 宿主零配置可用"，而宿主不知道 registerFeature 的存在，
 * 因此在此无条件注册；WC 入口不引自定义单元格工厂，故不会顺带引入任何单元格实现。
 */
registerFeature(useAreaSelection);

/** StkTable 的自定义元素类。attribute 同步与 expose 代理由 Vue 的 CE 运行时承担。 */
const StkTableCE = defineCustomElement(StkTable, {
    // hostStyles 在前：组件样式后注入，同名规则仍以组件样式为准。
    styles: [hostStyles, styles],
});

/**
 * 作用域插槽名。light DOM 无法表达 slot props，但这些节点仍会被浏览器分配进同名 `<slot>`，
 * 从而把内置渲染（表头标题 / 展开行内容）整个替换掉 —— 静默变空白，比"不支持"更糟。
 * 实测见 `test/wc/wc-browser.mjs` 5.3c。
 */
const SCOPED_SLOT_NAMES = ['tableHeader', 'expand'];

const warnedScopedSlots = new Set<string>();

/**
 * 与原生事件重名的 emit → WC 专用事件名。
 * Vue 版靠 emit 区分 `scroll` 与原生滚动；CE 下两者同名，宿主监听 `scroll` 会混入大量
 * 无 `detail` 的原生滚动事件。这里把组件发出的那两个改名转发，并拦下原始 CustomEvent，
 * 使 `stk-table` 上不会再出现"带组件载荷的 scroll"。
 */
const RENAMED_EVENTS: Record<string, string> = {
    scroll: 'stk-scroll',
    'scroll-x': 'stk-scroll-x',
};

/** 改名后的事件名集合（宿主订阅的是这一侧，用于决定是否真的派发） */
const RENAMED_TARGETS = new Set<string>(Object.values(RENAMED_EVENTS));

/**
 * `<stk-table>` 元素。
 *
 * 继承 Vue 生成的 CE 类，承担两件运行时代做不了的事：
 * 1. 在 CE 完成插槽采纳之前，摘除 light DOM 子节点上指向作用域插槽的 `slot` 属性，
 *    避免 `slot="tableHeader"` 之类写法静默替换掉内置渲染，并给出一次性开发提示；
 * 2. 把与原生重名的 `scroll` / `scroll-x` 转成 `stk-scroll` / `stk-scroll-x`。
 *
 * attribute 同步与 expose 代理由 Vue CE 运行时负责，无需在此重复实现。
 */
class StkTableElement extends StkTableCE {
    /** 改名转发器；未连接时为 undefined */
    private __RENAME__?: (e: Event) => void;
    /**
     * 各改名事件的宿主监听数。
     * 实测每个滚动帧都要新建 + 派发一次 CustomEvent，是 WC 相对光 DOM 的主要脚本开销来源，
     * 因此只在确实有人监听 `stk-*` 时才真正派发（拦截本身必须常驻，否则宿主会收到带组件载荷的 `scroll`）。
     */
    private __RENAME_REFS__: Record<string, number> = {};

    /** 记录宿主对改名事件的订阅数，用于决定是否需要真的派发 */
    addEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions): void {
        if (RENAMED_TARGETS.has(type)) {
            this.__RENAME_REFS__[type] = (this.__RENAME_REFS__[type] || 0) + 1;
        }
        super.addEventListener(type, listener, options);
    }

    removeEventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | EventListenerOptions): void {
        if (RENAMED_TARGETS.has(type) && this.__RENAME_REFS__[type]) {
            this.__RENAME_REFS__[type] -= 1;
        }
        super.removeEventListener(type, listener, options);
    }

    connectedCallback(): void {
        for (const child of Array.from(this.children)) {
            const slotName = child.getAttribute('slot');
            if (!slotName || !SCOPED_SLOT_NAMES.includes(slotName)) continue;
            child.removeAttribute('slot');
            if (!warnedScopedSlots.has(slotName)) {
                warnedScopedSlots.add(slotName);
                console.warn(`[stk-table] 具名作用域插槽 "${slotName}" 在 Web Component 形态下不可用（light DOM 无法传递 slot props），已忽略该节点以保持内置渲染。替代方案见文档「非 Vue 集成」能力差异表。`);
            }
        }
        if (!this.__RENAME__) {
            // 只转译组件自己发出的事件：原生 scroll 是普通 Event，没有数组 detail
            this.__RENAME__ = (e: Event) => {
                const to = RENAMED_EVENTS[e.type];
                if (!to) return;
                const detail = (e as CustomEvent).detail;
                if (!(e instanceof CustomEvent) || !Array.isArray(detail)) return;
                // 无条件拦下原始事件：宿主监听 `scroll` 时只应看到原生滚动
                e.stopImmediatePropagation();
                // 无人订阅改名事件时不再新建 CustomEvent，避免每帧无谓的分配与派发
                if (this.__RENAME_REFS__[to]) {
                    this.dispatchEvent(new CustomEvent(to, { detail }));
                }
            };
            for (const from of Object.keys(RENAMED_EVENTS)) {
                this.addEventListener(from, this.__RENAME__);
            }
        }
        super.connectedCallback();
    }

    disconnectedCallback(): void {
        if (this.__RENAME__) {
            for (const from of Object.keys(RENAMED_EVENTS)) {
                this.removeEventListener(from, this.__RENAME__);
            }
            this.__RENAME__ = void 0;
        }
        super.disconnectedCallback();
    }
}

const TAG = 'stk-table';

/**
 * 幂等地注册 `<stk-table>`。模块加载时自动调用一次；
 * 导出以便宿主在自定义构建流程中显式调用，也让重复注册可被单测覆盖。
 *
 * @returns 已注册的自定义元素类（重复调用返回同一个类，不抛错）
 */
export function defineStkTable(): typeof StkTableElement {
    if (typeof customElements === 'undefined') return StkTableElement;
    const registered = customElements.get(TAG) as typeof StkTableElement | undefined;
    if (!registered) customElements.define(TAG, StkTableElement);
    return registered || StkTableElement;
}

defineStkTable();

export { StkTableCE, StkTableElement };
export default StkTableElement;
