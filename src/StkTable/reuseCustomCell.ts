import { markRaw } from 'vue';
import type { ReusableCustomCell } from './types';

/** 按表体行槽位复用同列组件。换行仅更新 props，组件的本地状态不会自动重置。 */
export function reuseCustomCell<T extends Record<string, any>>(
    component: ReusableCustomCell<T>['__reuseCustomCell'],
): ReusableCustomCell<T> {
    return markRaw({ __reuseCustomCell: component });
}

/** 直接解出原组件，避免引入额外的 Vue 包装实例。 */
export function reusableComponent(cell: unknown) {
    return (cell as ReusableCustomCell<any> | undefined)?.__reuseCustomCell;
}
