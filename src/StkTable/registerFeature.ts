import { computed, ref } from 'vue';
import { useAreaSelection, useAreaSelectionName, useFlashName } from './features';
import type { UseFlashContext, UseFlashResult } from './features/useFlash';
import { MY_FN_NAME } from './features/const';

type OnDemandFeature = {
    [useAreaSelectionName]: typeof useAreaSelection<any>;
    [useFlashName]: (ctx: UseFlashContext) => UseFlashResult;
};

export const ON_DEMAND_FEATURE: OnDemandFeature = {
    [useAreaSelectionName]: (props => {
        if ('useAreaSelection' in props) {
            console.warn('useAreaSelection is not registered');
        }
        return {
            config: computed(() => ({ enabled: false })),
            isSelecting: ref(false),
            onMD: () => {},
            // getClass: () => [],
            // getRowClass: () => [],
            get: () => ({ rows: [], cols: [], ranges: [] }),
            set: () => [],
            clear: () => {},
            copy: () => '',
        };
    }) as typeof useAreaSelection<any>,
    [useFlashName]: (ctx => {
        if (ctx?.props?.flash) {
            console.warn('useFlash is not registered');
        }
        return {
            enabled: computed(() => false),
            tbodyRef: ref<HTMLTableSectionElement | undefined>(),
        };
    }) as (ctx: UseFlashContext) => UseFlashResult,
};

type Feature = OnDemandFeature[keyof OnDemandFeature];

export function registerFeature(feature: Feature | Feature[]) {
    const features = Array.isArray(feature) ? feature : [feature];
    features.forEach(f => {
        const fnName = (f as any)[MY_FN_NAME];
        if (!fnName) {
            console.warn('invalid feature');
            return;
        }
        (ON_DEMAND_FEATURE as any)[fnName] = f as any;
    });
}
