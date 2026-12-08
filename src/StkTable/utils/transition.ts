import type { FlipKind, ViewTransitionProps } from '../types';

/** 返回当前操作的动画选项。关闭、参数无效或偏好减少动效时跳过动画。 */
export function getTransitionOptions(config: ViewTransitionProps['viewTransition'], kind: FlipKind | 'theme') {
    const flags = typeof config === 'object' ? config : undefined;
    if (config !== true && !flags?.[kind]) return;

    const duration = flags?.duration ?? 250;
    const easing = flags?.easing || 'cubic-bezier(0.2, 0, 0.2, 1)';
    if (!Number.isFinite(duration) || duration <= 0) return;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (typeof CSS !== 'undefined' && CSS.supports && !CSS.supports('animation-timing-function', easing)) return;
    return { duration, easing };
}
