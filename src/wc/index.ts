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
function createElementClass(): CustomElementConstructor {
    return class extends StkTableCE {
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
                    console.warn(
                        `[stk-table] 具名作用域插槽 "${slotName}" 在 Web Component 形态下不可用（light DOM 无法传递 slot props），已忽略该节点以保持内置渲染。替代方案见文档「非 Vue 集成」能力差异表。`,
                    );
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
    };
}

/** 默认标签使用的元素类 */
const StkTableElement = createElementClass();

/** 默认标签名 */
export const DEFAULT_TAG = 'stk-table';

/** 已提示过"名字被他人占用"的标签，避免多实例重复刷屏 */
const warnedTags = new Set<string>();

/** 本模块真正 define 过的类——自定义元素规范要求一个构造器只能 define 一次 */
const usedClasses = new Set<CustomElementConstructor>();

/** 本模块注册的 标签 → 类 */
const ourRegistrations = new Map<string, CustomElementConstructor>();

/**
 * 注册自定义元素，幂等，且**对版本错位可见**。
 *
 * 三种情况：
 * - 该名字已由本产物注册 → 静默返回，不影响已挂载元素；
 * - 该名字被**别的构建**占着（页面同时引了旧版与新版产物）→ 本次不生效并告警。
 *   此前这里是静默返回，宿主只会遇到"赋了 columns 却什么都不渲染"且零报错；
 * - 名字空闲 → 注册。
 *
 * 另起标签名（`defineStkTable('stk-table-v2')`）可与已存在的版本并行。注意**不能复用同一个
 * 构造器**——`CustomElementRegistry.define` 对已用过的构造器会抛 DOMException，
 * 因此每次新标签都会生成一个新的元素类。手写 d.ts 的 `HTMLElementTagNameMap` 只增强默认名，
 * 别名需自行断言类型。
 *
 * @param tag 标签名，按自定义元素规范必须含连字符
 * @returns 该标签当前实际对应的元素类
 */
export function defineStkTable(tag: string = DEFAULT_TAG): CustomElementConstructor {
    if (typeof customElements === 'undefined') return StkTableElement;
    // 名称不合法时 define 会抛 SyntaxError；这里拦下来变成可读提示
    if (!tag.includes('-')) {
        console.warn(`[stk-table] 标签名 "${tag}" 不符合自定义元素规范（必须含连字符），已跳过注册。`);
        return StkTableElement;
    }
    const ours = ourRegistrations.get(tag);
    if (ours) return ours;
    const taken = customElements.get(tag);
    if (taken) {
        if (!warnedTags.has(tag)) {
            warnedTags.add(tag);
            console.warn(
                `[stk-table] 标签 <${tag}> 已被其他实现（${taken.name || 'anonymous'}）注册，本次加载的产物未生效。若需并存，请用 defineStkTable('其它含连字符的名字') 为本版本另起标签。`,
            );
        }
        return taken;
    }
    // 默认类只允许被 define 一次，后续标签各用一个新类
    const ctor = usedClasses.size ? createElementClass() : StkTableElement;
    customElements.define(tag, ctor);
    usedClasses.add(ctor);
    ourRegistrations.set(tag, ctor);
    return ctor;
}

defineStkTable();

/**
 * `@property --x { ... }` 规则块。
 * 直接从内联好的组件样式里提取，而不是在本文件另抄一份清单——抄来的清单必然与 style.less 漂移。
 */
const PROPERTY_RULES = /@property\s+--[a-z0-9-]+\s*\{[^}]*\}/g;

let themePropsInjected = false;

/**
 * 让主题切换动画在 Shadow DOM 下可用（默认不调用，即主题切换为硬切）。
 *
 * WHY 需要它：`@property` 的注册作用域是样式表所在的 tree scope，写在 shadow 样式表里的
 * `@property` 在 Chrome 下**不会生效**（实测：shadow 内声明 → 无中间值、`getAnimations()` 为 0；
 * 同名注册放在文档级 → 立刻可插值得到 `rgb(248,0,7)` 这样的过渡色）。而主题过渡整体依赖
 * `transition-property: --border-color, --td-bgc, ...` 这些**已注册**的自定义属性，
 * 未注册的自定义属性不可插值，于是 WC 形态下主题切换静默退化为硬切。
 *
 * 代价（因此默认关闭）：注册会作用于**整个文档**。本库的属性名是不带前缀的
 * （`--border-color`、`--td-bgc`…），注册后它们在全页面被固定为 `<color>` 类型并带上
 * `initial-value`；若宿主页面自己把同名变量用作非颜色值，会静默失效。
 * 只在你能接受这一全局影响的页面上调用。
 *
 * 幂等：重复调用只注入一次。
 *
 * @returns 是否已具备注册（false 表示环境不支持 CSS.registerProperty 或样式中无 @property）
 */
export function enableThemeTransition(): boolean {
    if (typeof document === 'undefined') return false;
    if (themePropsInjected) return true;
    const rules = styles.match(PROPERTY_RULES);
    if (!rules?.length) return false;
    const tag = document.createElement('style');
    // 标记来源，便于宿主排查"为什么我的 --border-color 变了行为"
    tag.setAttribute('data-stk-wc', 'theme-property');
    tag.textContent = rules.join('\n');
    document.head.appendChild(tag);
    themePropsInjected = true;
    return true;
}

export { StkTableCE, StkTableElement };
export default StkTableElement;
