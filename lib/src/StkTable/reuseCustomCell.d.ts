import { ReusableCustomCell } from './types';

/** 按表体行槽位复用同列组件。换行仅更新 props，组件的本地状态不会自动重置。 */
export declare function reuseCustomCell<T extends Record<string, any>>(component: ReusableCustomCell<T>['__reuseCustomCell']): ReusableCustomCell<T>;
/** 直接解出原组件，避免引入额外的 Vue 包装实例。 */
export declare function reusableComponent(cell: unknown): import('vue').ConcreteComponent<import('./types').CustomCellProps<any>> | {
    new (...args: any[]): Partial<import('./types').CustomCellProps<any>>;
    __isFragment?: never;
    __isTeleport?: never;
    __isSuspense?: never;
} | undefined;
