<template>
    <component
        :is="cell"
        class="table-cell-wrapper"
        tabindex="-1"
        :col="col"
        :row="row"
        :rowIndex="rowIndex"
        :colIndex="colIndex"
        :cellValue="cellValue"
        :expanded="expanded"
        :tree-expanded="treeExpanded"
        :level="level"
        :expandable="expandable"
        :tree-loading="treeLoading"
        :show-guide="col.type === 'tree-node' ? treeGuide : void 0"
    >
        <template #stkFoldIcon>
            <!-- 展开切换由表体委托处理。 -->
            <TreeFoldIcon
                :expandable="col.type === 'expand' || expandable"
                :loading="col.type === 'tree-node' && treeLoading"
                :expanded="col.type === 'tree-node' ? Boolean(treeExpanded) : Boolean(expanded)"
            />
        </template>
        <template #stkTreeIndent>
            <TreeIndent :level="level" :show-guide="treeGuide" />
        </template>
        <template #stkDragIcon>
            <DragHandle @dragstart="startRowDrag($event, rowIndex)" />
        </template>
    </component>
</template>

<script setup lang="ts">
import type { PrivateRowDT, StkTableColumn } from '../types';
import DragHandle from './DragHandle.vue';
import TreeFoldIcon from './TreeFoldIcon.vue';
import TreeIndent from './TreeIndent.vue';

// 将插槽移出表体的 v-for，使 Vue 能跳过 props 未变的自定义单元格。
withDefaults(
    defineProps<{
        cell: NonNullable<StkTableColumn<any>['customCell']>;
        col: StkTableColumn<any>;
        row: PrivateRowDT;
        rowIndex: number;
        colIndex: number;
        cellValue: any;
        expanded: PrivateRowDT['__EXP__'];
        treeExpanded?: boolean;
        level: number;
        expandable: boolean;
        treeLoading: boolean;
        treeGuide?: boolean;
        startRowDrag: (event: DragEvent, rowIndex: number) => void;
    }>(),
    { treeExpanded: undefined, treeGuide: undefined },
);
</script>
