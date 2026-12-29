import { nextTick, onBeforeUnmount, Ref } from 'vue';
import type { FlipRunner, ViewTransitionProps } from './types';
import { getTransitionOptions } from './utils/transition';

const MAX_ELEMENTS = 4000;
const ENTER_DISTANCE = 48;
const ROWS = 'tbody > tr[data-row-key]';
const CELLS = 'th[data-col-key], td[data-col-key]';
const TOP_ANCHORS = 'tr.padding-top-tr, tr.vt-above-viewport-ph-row';

function measure(elements: Element[]) {
    return new Map(elements.map(el => [el, el.getBoundingClientRect()]));
}

function select(table: Element, selector: string, limit = Infinity) {
    const elements = table.querySelectorAll(selector);
    if (elements.length > limit) return [];
    return Array.from(elements).filter(el => el.closest('table') === table);
}

/** 重排或展开时，测量渲染前后的位置，用 Web Animations API 播放反转位移。 */
export function useFlip(props: ViewTransitionProps, rootRef: Ref<HTMLElement | undefined>): FlipRunner {
    const animations = new Set<Animation>();
    let revision = 0;
    function cancelAnimations() {
        animations.forEach(animation => animation.cancel());
        animations.clear();
    }

    onBeforeUnmount(() => {
        revision++;
        cancelAnimations();
    });

    return (kind, mutate, draggedItem) => {
        const current = ++revision;
        const root = rootRef.value;
        const options = getTransitionOptions(props.viewTransition, kind);
        if (!root || !options || typeof Element === 'undefined' || typeof Element.prototype.animate !== 'function') {
            cancelAnimations();
            mutate();
            return;
        }

        const table = root.querySelector<HTMLTableElement>('.stk-table-scroll-container > .stk-table-main');
        const horizontal = kind === 'colOrderChange' || kind === 'colResize';
        const selector = horizontal ? CELLS : ROWS;
        const before = table && select(table, selector, MAX_ELEMENTS);
        if (!table || !before?.length) {
            cancelAnimations();
            mutate();
            return;
        }

        // 保留当前画面中的位移。复测布局前再取消旧动画，同一批渲染只播放最后一次操作。
        const first = measure(before);
        const keyAttr = horizontal ? 'data-col-key' : 'data-row-key';
        const beforeKeys = new Set(before.map(el => el.getAttribute(keyAttr)));
        const incoming = draggedItem && !beforeKeys.has(draggedItem.key) ? draggedItem : void 0;
        // 跨窗口换列会改变横向占位宽度，滚动位置稳定时仍可用保留节点的实测位置做补间。
        const anchors = measure(select(table, TOP_ANCHORS));
        const { scrollTop, scrollLeft } = root;
        const tbody = table.querySelector('.stk-tbody-main');
        const translateY = tbody?.getAttribute('style');
        mutate();

        void nextTick(async () => {
            // 数据变更后的虚拟滚动重算可能再触发一次 DOM 更新。
            await nextTick();
            if (current !== revision || rootRef.value !== root) return;
            cancelAnimations();
            if (!getTransitionOptions(props.viewTransition, kind) || !root.contains(table)) return;
            if (root.scrollTop !== scrollTop || root.scrollLeft !== scrollLeft || tbody?.getAttribute('style') !== translateY) return;

            const after = select(table, selector, MAX_ELEMENTS);
            if (!after.length) return;
            const anchorsAfter = select(table, TOP_ANCHORS);
            if (anchorsAfter.length !== anchors.size) return;
            for (const el of anchorsAfter) {
                const a = anchors.get(el);
                if (!a) return;
                const b = el.getBoundingClientRect();
                if (Math.abs(b.top - a.top) > 1 || Math.abs(b.height - a.height) > 1) return;
            }

            const { duration, easing } = options;
            const last = measure(after);
            try {
                for (const [el, b] of last) {
                    const currentKey = el.getAttribute(keyAttr);
                    // DOM 槽位复用后，同一个 tr/td 可能换了业务 key；只有同一 key 的节点才按位移补间，
                    // 否则按新进入/移出的元素处理（如拖行进入当前虚拟窗口）
                    const existedBefore = beforeKeys.has(currentKey);
                    const a = existedBefore ? first.get(el) : void 0;
                    let animation: Animation;
                    if (!existedBefore && kind === 'rowExpand') {
                        animation = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.round(duration * 0.8), easing });
                    } else {
                        let delta: number;
                        if (a) {
                            delta = horizontal ? a.left - b.left : a.top - b.top;
                        } else if (incoming && currentKey === incoming.key) {
                            delta = -incoming.direction * Math.min(horizontal ? b.width : b.height, ENTER_DISTANCE);
                        } else {
                            continue;
                        }
                        if (Math.abs(delta) <= 1) continue;
                        const transform = horizontal ? `translateX(${delta}px)` : `translateY(${delta}px)`;
                        animation = el.animate([{ transform }, { transform: 'translate(0, 0)' }], { duration, easing });
                    }
                    animations.add(animation);
                    const forget = () => animations.delete(animation);
                    if (animation.finished) animation.finished.then(forget, forget);
                    else animation.onfinish = forget;
                }
            } catch {
                // 部分浏览器可识别 CSS 缓动写法，但不支持在 Web Animations 中使用。
                cancelAnimations();
            }
        });
    };
}
