import { FlipKind, FlipRunner, ViewTransitionProps } from '../types';

/** 返回当前操作的动画选项。关闭、参数无效或偏好减少动效时跳过动画。 */
export declare function getTransitionOptions(config: ViewTransitionProps['viewTransition'], kind: FlipKind): {
    duration: number;
    easing: string;
} | undefined;
/**
 * 主题过渡是否开启。主题过渡由 CSS 完成，这里只判定开关：
 * 未配置 / `true` 开启；`false` 关闭；配置对象为白名单，需显式 `theme: true`。
 */
export declare function isThemeTransitionOn(config: ViewTransitionProps['viewTransition']): boolean;
/** 关闭/不支持环境时直接执行 mutate 的直通 runner @private */
export declare const runFlipDirect: FlipRunner;
