import { nextTick, onBeforeUnmount, Ref } from 'vue';
import { FlipKind, ViewTransitionConfig } from './types';

/**
 * FLIP 位移动画（First-Last-Invert-Play）
 * - 不依赖 View Transitions：在数据变更前测量受影响元素的视口位置，Vue 重渲染后复测，
 *   用 Web Animations API 给元素加一段「从旧位置滑到新位置」的 transform 反转动画。
 * - 交换场景（列/行）所有元素 key 不变、DOM 原地复用，逐元素位移天然成立；
 *   展开/收起在 FLIP 位移基础上为新增行补淡入。
 * - 全程 opt-in（复用 props.viewTransition 的 colOrderChange / rowOrderChange / rowExpand 开关）。
 *   关闭、环境不支持 Element.animate、prefers-reduced-motion、或虚拟窗口/滚动位置发生变化
 *   （位移映射不再可信）时，直接同步更新，无动画。
 *
 * @param props 组件 props（读取 viewTransition）
 * @param rootRef 根容器 .stk-table 元素引用
 */
export function useFlip(props: any, rootRef: Ref<HTMLElement | undefined>) {
    const cfg = (): ViewTransitionConfig => {
        const vt = props.viewTransition;
        return vt === true ? {} : vt && typeof vt === 'object' ? vt : {};
    };
    const enabledMap: Record<FlipKind, () => boolean | undefined> = {
        colOrderChange: () => cfg().colOrderChange,
        rowOrderChange: () => cfg().rowOrderChange,
        rowExpand: () => cfg().rowExpand,
    };
    /** 参与位移的元素数量上限：超大 DOM（非虚拟 + 海量行）下跳过动画，防止性能塌方 */
    const FLIP_MAX_ELEMENTS = 4000;

    const selectorOf = (kind: FlipKind) => (kind === 'colOrderChange' ? 'th[data-col-key], td[data-col-key]' : 'tr[data-row-key]');
    /** 虚拟滚动顶部占位行。锚定在滚动内容顶端，两次测量间位置突变 => 窗口/滚动已变化，位移映射不可信 */
    const TOP_ANCHOR_SELECTOR = 'tr.padding-top-tr, tr.vt-above-viewport-ph-row';
    /** 横向虚拟左右垫块。仅列交换关注 */
    const X_ANCHOR_SELECTOR = '.vt-x-left, .vt-x-right';

    let unmounted = false;
    onBeforeUnmount(() => {
        unmounted = true;
        cancelActive();
    });

    /** 进行中的动画。新触发前统一 cancel：元素落在当前布局位，作为新一轮测量的基准 */
    let activeAnims: Animation[] = [];
    function cancelActive() {
        activeAnims.forEach(a => {
            try {
                a.cancel();
            } catch {
                /* noop */
            }
        });
        activeAnims = [];
    }

    function measure(root: HTMLElement, selector: string): Map<Element, DOMRect> {
        const m = new Map<Element, DOMRect>();
        root.querySelectorAll(selector).forEach(el => m.set(el, el.getBoundingClientRect()));
        return m;
    }

    function prefersReducedMotion(): boolean {
        return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    function supported(): boolean {
        return typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function' && !prefersReducedMotion();
    }

    /**
     * 以 FLIP 位移执行一次状态变更。开关关闭/降级时退化为直接调用 mutate。
     * mutate 为同步函数（与既有 runVT 用法一致：内部一次性完成数据替换）。
     */
    function runFlip(kind: FlipKind, mutate: () => void): void | Promise<void> {
        if (!enabledMap[kind]() || cfg().duration === 0 || !supported() || !rootRef.value) {
            mutate();
            return;
        }
        const root = rootRef.value;
        cancelActive();
        // First：视觉位置快照（含进行中的动画位移，保证连发时从当前画面续接）
        const from = measure(root, selectorOf(kind));
        const anchorFrom = measure(root, TOP_ANCHOR_SELECTOR);
        const xAnchorFrom = kind === 'colOrderChange' ? measure(root, X_ANCHOR_SELECTOR) : null;
        if (!from.size || from.size > FLIP_MAX_ELEMENTS) {
            mutate();
            return;
        }
        mutate();
        const promise = nextTick().then(() => {
            // 组件可能已卸载
            if (unmounted || !rootRef.value) return;
            playFlip(rootRef.value, kind, from, anchorFrom, xAnchorFrom, cfg());
        });
        return promise;
    }

    /** Last-Invert-Play：复测并给每个位移元素挂 transform 反转动画 */
    function playFlip(
        root: HTMLElement,
        kind: FlipKind,
        from: Map<Element, DOMRect>,
        anchorFrom: Map<Element, DOMRect>,
        xAnchorFrom: Map<Element, DOMRect> | null,
        conf: ViewTransitionConfig,
    ) {
        const selector = selectorOf(kind);
        // 可信性守卫：顶部锚点（虚拟窗口起始位置）/横向锚点必须稳定，否则说明重渲染期间
        // 虚拟窗口或滚动发生了变化（如自动滚动修正），位移映射作废 -> 放弃动画（保持瞬时）
        for (const [el, a] of anchorFrom) {
            const b = el.getBoundingClientRect();
            if (Math.abs(b.top - a.top) > 1 || Math.abs(b.height - a.height) > 1) return;
        }
        if (xAnchorFrom) {
            for (const [el, a] of xAnchorFrom) {
                const b = el.getBoundingClientRect();
                if (Math.abs(b.left - a.left) > 1 || Math.abs(b.width - a.width) > 1) return;
            }
        }
        const duration = conf.duration ?? 250;
        if (!duration) return;
        const easing = conf.easing || 'cubic-bezier(0.2, 0, 0.2, 1)';
        const horizontal = kind === 'colOrderChange';
        const anims: Animation[] = [];
        root.querySelectorAll(selector).forEach(el => {
            const a = from.get(el);
            const htmlEl = el as HTMLElement;
            if (!a) {
                // 新增元素（展开出现的行）：淡入。列/行交换无新增路径，不处理
                if (kind === 'rowExpand') {
                    anims.push(htmlEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.round(duration * 0.8), easing }));
                }
                return;
            }
            const b = htmlEl.getBoundingClientRect();
            const dx = horizontal ? a.left - b.left : 0;
            const dy = horizontal ? 0 : a.top - b.top;
            if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return;
            anims.push(
                htmlEl.animate([{ transform: `translate3d(${dx}px,${dy}px,0)` }, { transform: 'translate3d(0,0,0)' }], {
                    duration,
                    easing,
                }),
            );
        });
        activeAnims = anims;
        // fill 均为默认 none：动画结束元素即停在布局位（新位置），无需清理；集合在下次触发时统一丢弃
        if (anims.length) {
            Promise.allSettled(anims.map(x => x.finished)).then(() => {
                if (activeAnims === anims) activeAnims = [];
            });
        }
    }

    return [runFlip] as const;
}
