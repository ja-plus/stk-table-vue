import { useAreaSelection, useAreaSelectionName, useFlashName } from './features';
import { UseFlashContext, UseFlashResult } from './features/useFlash';

type OnDemandFeature = {
    [useAreaSelectionName]: typeof useAreaSelection<any>;
    [useFlashName]: (ctx: UseFlashContext) => UseFlashResult;
};
export declare const ON_DEMAND_FEATURE: OnDemandFeature;
type Feature = OnDemandFeature[keyof OnDemandFeature];
export declare function registerFeature(feature: Feature | Feature[]): void;
export {};
