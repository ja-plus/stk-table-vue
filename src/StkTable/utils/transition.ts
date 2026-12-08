import type { FlipKind, FlipRunner, ViewTransitionProps } from '../types';

/**
 * MediaQueryList 缓存。键为创建时的 matchMedia 函数引用——
 * 测试桩（vi.spyOn/vi.stubGlobal）会替换该引用，引用变化时自动失效并重建，
 * 生产环境中引用稳定，MQL 只创建一次。
 */
let reducedMotionCache: { fn: unknown; mql: MediaQueryList } | undefined;
/** easing 写法是否被当前环境支持，按字符串缓存（页面生命周期内不变）。 */
const easingSupport = new Map<string, boolean>();

function prefersReducedMotion() {
    if (typeof matchMedia !== 'function') return false;
    if (!reducedMotionCache || reducedMotionCache.fn !== matchMedia) {
        reducedMotionCache = { fn: matchMedia, mql: matchMedia('(prefers-reduced-motion: reduce)') };
    }
    return reducedMotionCache.mql.matches;
}

function supportsEasing(easing: string) {
    let ok = easingSupport.get(easing);
    if (ok === undefined) {
        ok = typeof CSS !== 'undefined' && !!CSS.supports?.('animation-timing-function', easing);
        easingSupport.set(easing, ok);
    }
    return ok;
}

/** 返回当前操作的动画选项。关闭、参数无效或偏好减少动效时跳过动画。 */
export function getTransitionOptions(config: ViewTransitionProps['viewTransition'], kind: FlipKind) {
    const flags = typeof config === 'object' ? config : undefined;
    // colResize 默认关闭：列宽调整是高频操作，只有显式配置才播放
    if (kind === 'colResize' ? flags?.colResize !== true : config !== true && !flags?.[kind]) return;

    const duration = flags?.duration ?? 250;
    const easing = flags?.easing || 'cubic-bezier(0.2, 0, 0.2, 1)';
    if (!Number.isFinite(duration) || duration <= 0) return;
    if (prefersReducedMotion()) return;
    if (!supportsEasing(easing)) return;
    return { duration, easing };
}

/**
 * 主题过渡是否开启。主题过渡由 CSS 完成，这里只判定开关：
 * 未配置 / `true` 开启；`false` 关闭；配置对象为白名单，需显式 `theme: true`。
 */
export function isThemeTransitionOn(config: ViewTransitionProps['viewTransition']) {
    if (typeof config === 'object') return config.theme === true;
    return config !== false;
}

/** 关闭/不支持环境时直接执行 mutate 的直通 runner @private */
export const runFlipDirect: FlipRunner = (_kind, mutate) => mutate();
