<script lang="ts" setup>
/**
 * support vitepress env
 */
import { useData } from 'vitepress';
import { StkTable as StkTableBase, registerFeature, useAreaSelection } from '../src/StkTable';
import { useTemplateRef } from 'vue';
const { isDark } = useData();
const baseStkTableRef = useTemplateRef('stkTableRef');

registerFeature([useAreaSelection]);

type BaseStkTableType = InstanceType<typeof StkTableBase>;

defineExpose({
    initVirtualScroll: (...p: Parameters<BaseStkTableType['initVirtualScroll']>) =>
        baseStkTableRef.value?.initVirtualScroll(...p),
    initVirtualScrollX: (...p: Parameters<BaseStkTableType['initVirtualScrollX']>) =>
        baseStkTableRef.value?.initVirtualScrollX(...p),
    initVirtualScrollY: (...p: Parameters<BaseStkTableType['initVirtualScrollY']>) =>
        baseStkTableRef.value?.initVirtualScrollY(...p),
    clearMergeCellsCache: (...p: Parameters<BaseStkTableType['clearMergeCellsCache']>) =>
        baseStkTableRef.value?.clearMergeCellsCache(...p),
    setHighlightDimCell: (...p: Parameters<BaseStkTableType['setHighlightDimCell']>) =>
        baseStkTableRef.value?.setHighlightDimCell(...p),
    setHighlightDimRow: (...p: Parameters<BaseStkTableType['setHighlightDimRow']>) =>
        baseStkTableRef.value?.setHighlightDimRow(...p),
    setSorter: (...p: Parameters<BaseStkTableType['setSorter']>) => baseStkTableRef.value?.setSorter(...p),
    setRowExpand: (...p: Parameters<BaseStkTableType['setRowExpand']>) => baseStkTableRef.value?.setRowExpand(...p),
    setCurrentRow: (...p: Parameters<BaseStkTableType['setCurrentRow']>) => baseStkTableRef.value?.setCurrentRow(...p),
    setSelectedCell: (...p: Parameters<BaseStkTableType['setSelectedCell']>) =>
        baseStkTableRef.value?.setSelectedCell(...p),
    getSortColumns: (...p: Parameters<BaseStkTableType['getSortColumns']>) =>
        baseStkTableRef.value?.getSortColumns(...p),
    get sortStates() {
        return baseStkTableRef.value?.sortStates;
    },
    get sortCol() {
        return baseStkTableRef.value?.sortCol;
    },
    resetSorter: (...p: Parameters<BaseStkTableType['resetSorter']>) => baseStkTableRef.value?.resetSorter(...p),
    setAutoHeight: (...p: Parameters<BaseStkTableType['setAutoHeight']>) => baseStkTableRef.value?.setAutoHeight(...p),
    clearAllAutoHeight: (...p: Parameters<BaseStkTableType['clearAllAutoHeight']>) =>
        baseStkTableRef.value?.clearAllAutoHeight(...p),
    scrollTo: (...p: Parameters<BaseStkTableType['scrollTo']>) => baseStkTableRef.value?.scrollTo(...p),
    setTreeExpand: (...p: Parameters<BaseStkTableType['setTreeExpand']>) => baseStkTableRef.value?.setTreeExpand(...p),
    reloadTreeNode: (...p: Parameters<BaseStkTableType['reloadTreeNode']>) => baseStkTableRef.value?.reloadTreeNode(...p),
    getRowIndex: (...p: Parameters<BaseStkTableType['getRowIndex']>) => baseStkTableRef.value?.getRowIndex(...p),
    getColumnIndex: (...p: Parameters<BaseStkTableType['getColumnIndex']>) =>
        baseStkTableRef.value?.getColumnIndex(...p),
    getTableData: (...p: Parameters<BaseStkTableType['getTableData']>) => baseStkTableRef.value?.getTableData(...p),
    getSelectedArea: (...p: Parameters<BaseStkTableType['getSelectedArea']>) =>
        baseStkTableRef.value?.getSelectedArea(...p),
    setAreaSelection: (...p: Parameters<BaseStkTableType['setAreaSelection']>) =>
        baseStkTableRef.value?.setAreaSelection(...p),
    clearSelectedArea: (...p: Parameters<BaseStkTableType['clearSelectedArea']>) =>
        baseStkTableRef.value?.clearSelectedArea(...p),
    copySelectedArea: (...p: Parameters<BaseStkTableType['copySelectedArea']>) =>
        baseStkTableRef.value?.copySelectedArea(...p),
    setFilter: (...p: Parameters<BaseStkTableType['setFilter']>) => baseStkTableRef.value?.setFilter(...p),
});
</script>
<template>
    <!-- support -->
    <StkTableBase
        ref="stkTableRef"
        class="vp-raw"
        :theme="isDark ? 'dark' : 'light'"
        v-bind="$attrs"
    >
        <!-- 循环注册 父级传递下来的slot -->
        <template v-for="(value, key) in $slots" #[key]="slotProps" :key="key">
            <slot :name="key" v-bind="slotProps"></slot>
        </template>
    </StkTableBase>
</template>
