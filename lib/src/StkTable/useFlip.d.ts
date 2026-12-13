import { Ref } from 'vue';
import { FlipRunner, ViewTransitionProps } from './types';

/** 重排或展开时，测量渲染前后的位置，用 Web Animations API 播放反转位移。 */
export declare function useFlip(props: ViewTransitionProps, rootRef: Ref<HTMLElement | undefined>): FlipRunner;
