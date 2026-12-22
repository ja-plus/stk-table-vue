import { computed, ref } from 'vue';
import { useAreaSelection, useAreaSelectionName, useDomBodyName } from './features';
import type { UseDomBodyContext, UseDomBodyResult } from './features/useDomBody';
import { MY_FN_NAME } from './features/const';

type OnDemandFeature = {
    [useAreaSelectionName]: typeof useAreaSelection<any>;
    [useDomBodyName]: (ctx: UseDomBodyContext) => UseDomBodyResult;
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
    [useDomBodyName]: (ctx => {
        if (ctx?.props?.domBody) {
            console.warn('useDomBody is not registered');
        }
        return {
            enabled: computed(() => false),
            tbodyRef: ref<HTMLTableSectionElement | undefined>(),
        };
    }) as (ctx: UseDomBodyContext) => UseDomBodyResult,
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
