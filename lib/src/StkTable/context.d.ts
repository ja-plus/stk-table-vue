import { ComponentInternalInstance, InjectionKey } from 'vue';

/** StkTable 实例注入键：供内置/自定义单元格通过 inject 获取最近的表格实例 */
export declare const STK_TABLE_INSTANCE_KEY: InjectionKey<ComponentInternalInstance | null | undefined>;
