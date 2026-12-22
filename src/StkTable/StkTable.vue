<!-- eslint-disable vue/attribute-hyphenation -->
<template>
    <div
        ref="tableContainerRef"
        class="stk-table"
        :class="{
            virtual,
            'virtual-x': virtualX,
            'vt-on': virtual_on,
            light: props.theme === 'light',
            dark: props.theme === 'dark',
            headless,
            'is-col-resizing': isColResizing,
            'col-resizable': props.colResizable,
            bordered: props.bordered,
            [`bordered-${props.bordered}`]: typeof props.bordered === 'string',
            stripe: props.stripe,
            'cell-hover': props.cellHover,
            'cell-active': props.cellActive,
            'row-hover': props.rowHover,
            'row-active': rowActiveProp.enabled,
            'text-overflow': props.showOverflow,
            'header-text-overflow': props.showHeaderOverflow,
            'fixed-relative-mode': isRelativeMode,
            'auto-row-height': props.autoRowHeight,
            'scroll-row-by-row': isSRBRActive,
            'native-row-drag': canPreserveNativeRowDragOffset,
            'scrollbar-on': scrollbarOptions.enabled,
            'scrollbar-native-proxy': scrollbarOptions.enabled && scrollbarOptions.mode === 'native-proxy',
            'area-selection': areaSelectionConfig.enabled,
            'is-area-selecting': isAreaSelecting,
            'exp-scroll-y': isExperimentalScrollY,
        }"
        :tabindex="areaSelectionConfig.enabled || virtual_on ? 0 : void 0"
        :style="{
            '--row-height': rowHeightCss,
            '--header-row-height': props.headerRowHeight + 'px',
            '--footer-row-height': props.footerRowHeight + 'px',
            '--highlight-duration': props.highlightConfig.duration && props.highlightConfig.duration + 's',
            '--highlight-timing-function': highlightSteps ? `steps(${highlightSteps})` : void 0,
            '--sb-width': `${scrollbarOptions.width}px`,
            '--sb-height': `${scrollbarOptions.height}px`,
            // 主题过渡关闭时把时长置 0；开启时不写，保留用户通过 CSS 变量自定义的时长
            '--stk-theme-duration': isThemeTransitionOn(props.viewTransition) ? void 0 : '0s',
        }"
        @scroll="onTableScroll"
        @wheel="onTableWheel"
    >
        <NativeScrollbarLayer
            v-if="scrollbarOptions.enabled && scrollbarOptions.mode === 'native-proxy'"
            :range="nativeRange"
            @scroll="onNativeScrollbarScroll"
            @native-refs="onNativeScrollbarRefs"
        />
        <div v-if="!isExperimentalScrollY && SRBRTotalHeight" class="row-by-row-table-height" :style="`height: ${SRBRTotalHeight}px`"></div>

        <div v-if="colResizable" ref="colResizeIndicatorRef" class="column-resize-indicator"></div>

        <div ref="tableScrollContainerRef" class="stk-table-scroll-container" :style="nativeRowDragStyle">
            <table
                class="stk-table-main"
                :style="{ width, minWidth, maxWidth }"
                :class="{
                    'fixed-mode': props.fixedMode,
                }"
                @dragover="onTrDragOver"
                @dragenter="onTrDragEnter"
                @dragend="onTrDragEnd"
                @click="onRowClick"
                @dblclick="onRowDblclick"
                @contextmenu="onRowMenu"
                @mouseover="onTrMouseOver"
            >
                <!-- table-layout:fixed 下浏览器仅依据首行/colgroup 决定列宽，多级表头时子列宽度位于非首行会被忽略。
                     故固定模式下通过 colgroup 显式声明每个叶子列宽度，保证子列 width 生效。 -->
                <colgroup v-if="props.fixedMode && !virtualX_on">
                    <col v-for="col in tableHeaderLast" :key="colKeyGen(col)" :style="getColGroupColStyle(col)" />
                </colgroup>
                <thead v-if="!headless" @dragleave="onThDragLeave" @dragover="onTrDragOver" @dragenter="onTrDragEnter" @drop="onHeadDrop">
                    <tr
                        v-for="(row, rowIndex) in virtualX_on ? virtualX_tableHeaders : tableHeaders"
                        :key="rowIndex"
                        @contextmenu="onHeaderMenu($event)"
                    >
                        <th
                            v-if="virtualX_on"
                            class="vt-x-left"
                            :style="`min-width:${theadVirtualX.offsetLeft}px;width:${theadVirtualX.offsetLeft}px`"
                        ></th>
                        <th
                            v-for="(col, colIndex) in row"
                            :key="colKeyGen(col)"
                            v-bind="getTHProps(col)"
                            @click="e => onHeaderCellClick(e, col)"
                            @keydown.enter.prevent="e => onHeaderCellKeydown(e, col)"
                            @keydown.space.prevent="e => onHeaderCellKeydown(e, col)"
                            @dragstart="onThDragStart"
                            @drop="onThDrop"
                            @dragover="onThDragOver"
                            @dragend="onThDragEnd"
                        >
                            <div
                                v-if="colResizeOn(col) && colIndex > 0"
                                class="table-header-resizer left"
                                @mousedown="onThResizeMouseDown($event, col, true)"
                            ></div>
                            <div class="table-header-cell-wrapper" :style="col.__R_SP__ ? `--row-span:${col.__R_SP__}` : null">
                                <component
                                    :is="col.customHeaderCell"
                                    v-if="col.customHeaderCell"
                                    :col="col"
                                    :colIndex="colIndex"
                                    :rowIndex="rowIndex"
                                />
                                <template v-else>
                                    <slot name="tableHeader" :col="col">
                                        <span class="table-header-title">{{ col.title }}</span>
                                    </slot>
                                </template>
                                <SortIcon v-if="col.sorter" class="table-header-sorter" />
                            </div>
                            <div v-if="colResizeOn(col)" class="table-header-resizer right" @mousedown="onThResizeMouseDown($event, col)"></div>
                        </th>
                        <th v-if="virtualX_on" class="vt-x-right" :style="`min-width:${virtualX_offsetRight}px;width:${virtualX_offsetRight}px`"></th>
                    </tr>
                </thead>

                <component
                    :is="footerTagName"
                    v-if="footerData && footerData.length > 0"
                    class="stk-footer"
                    :style="isFooterTop ? `top:${tableHeaderHeight}px` : ''"
                >
                    <tr v-for="(footRow, footRowIndex) in footerData" :key="footRowIndex">
                        <td
                            v-if="virtualX_on"
                            class="vt-x-left"
                            :style="`min-width:${theadVirtualX.offsetLeft}px;width:${theadVirtualX.offsetLeft}px`"
                        ></td>
                        <template v-for="(col, _colIdx) in virtualX_columnPart" :key="col.__VT_C_SP__ ? `spacer-${_colIdx}` : colKeyGen(col)">
                            <td v-if="col.__VT_C_SP__" class="vt-x-spacer" :colspan="col.__VT_C_SP__"></td>
                            <td v-else v-bind="getTFProps(col)">
                                <component
                                    :is="col.customFooterCell"
                                    v-if="col.customFooterCell"
                                    class="table-cell-wrapper"
                                    tabindex="-1"
                                    :col="col"
                                    :row="footRow"
                                    :rowIndex="footRowIndex"
                                    :cellValue="footRow[col.dataIndex]"
                                />
                                <div class="table-cell-wrapper" tabindex="-1" :title="footRow[col.dataIndex] || ''">
                                    <span v-if="footRow[col.dataIndex] != null">{{ footRow[col.dataIndex] }}</span>
                                </div>
                            </td>
                        </template>
                        <td v-if="virtualX_on" class="vt-x-right" :style="`min-width:${virtualX_offsetRight}px;width:${virtualX_offsetRight}px`"></td>
                    </tr>
                </component>

                <tbody
                    v-if="domBodyEnabled"
                    ref="domTbodyRef"
                    class="stk-tbody-main"
                    :style="isExperimentalScrollY ? `transform:translateY(${virtualScroll.translateY}px)` : ''"
                    @click="onCellClick"
                    @mousedown="onCellMouseDown"
                    @mouseover="onCellMouseOver"
                    @mouseout="onTbodyMouseOut"
                    @drop="onBodyDrop"
                ></tbody>
                <tbody
                    v-else
                    class="stk-tbody-main"
                    :style="isExperimentalScrollY ? `transform:translateY(${virtualScroll.translateY}px)` : ''"
                    @click="onCellClick"
                    @mousedown="onCellMouseDown"
                    @mouseover="onCellMouseOver"
                    @mouseout="onTbodyMouseOut"
                    @dragstart="onTrDragStart"
                    @drop="onBodyDrop"
                >
                    <tr v-if="!isExperimentalScrollY && virtual_on && !isSRBRActive" :style="paddingTopStyle" class="padding-top-tr">
                        <template v-if="fixedMode && headless">
                            <td
                                v-if="virtualX_on"
                                class="vt-x-left"
                                :style="`min-width:${theadVirtualX.offsetLeft}px;width:${theadVirtualX.offsetLeft}px`"
                            ></td>
                            <template v-for="(col, _colIdx) in virtualX_columnPart" :key="col.__VT_C_SP__ ? `spacer-${_colIdx}` : colKeyGen(col)">
                                <td v-if="col.__VT_C_SP__" class="vt-x-spacer" :colspan="col.__VT_C_SP__"></td>
                                <td v-else :style="cellStyleMap[TagType.TD].get(colKeyGen(col))"></td>
                            </template>
                            <td
                                v-if="virtualX_on"
                                class="vt-x-right"
                                :style="`min-width:${virtualX_offsetRight}px;width:${virtualX_offsetRight}px`"
                            ></td>
                        </template>
                    </tr>
                    <!-- tbody 渲染列表（异构）：
                         - row: 数据行（视口行 + 视口上方保留的锚点行/孤立空行）
                         - above-ph: 视口上方连续空行（无 td）合并的占位段
                         - below-ph: 视口下方行（rowspan 修正产生的 viewportEndIndex ~ endIndex 区域）
                           按跨界 rowspan 结束行切分的占位段
                         占位 tr 以 height: calc(var(--row-height) * 行数) 保持总高度，大 rowspan 场景显著减少 DOM 节点数 -->
                    <!-- key 必须在 template 上：v-for 模板含多个条件分支时子节点 key 不会提升到 Fragment，
                         会导致 Fragment 无 key 走 unkeyed diff，滚动时整行重建 -->
                    <template v-for="item in bodyRenderItems" :key="item.key">
                        <PlainBodyRow
                            v-if="item.type === 'row' && plainBodyCells && isReactive(item.row) && !item.row.__EXP_R__"
                            v-bind="getTRProps(item.row, item.rowIndex)"
                            :row="item.row"
                            :cells="plainBodyCells"
                            :get-empty-cell-text="getEmptyCellText"
                            :data-source-version="dataSourceCopy"
                        />
                        <tr v-else-if="item.type === 'row'" ref="trRef" v-bind="getTRProps(item.row, item.rowIndex)">
                            <td v-if="item.row && item.row.__EXP_R__" :colspan="expandRowColspan">
                                <div class="table-cell-wrapper" tabindex="-1">
                                    <slot name="expand" :row="item.row.__EXP_R__" :col="item.row.__EXP_C__">
                                        {{ (item.row.__EXP_R__ && item.row.__EXP_C__ && item.row.__EXP_R__[item.row.__EXP_C__.dataIndex]) || '' }}
                                    </slot>
                                </div>
                            </td>
                            <template v-else>
                                <td v-if="virtualX_on" class="vt-x-left"></td>
                                <template
                                    v-for="(col, _colIdx) in getBodyColumns(item.row, item.rowIndex)"
                                    :key="col.__VT_C_SP__ ? `spacer-${_colIdx}` : col.__VT_PH__ ? `ph-${_colIdx}` : colKeyGen(col)"
                                >
                                    <td v-if="col.__VT_C_SP__" class="vt-x-spacer" :colspan="col.__VT_C_SP__"></td>
                                    <td v-else-if="col.__VT_PH__" class="vt-above-viewport-ph" :colspan="col.__VT_PH__"></td>
                                    <td
                                        v-else-if="!shouldHideCell(item.row, col)"
                                        v-bind="getTDProps(item.row, col, item.rowIndex, (col as PrivateStkTableColumn<DT>).__LF_S__ ?? 0)"
                                    >
                                        <component
                                            v-if="col.customCell"
                                            :is="col.customCell"
                                            class="table-cell-wrapper"
                                            tabindex="-1"
                                            :col="col"
                                            :row="item.row"
                                            :rowIndex="getAbsoluteRowIndex(item.rowIndex)"
                                            :colIndex="(col as PrivateStkTableColumn<DT>).__LF_S__ ?? 0"
                                            :cellValue="item.row && item.row[col.dataIndex]"
                                            :expanded="item.row && item.row.__EXP__"
                                            :tree-expanded="item.row && item.row.__T_EXP__"
                                            :level="item.row.__T_LV__ || 0"
                                            :expandable="isTreeExpandable(item.row)"
                                            :tree-loading="Boolean(item.row.__T_LOADING__)"
                                            :show-guide="col.type === 'tree-node' ? props.treeConfig?.showGuide : void 0"
                                        />
                                        <div v-else-if="!col.type" class="table-cell-wrapper" tabindex="-1" :title="item.row[col.dataIndex] || ''">
                                            {{
                                                (item.row && item.row[col.dataIndex]) != null
                                                    ? item.row && item.row[col.dataIndex]
                                                    : getEmptyCellText(col, item.row)
                                            }}
                                        </div>
                                        <div v-else-if="col.type === 'seq'" class="table-cell-wrapper" tabindex="-1">
                                            {{ (props.seqConfig.startIndex || 0) + getAbsoluteRowIndex(item.rowIndex) + 1 }}
                                        </div>
                                        <TreeNodeCell
                                            v-else-if="col.type === 'tree-node'"
                                            class="table-cell-wrapper"
                                            tabindex="-1"
                                            :col="col"
                                            :row="item.row"
                                            :cell-value="item.row[col.dataIndex]"
                                            :row-index="getAbsoluteRowIndex(item.rowIndex)"
                                            :col-index="(col as PrivateStkTableColumn<DT>).__LF_S__ ?? 0"
                                            :tree-expanded="Boolean(item.row.__T_EXP__)"
                                            :tree-loading="Boolean(item.row.__T_LOADING__)"
                                            :level="item.row.__T_LV__ || 0"
                                            :expandable="isTreeExpandable(item.row)"
                                            :show-guide="props.treeConfig?.showGuide"
                                        ></TreeNodeCell>
                                        <div v-else class="table-cell-wrapper" tabindex="-1" :title="item.row[col.dataIndex] || ''">
                                            <DragHandle v-if="col.type === 'dragRow'" />
                                            <TreeFoldIcon
                                                v-else-if="col.type === 'expand'"
                                                :expandable="true"
                                                :expanded="Boolean(item.row.__EXP__ && colKeyGen(item.row.__EXP__) === colKeyGen(col))"
                                            />
                                            <span v-if="item.row[col.dataIndex] != null">{{ item.row[col.dataIndex] }}</span>
                                        </div>
                                    </td>
                                </template>
                                <td v-if="virtualX_on" class="vt-x-right"></td>
                            </template>
                        </tr>
                        <tr
                            v-else-if="item.type === 'above-ph'"
                            class="vt-above-viewport-ph-row"
                            :data-above-count="item.count"
                            :style="`height: calc(var(--row-height) * ${item.count})`"
                        ></tr>
                        <tr
                            v-else
                            class="vt-below-viewport-ph"
                            :data-below-count="item.count"
                            :style="`height: calc(var(--row-height) * ${item.count})`"
                        ></tr>
                    </template>
                    <template v-if="!isExperimentalScrollY">
                        <tr v-if="virtual_on && !isSRBRActive" :style="offsetBottomStyle"></tr>
                        <tr v-if="SRBRBottomHeight" :style="SRBRBottomStyle"></tr>
                    </template>
                </tbody>
            </table>
            <ScrollbarThumb
                v-if="scrollbarOptions.enabled && scrollbarOptions.mode === 'dom' && showScrollbar.y"
                direction="vertical"
                :state="scrollbar"
                @drag-start="onVerticalScrollbarMouseDown"
            />
        </div>
        <div v-if="noDataVisible && showNoData" class="stk-table-no-data" :class="{ 'no-data-full': noDataFull }">
            <slot name="empty">暂无数据</slot>
        </div>
        <slot name="customBottom"></slot>
        <ScrollbarThumb
            v-if="scrollbarOptions.enabled && scrollbarOptions.mode === 'dom' && showScrollbar.x"
            direction="horizontal"
            :state="scrollbar"
            @drag-start="onHorizontalScrollbarMouseDown"
        />
    </div>
</template>

<!-- Vue 2.7 compatible: add component name -->
<script lang="ts">
export default {
    name: 'StkTable',
};
</script>

<script setup lang="ts">
/**
 * StkTable 主组件（Vue 3 / Vue 2.7）
 *
 * 这是一个超大的核心组件文件，约 1800+ 行。理解它时请按以下「分区地图」定位：
 *
 * 1. 顶部（template 261 行前）
 *    渲染结构：滚动容器 + 原生 <table>。包括 colgroup（固定模式列宽）、thead（多级表头、
 *    sticky 固定）、tbody（虚拟滚动 tr / 空 td 定位）、tfoot（汇总行）、自定义滚动条容器。
 *    通过 CSS 类（如 virtual / virtual-x / area-selection / theme 等）联动对应 hook 状态。
 *
 * 2. script setup（270 行起）
 *    - props 定义：全部配置项，即公共 API（对应 types/index.ts 与文档 table-props.md）。
 *    - 大量 useXxx hooks 的组装：本文件只做「装配」，具体逻辑在对应 hook 中。
 *
 * 3. 核心 hook 与职责（均在 src/StkTable/use*.ts）：
 *    - useVirtualScroll     XY 轴虚拟滚动（可视区裁剪、占位 tr/th 定位、scroll 计算）
 *    - useTableColumns      列配置归一化 / 多级表头展开为叶子列
 *    - useFixedCol/useFixedStyle/getFixedColPosition  固定列 sticky/relative 定位
 *    - useSorter/useTableColumns.sort  排序（本地/远端、多列）
 *    - useColResize/useThDrag/useTrDrag  列宽调整 / 表头拖拽 / 行拖拽
 *    - useMergeCells/useMaxRowSpan  单元格合并与最大行跨
 *    - useRowExpand/useTree  展开行 / 树形
 *    - useHighlight         单元格/行高亮（Web Animations API 或 css）
 *    - useAreaSelection (features/)  区域选取（Excel 式键盘操作）
 *    - useScrollbar/useScrollRowByRow/useWheeling  自定义滚动条 / 按行滚动 / 滚轮
 *    - useAutoResize        容器尺寸自动适配
 *
 * 4. expose：对外暴露的实例方法（对应文档 expose.md），供 ref 调用。
 *
 * 注意：此文件与 vue2.7 兼容，props 不可抽离到独立文件（见下方注释），修改时注意不要破坏兼容性。
 *
 * @author japlus
 */
import { computed, getCurrentInstance, h, isReactive, nextTick, onMounted, provide, ref, shallowRef, toRaw, watch } from 'vue';
import * as VueRuntime from 'vue';
import DragHandle from './components/DragHandle.vue';
import NativeScrollbarLayer from './components/NativeScrollbarLayer.vue';
import PlainBodyRow from './components/PlainBodyRow.vue';
import ScrollbarThumb from './components/ScrollbarThumb.vue';
import SortIcon from './components/SortIcon.vue';
import TreeNodeCell from './components/TreeNodeCell.vue';
import TreeFoldIcon from './components/TreeFoldIcon.vue';
import {
    CELL_KEY_SEPARATE,
    DEFAULT_ROW_ACTIVE_CONFIG,
    DEFAULT_ROW_HEIGHT,
    DEFAULT_SMOOTH_SCROLL,
    DEFAULT_SORT_CONFIG,
    IS_LEGACY_MODE,
} from './const';
import type { FilterStatus } from './custom-cells/FilterCell/types';
import { useAreaSelectionName } from './features';
import { ON_DEMAND_FEATURE } from './registerFeature';
import {
    AreaSelectionConfig,
    AreaSelectionRange,
    AutoRowHeightConfig,
    ColResizableConfig,
    DragRowConfig,
    ExpandConfig,
    ExperimentalConfig,
    FooterConfig,
    HeaderDragConfig,
    HighlightConfig,
    Order,
    PrivateRowDT,
    PrivateStkTableColumn,
    RowActiveOption,
    ScrollAxisTarget,
    ScrollbarMode,
    ScrollbarOptions,
    ScrollToFn,
    ScrollToOptions,
    SeqConfig,
    SortConfig,
    StkTableColumn,
    TagType,
    TreeConfig,
    UniqKey,
    UniqKeyProp,
    ViewTransitionConfig,
} from './types/index';
import { useFlip } from './useFlip';
import { isThemeTransitionOn } from './utils/transition';
import { useAutoResize } from './useAutoResize';
import { useColResize } from './useColResize';
import { useFixedCol } from './useFixedCol';
import { useFixedStyle } from './useFixedStyle';
import { useGetFixedColPosition } from './useGetFixedColPosition';
import { useHighlight } from './useHighlight';
import { useKeyboardArrowScroll } from './useKeyboardArrowScroll';
import { useMaxRowSpan } from './useMaxRowSpan';
import { createMergeCellsCache } from './mergeCellsCache';
import { useMergeCells } from './useMergeCells';
import { useRowExpand } from './useRowExpand';
import { useScrollbar } from './useScrollbar';
import { useScrollRowByRow } from './useScrollRowByRow';
import { useSorter } from './useSorter';
import { useTableColumns } from './useTableColumns';
import { useThDrag } from './useThDrag';
import { useTrDrag } from './useTrDrag';
import { useTree } from './useTree';
// import { useIndexResolver } from './useIndexResolver';
import { useVirtualScroll } from './useVirtualScroll';
import { useWheeling } from './useWheeling';
import { STK_TABLE_INSTANCE_KEY } from './context';
import { useDomBodyRenderer } from './useDomBodyRenderer';
import type { DomBodyCellContent, DomBodyCellDesc, DomBodyComponentDesc, DomBodyTrDesc } from './useDomBodyRenderer';
import { createStkTableId, getCalculatedColWidth } from './utils/constRefUtils';
import { filterValueEqual, getClosestColKey, getClosestTd, getClosestTr, getClosestTrIndex, rafThrottle, transformWidthToStr } from './utils/index';

/** Generic stands for DataType */
type DT = any & PrivateRowDT;

/** generate table instance id */
const stkTableId = createStkTableId();

// Vue 2.7 compatible: use export default instead of defineOptions
// defineOptions({ name: 'StkTable' });
/**
 * props cannot be placed in a separate file. It will cause compilation errors with vue 2.7 compiler.
 */
const props = withDefaults(
    defineProps<{
        /** 表格宽度*/
        width?: string;
        /** 最小表格宽度 @deprecated*/
        minWidth?: string;
        /** 表格最大宽度 @deprecated*/
        maxWidth?: string;
        /** 斑马线条纹 */
        stripe?: boolean;
        /** 是否使用 table-layout:fixed(低版本浏览器需要设置table) */
        fixedMode?: boolean;
        /** 是否隐藏表头 */
        headless?: boolean;
        /** 主题，亮、暗 */
        theme?: 'light' | 'dark';
        /**
         * 行高
         * - `props.autoRowHeight` 为 `true` 时，将表示为期望行高，用于计算。不再影响实际行高。
         * - 支持动态修改，修改后自动重算可视区行数与滚动高度，并与 `--row-height` 保持同步。
         */
        rowHeight?: number;
        /**
         * 是否可变行高
         * - 设置为 `true` 时, `props.rowHeight` 将表示为期望行高，用于计算。不再影响实际行高。
         */
        autoRowHeight?: boolean | AutoRowHeightConfig<DT>;
        /** 是否高亮鼠标悬浮的行 */
        rowHover?: boolean;
        /** 是否高亮选中的行 */
        rowActive?: boolean | RowActiveOption<DT>;
        /**
         * @deprecated
         */
        rowCurrentRevokable?: boolean;
        /**
         * 表头行高。default = rowHeight
         * - 支持动态修改，表头占用的表体行数（pageSize）随之重算。
         */
        headerRowHeight?: number | string;
        /**
         * 表尾行高。default = rowHeight
         * - 支持动态修改。表尾行悬浮于滚动区底部，不计入虚拟滚动的总高度。
         */
        footerRowHeight?: number | string;
        /** 虚拟滚动 */
        virtual?: boolean;
        /** x轴虚拟滚动(必须设置列宽)*/
        virtualX?: boolean;
        /** 表格列配置 */
        columns?: StkTableColumn<DT>[];
        /** 表格数据源 */
        dataSource?: DT[];
        /** 行唯一键 （行唯一值不能为undefined） */
        rowKey?: UniqKeyProp;
        /** 列唯一键 */
        colKey?: UniqKeyProp;
        /** 空值展示文字 */
        emptyCellText?: string | ((option: { row: DT; col: StkTableColumn<DT> }) => string);
        /** 暂无数据兜底高度是否撑满 */
        noDataFull?: boolean;
        /** 是否展示暂无数据 */
        showNoData?: boolean;
        /** 是否服务端排序，true则不排序数据 */
        sortRemote?: boolean;
        /** 表头是否溢出展示... */
        showHeaderOverflow?: boolean;
        /** 表体溢出是否展示... */
        showOverflow?: boolean;
        /** 是否增加行hover class $*$ rename*/
        showTrHoverClass?: boolean;
        /** 是否高亮鼠标悬浮的单元格 */
        cellHover?: boolean;
        /** 是否高亮选中的单元格 */
        cellActive?: boolean;
        /** 单元格再次点击否可以取消选中 (cellActive=true)*/
        selectedCellRevokable?: boolean;
        /** 是否启用单元格范围选中（拖拽选区） */
        areaSelection?: boolean | AreaSelectionConfig;
        /** 表头是否可拖动。支持回调函数。 */
        headerDrag?: boolean | HeaderDragConfig<DT>;
        /**
         * 给行附加className<br>
         * FIXME: 是否需要优化，因为不传此prop会使表格行一直执行空函数，是否有影响
         */
        rowClassName?: (row: DT, i: number) => string | undefined;
        /**
         * 列宽是否可拖动(需要设置v-model:columns)<br>
         * **不要设置**列minWidth，**必须**设置width<br>
         * 列宽拖动时，每一列都必须要有width，且minWidth/maxWidth不生效。table width会变为"fit-content"。
         * - 会自动更新props.columns中的with属性
         */
        colResizable?: boolean | ColResizableConfig<DT>;
        /** 可拖动至最小的列宽 */
        colMinWidth?: number;
        /**
         * 单元格分割线。
         * 默认横竖都有
         * "h" - 仅展示横线
         * "v" - 仅展示竖线
         * "body-v" - 仅表体展示竖线
         */
        bordered?: boolean | 'h' | 'v' | 'body-v' | 'body-h';
        /**
         * 自动重新计算虚拟滚动高度宽度。默认true
         * [非响应式]
         * 传入方法表示resize后的回调
         */
        autoResize?: boolean | (() => void);
        /** 是否展示固定列阴影。为节省性能，默认false。 */
        fixedColShadow?: boolean;
        /** 优化vue2 滚动 */
        optimizeVue2Scroll?: boolean;
        /** 排序配置 */
        sortConfig?: SortConfig<DT>;
        /** 隐藏头部title。可传入colKey数组 */
        hideHeaderTitle?: boolean | string[];
        /** 高亮配置 */
        highlightConfig?: HighlightConfig;
        /** 序号列配置 */
        seqConfig?: SeqConfig;
        /** 展开行配置 */
        expandConfig?: ExpandConfig;
        /** 行拖动配置 */
        dragRowConfig?: DragRowConfig;
        /** 树形配置 */
        treeConfig?: TreeConfig;
        /**
         * 表格过渡动画。默认开启（`true`）；传 `false` 或按操作关闭可逐项禁用。
         * Vue 2.7 需要在此声明布尔类型以支持无值属性。
         * @see ViewTransitionConfig
         */
        viewTransition?: boolean | ViewTransitionConfig;
        /**
         * 固定头，固定列实现方式。(非响应式)
         *
         * relative：固定列只会放在props.columns的两侧。
         * - 如果列宽会变动则谨慎使用。
         * - 多级表头固定列慎用
         *
         * 低版本浏览器强制为'relative'，
         */
        cellFixedMode?: 'sticky' | 'relative';
        /**
         * 是否平滑滚动。default: chrome < 85 ? true : false
         * - false: 使用 onwheel 滚动。为了防止滚动过快导致白屏。
         * - true: 不使用 onwheel 滚动。鼠标滚轮滚动时更加平滑。滚动过快时会白屏。
         */
        smoothScroll?: boolean;
        /**
         * 按整数行纵向滚动
         * - scrollbar：仅拖动滚动条生效
         */
        scrollRowByRow?: boolean | 'scrollbar';
        /**
         * 自定义滚动条配置
         * - false: 使用主表原生滚动条（默认）
         * - true: 使用内置 DOM 滑块（mode: 'dom'）
         * - ScrollbarOptions: 启用并配置自定义滚动条
         */
        scrollbar?: boolean | ScrollbarOptions;
        /**
         * 实验性功能配置
         */
        experimental?: ExperimentalConfig;
        /** 表格底部合计行数据 */
        footerData?: DT[];
        /** 表格底部配置 */
        footerConfig?: FooterConfig;
    }>(),
    {
        width: '',
        fixedMode: false,
        stripe: false,
        minWidth: '',
        maxWidth: '',
        headless: false,
        theme: 'light',
        rowHeight: DEFAULT_ROW_HEIGHT,
        autoRowHeight: () => false,
        footerData: () => [],
        rowHover: true,
        rowActive: () => DEFAULT_ROW_ACTIVE_CONFIG,
        rowCurrentRevokable: true,
        headerRowHeight: DEFAULT_ROW_HEIGHT,
        footerRowHeight: DEFAULT_ROW_HEIGHT,
        virtual: false,
        virtualX: false,
        columns: () => [],
        dataSource: () => [],
        rowKey: '',
        colKey: void 0,
        emptyCellText: '--',
        noDataFull: false,
        showNoData: true,
        sortRemote: false,
        showHeaderOverflow: false,
        showOverflow: false,
        showTrHoverClass: false,
        cellHover: false,
        cellActive: false,
        selectedCellRevokable: true,
        areaSelection: false,
        headerDrag: () => false,
        rowClassName: () => '',
        colResizable: () => false,
        colMinWidth: 10,
        bordered: true,
        autoResize: true,
        fixedColShadow: false,
        optimizeVue2Scroll: false,
        sortConfig: () => DEFAULT_SORT_CONFIG,
        hideHeaderTitle: false,
        highlightConfig: () => ({}),
        seqConfig: () => ({}),
        expandConfig: () => ({}),
        dragRowConfig: () => ({}),
        treeConfig: () => ({}),
        cellFixedMode: 'sticky',
        smoothScroll: DEFAULT_SMOOTH_SCROLL,
        scrollRowByRow: false,
        scrollbar: false,
        experimental: () => ({}),
        footerConfig: () => ({ position: 'bottom' }),
        viewTransition: true,
    },
);

const emits = defineEmits<{
    /**
     * 排序变更触发。defaultSort.dataIndex 找不到时，col 将返回null。
     *
     * ```(col: StkTableColumn<DT> | null, order: Order, data: DT[], sortConfig: SortConfig<DT>)```
     */
    (e: 'sort-change', col: StkTableColumn<DT> | null, order: Order, data: DT[], sortConfig: SortConfig<DT>): void;
    /**
     * 一行点击事件
     *
     * ```(ev: MouseEvent, row: DT, data: { rowIndex: number })```
     */
    (e: 'row-click', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
    /**
     * 选中一行触发。ev返回null表示不是点击事件触发的
     *
     * ```(ev: MouseEvent | null, row: DT | undefined, data: { select: boolean} })```
     */
    (e: 'current-change', ev: MouseEvent | null, row: DT | undefined, data: { select: boolean }): void;
    /**
     * 选中单元格触发。ev返回null表示不是点击事件触发的
     *
     * ```(ev: MouseEvent | null, data: { select: boolean; row: DT | undefined; col: StkTableColumn<DT> | null })```
     */
    (e: 'cell-selected', ev: MouseEvent | null, data: { select: boolean; row: DT | undefined; col: StkTableColumn<DT> | undefined }): void;
    /**
     * 行双击事件
     *
     * ```(ev: MouseEvent, row: DT, data: { rowIndex: number })```
     */
    (e: 'row-dblclick', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
    /**
     * 表头右键事件
     *
     * ```(ev: MouseEvent)```
     */
    (e: 'header-row-menu', ev: MouseEvent): void;
    /**
     * 表体行右键点击事件
     *
     * ```(ev: MouseEvent, row: DT, data: { rowIndex: number })```
     */
    (e: 'row-menu', ev: MouseEvent, row: DT, data: { rowIndex: number }): void;
    /**
     * 单元格点击事件
     *
     * ```(ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number })```
     */
    (e: 'cell-click', ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number }): void;
    /**
     * 单元格鼠标进入事件
     *
     * ```(ev: MouseEvent, row: DT, col: StkTableColumn<DT>)```
     */
    (e: 'cell-mouseenter', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
    /**
     * 单元格鼠标移出事件
     *
     * ```(ev: MouseEvent, row: DT, col: StkTableColumn<DT>)```
     */
    (e: 'cell-mouseleave', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
    /**
     * 单元格悬浮事件
     *
     * ```(ev: MouseEvent, row: DT, col: StkTableColumn<DT>)```
     */
    (e: 'cell-mouseover', ev: MouseEvent, row: DT, col: StkTableColumn<DT>): void;
    /**
     * 单元格鼠标按下事件
     *
     * ```(ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number })```
     */
    (e: 'cell-mousedown', ev: MouseEvent, row: DT, col: StkTableColumn<DT>, data: { rowIndex: number }): void;
    /**
     * 表头单元格点击事件
     *
     * ```(ev: MouseEvent, col: StkTableColumn<DT>)```
     */
    (e: 'header-cell-click', ev: MouseEvent, col: StkTableColumn<DT>): void;
    /**
     * 表格滚动事件
     *
     * ```(ev: Event, data: { startIndex: number; endIndex: number })```
     */
    (e: 'scroll', ev: Event, data: { startIndex: number; endIndex: number }): void;
    /**
     * 表格横向滚动事件
     *
     * ```(ev: Event)```
     */
    (e: 'scroll-x', ev: Event): void;
    /**
     * 表头列拖动事件
     *
     * ```(dragStartKey: string, targetColKey: string)```
     */
    (e: 'col-order-change', dragStartKey: string, targetColKey: string): void;
    /**
     * 表头列拖动开始
     *
     * ```(dragStartKey: string)```
     */
    (e: 'th-drag-start', dragStartKey: string): void;
    /**
     * 表头列拖动drop
     *
     * ```(targetColKey: string)```
     */
    (e: 'th-drop', targetColKey: string): void;
    /**
     * 行拖动事件
     *
     * ```(dragStartKey: string, targetRowKey: string)```
     */
    (e: 'row-order-change', dragStartKey: string, targetRowKey: string): void;
    /**
     * 列宽变动时触发
     *
     *  ```(col: StkTableColumn<DT>)```
     */
    (e: 'col-resize', col: StkTableColumn<DT>): void;
    /**
     * 展开行触发
     *
     * ```( data: { expanded: boolean; row: DT; col: StkTableColumn<DT> })```
     */
    (e: 'toggle-row-expand', data: { expanded: boolean; row: DT; col: StkTableColumn<DT> | null }): void;
    /**
     * 点击展开树行触发
     *
     * ```( data: { expanded: boolean; row: DT; col: StkTableColumn<DT> })```
     */
    (e: 'toggle-tree-expand', data: { expanded: boolean; row: DT; col: StkTableColumn<DT> | null }): void;
    /**
     * 单元格选区变更事件
     *
     * ```(ranges: AreaSelectionRange[])```
     */
    (e: 'area-selection-change', ranges: AreaSelectionRange[]): void;
    /**
     * 筛选变更触发(Beta)
     *
     * ```(status: Record<UniqKey, FilterStatus>)```
     */
    (e: 'filter-change', status: Record<UniqKey, FilterStatus>): void;
    /**
     * v-model:columns col resize 时更新宽度
     */
    (e: 'update:columns', cols: StkTableColumn<DT>[]): void;
}>();

// 仅支持vue3.3+
// const slots = defineSlots<{
//     /** 表头插槽 */
//     tableHeader(props: { col: StkTableColumn<DT> }): void;
//     /** 空状态插槽 */
//     empty(): void;
// }>();

const tableContainerRef = ref<HTMLDivElement>();
const tableScrollContainerRef = ref<HTMLDivElement>();
const colResizeIndicatorRef = ref<HTMLDivElement>();
const trRef = ref<HTMLTableRowElement[]>();

/** FLIP 位移动画：列/行交换与展开收起的真实位移过渡（不依赖 View Transitions） */
const runFlip = useFlip(props, tableContainerRef);
provide('stkTheme', computed(() => props.theme));

/** 当前 StkTable 实例：供内置/自定义单元格 inject 使用（DOM 渲染器挂载组件时需要通过 vnode.appContext 注入） */
const stkTableInstance = getCurrentInstance();
provide(STK_TABLE_INSTANCE_KEY, stkTableInstance);
const vueRender = (VueRuntime as any).render;
const canRenderCustomCell = typeof vueRender === 'function';
const domCellAppContext = (() => {
    const appContext = stkTableInstance?.appContext;
    if (!appContext) return void 0;
    const provides = Object.create(appContext.provides || {});
    provides[STK_TABLE_INSTANCE_KEY as any] = stkTableInstance;
    return { ...appContext, provides };
})();

/** 是否使用 relative 固定头和列 */
const isRelativeMode = ref(IS_LEGACY_MODE ? true : props.cellFixedMode === 'relative');

/** 表格底部是否吸附在顶部 */
const isFooterTop = computed(() => props.footerConfig?.position === 'top');

/** 表格底部标签名：顶部吸附用 tbody，底部吸附用 tfoot */
const footerTagName = computed(() => (isFooterTop.value ? 'tbody' : 'tfoot'));

/**
 * 当前选中的一行
 * - shallowRef： 使 currentRow.value === row 地址相同。防止rowKeyGen 的WeakMap key不一致。
 */
const currentRow = shallowRef<DT>();
/**
 * 保存当前选中行的key<br>
 * 原因：vue3 不用ref包dataSource时，row为原始对象，与currentItem（Ref）相比会不相等。
 */
const currentRowKey = ref<UniqKey | undefined>();
/** 当前选中的单元格key  */
const currentSelectedCellKey = ref<string | undefined>();
/** 当前hover行 */
let currentHoverRow: DT | null = null;
/** 当前hover的行的key */
const currentHoverRowKey = ref<UniqKey | null>(null);
/** 当前hover的列的key */
// const currentColHoverKey = ref(null);

const [tableHeaders, tableHeadersForCalc, dealColumns] = useTableColumns<DT>(props.virtualX, isRelativeMode);

const filterStatus = ref<Record<UniqKey, FilterStatus>>({});

/** 最后一行的tableHeaders.内容是 props.columns 的引用集合  */
const tableHeaderLast = computed(() => tableHeadersForCalc.value.slice(-1)[0] || []);

const isTreeData = computed(() => {
    return props.columns.some(col => col.type === 'tree-node');
});

const rowActiveProp = computed<Required<RowActiveOption<DT>>>(() => {
    const { rowActive } = props;
    if (typeof rowActive === 'boolean') {
        return {
            ...DEFAULT_ROW_ACTIVE_CONFIG,
            enabled: rowActive ?? true,
            revokable: Boolean(props.rowCurrentRevokable),
        };
    } else {
        return { ...DEFAULT_ROW_ACTIVE_CONFIG, ...rowActive };
    }
});

const dataSourceCopy = shallowRef<DT[]>([]);

/** 空数据态：computed 等值短路，dataSource 替换但非空时不触发整表重渲染（DOM tbody 自行增量更新） */
const noDataVisible = computed(() => !dataSourceCopy.value || !dataSourceCopy.value.length);

const rowKeyGenComputed = computed(() => {
    const { rowKey } = props;
    if (typeof rowKey === 'function') {
        return (row: DT) => (rowKey as (row: DT) => string)(row);
    } else {
        return (row: DT) => row[rowKey];
    }
});

const colKeyGen = computed<(col: StkTableColumn<DT>) => string>(() => {
    const { colKey } = props;
    if (colKey === void 0) {
        return col => col.key || col.dataIndex;
    } else if (typeof colKey === 'function') {
        return col => (colKey as (col: StkTableColumn<DT>) => string)(col);
    } else {
        return col => (col as any)[colKey];
    }
});

const getEmptyCellText = computed(() => {
    const { emptyCellText } = props;
    if (typeof emptyCellText === 'string') {
        return () => emptyCellText;
    } else {
        return (col: StkTableColumn<DT>, row: DT) => emptyCellText({ row, col });
    }
});

/** scroll-row-by-row total-height */
const SRBRTotalHeight = computed(() => {
    if (!isSRBRActive.value || !props.virtual) return 0;
    const bodyHeight = dataSourceCopy.value.length * virtualScroll.value.rowHeight;
    if (!isNativeRowDrag.value) return bodyHeight + tableHeaderHeight.value;
    const headerHeight = props.headless ? 0 : tableHeaderHeight.value;
    return bodyHeight + headerHeight + props.footerData.length * Number(props.footerRowHeight);
});
const SRBRBottomHeight = computed(() => {
    if (!isSRBRActive.value || !props.virtual || isNativeRowDrag.value) return 0;
    const { containerHeight, rowHeight } = virtualScroll.value;
    return (containerHeight - tableHeaderHeight.value) % rowHeight;
});

const scrollbarOptions = computed<Required<ScrollbarOptions>>(() => {
    const options = typeof props.scrollbar === 'object' ? props.scrollbar : void 0;
    const mode: ScrollbarMode = options ? (options.enabled === false ? 'native' : (options.mode ?? 'dom')) : props.scrollbar === true ? 'dom' : 'native';
    return { minHeight: 20, minWidth: 20, width: 8, height: 8, ...options, mode, enabled: mode !== 'native' };
});

const isExperimentalScrollY = computed(() => {
    if (scrollbarOptions.value?.enabled && props.scrollRowByRow) {
        return true;
    }
    return props.experimental?.scrollY;
});

const rowKeyGenCache = new WeakMap();

// 使用 useSorter hook 管理排序逻辑
const [sortStates, sortCol, onColumnSort, setSorter, resetSorter, getSortColumns, dealDefaultSorter, getColumnSortState, sortData] = useSorter<DT>(
    props,
    emits,
    colKeyGen,
    tableHeaderLast,
    dataSourceCopy,
    initDataSource,
    onDataSourceChange,
);

let nativeRowDragStart = 0;
const nativeRowDragScrollTop = ref(0);
const [isSRBRActive] = useScrollRowByRow(props, tableContainerRef, startNativeRowDrag, endNativeRowDrag);
const canPreserveNativeRowDragOffset = computed(
    () =>
        props.scrollRowByRow === 'scrollbar' &&
        virtual_on.value &&
        !isExperimentalScrollY.value &&
        !isRelativeMode.value &&
        !props.autoRowHeight &&
        !tableHeaderLast.value.some(col => col.type === 'expand'),
);
const isNativeRowDrag = computed(() => isSRBRActive.value && canPreserveNativeRowDragOffset.value);
const nativeRowDragStyle = computed(() => {
    if (!isNativeRowDrag.value) return;
    return { top: `${virtualScroll.value.offsetTop - nativeRowDragScrollTop.value}px` };
});

function startNativeRowDrag(container: HTMLElement) {
    if (!canPreserveNativeRowDragOffset.value) return;
    nativeRowDragStart = container.scrollTop;
    nativeRowDragScrollTop.value = nativeRowDragStart;
    updateVirtualScrollY(nativeRowDragStart);
}

function updateNativeRowDrag(container: HTMLElement, scrollTop: number) {
    const { rowHeight } = virtualScroll.value;
    const atEdge = scrollTop <= 0 || scrollTop >= container.scrollHeight - container.clientHeight;
    const rowDelta = Math.trunc((scrollTop - nativeRowDragStart) / rowHeight);
    nativeRowDragScrollTop.value = atEdge ? scrollTop : nativeRowDragStart + rowDelta * rowHeight;
    updateVirtualScrollY(nativeRowDragScrollTop.value);
}

function endNativeRowDrag(container: HTMLElement) {
    if (!isNativeRowDrag.value || !tableScrollContainerRef.value) return;
    // 到达边缘后，sticky 的实际偏移可能受滚动容器边界限制。
    const wrapperTop = tableScrollContainerRef.value.getBoundingClientRect().top - container.getBoundingClientRect().top - container.clientTop;
    container.scrollTop = virtualScroll.value.offsetTop - wrapperTop;
    updateVirtualScrollY(container.scrollTop);
}

const [onThDragStart, onThDragOver, onThDrop, onThDragEnd, onThDragLeave, isHeaderDraggable] = useThDrag(props, emits, colKeyGen, runFlip);

const [onTrDragStart, onTrDragEnter, onTrDragOver, onTrDrop, onTrDragEnd] = useTrDrag(props, emits, dataSourceCopy, runFlip);

const [maxRowSpan, updateMaxRowSpan, getMaxRowSpanValue] = useMaxRowSpan(props, tableHeaderLast, rowKeyGen, dataSourceCopy);

/**
 * mergeCells 结果共享缓存：useVirtualScroll（可视列范围修正）与 useMergeCells
 * （hidden map 构建 / 视口上方占位 / 渲染）共用，同一单元格只调用一次用户回调，
 * 且可跨滚动帧复用（数据/列变化时才清空）。
 */
const mergeCellsCache = createMergeCellsCache();

const [
    virtualScroll,
    virtualScrollX,
    virtual_on,
    virtual_dataSourcePart,
    virtual_offsetBottom,
    virtualX_on,
    virtualX_offsetRight,
    tableHeaderHeight,
    initVirtualScroll,
    initVirtualScrollY,
    initVirtualScrollX,
    updateVirtualScrollY,
    updateVirtualScrollX,
    setAutoHeight,
    clearAllAutoHeight,
    getRowsHeight,
    refreshRowHeightEstimates,
    clearColWidthCache,
    virtualX_tableHeaders,
    expandRowColspan,
    theadVirtualX,
    virtualX_columnPart,
    virtualX_expandColSegments,
    // 内部诊断用（测试通过 setupState 访问），不加入 defineExpose
    getRowHeightCacheInfo,
] = useVirtualScroll(
    props,
    tableContainerRef,
    trRef,
    dataSourceCopy,
    tableHeaderLast,
    tableHeaders,
    rowKeyGen,
    maxRowSpan,
    getMaxRowSpanValue,
    scrollbarOptions,
    isExperimentalScrollY,
    isRelativeMode,
    mergeCellsCache,
);

/** requestAnimationFrame throttled version of updateVirtualScrollY for smoother wheel scrolling */
const rafUpdateVirtualScrollYForWheel = rafThrottle(updateVirtualScrollY);

const [
    scrollbar,
    showScrollbar,
    onVerticalScrollbarMouseDown,
    onHorizontalScrollbarMouseDown,
    updateCustomScrollbar,
    nativeX,
    nativeY,
    nativeRange,
    onNativeScrollbarScroll,
] = useScrollbar(
    props,
    tableContainerRef,
    virtualScroll,
    virtualScrollX,
    updateVirtualScrollY,
    scrollbarOptions,
    isExperimentalScrollY,
    updateVirtualScrollX,
);

/** 接收 NativeScrollbarLayer 内部代理滚动区的 DOM 引用，交给 useScrollbar 同步滚动位置 */
function onNativeScrollbarRefs(refs: { x?: HTMLDivElement; y?: HTMLDivElement }) {
    nativeX.value = refs.x;
    nativeY.value = refs.y;
}

/**
 * 是否允许把虚拟窗口内的连续空行合并为占位 tr。
 * autoRowHeight 时容器不定义 --row-height 且行高不均匀，不能合并。
 */
const canMergeEmptyRows = computed(() => virtual_on.value && !props.autoRowHeight);

/** 视口上方行数（rowspan/stripe 修正区域）。不允许合并时为 0（上方行走常规行渲染） */
const aboveViewportRowCount = computed(() => {
    if (!canMergeEmptyRows.value) return 0;
    const part = virtual_dataSourcePart.value;
    const { startIndex, viewportStartIndex } = virtualScroll.value;
    return Math.min(part.length, Math.max(0, viewportStartIndex - startIndex));
});

/**
 * 视口下方可合并的占位行数。
 * rowspan 修正会使 endIndex 超出 viewportEndIndex，二者之间的行无可见内容
 * （跨视口的合并单元格由视口内锚点覆盖），此前逐行渲染为空 tr。
 * 这里将其合并为占位 tr（按跨界 rowspan 结束行切段，见 belowPhSegments），
 * 用 `height: calc(var(--row-height) * N)` 保持总高度，
 * 大 rowspan 场景下可显著减少 DOM 节点数。
 * 行高不均匀时（autoRowHeight / 该区域存在展开行）不能按统一行高合并，返回 0。
 */
const belowViewportRowCount = computed(() => {
    if (!canMergeEmptyRows.value) return 0;
    const part = virtual_dataSourcePart.value;
    const { startIndex, viewportEndIndex } = virtualScroll.value;
    // 视口行数（含 rowspan/stripe 修正的越界部分），钳制到实际数据长度
    const viewportCount = Math.min(part.length, Math.max(0, viewportEndIndex - startIndex + 1));
    const count = part.length - viewportCount;
    if (count <= 0) return 0;
    // 展开行有独立行高（--row-height 被行内覆写），不能参与统一行高合并
    for (let i = viewportCount; i < part.length; i++) {
        if (part[i]?.__EXP_R__) return 0;
    }
    return count;
});

const [hiddenCellMap, mergeCellsWrapper, hoverMergedCells, activeMergedCells, aboveViewportColumnMap, aboveEmptyBlocks, belowPhSegments] =
    useMergeCells(
        computed(() => (props.rowHover ? currentHoverRowKey.value : null)),
        computed(() => (rowActiveProp.value.enabled ? currentRowKey.value : void 0)),
        tableHeaderLast,
        rowKeyGen,
        colKeyGen,
        virtual_dataSourcePart,
        virtualScroll,
        virtualX_columnPart,
        dataSourceCopy,
        mergeCellsCache,
        canMergeEmptyRows,
        belowViewportRowCount,
    );

const getFixedColPosition = useGetFixedColPosition(tableHeadersForCalc, colKeyGen);

const getFixedStyle = useFixedStyle<DT>(props, isRelativeMode, getFixedColPosition, virtualScroll, virtualScrollX, virtualX_on, virtualX_offsetRight);

const [highlightSteps, setHighlightDimRow, setHighlightDimCell] = useHighlight(props, stkTableId, tableContainerRef);

function getRowIndex(row: DT): number {
    const targetKey = rowKeyGen(row);
    return dataSourceCopy.value.findIndex(item => rowKeyGen(item) === targetKey);
}

function getColumnIndex(column: PrivateStkTableColumn<DT>): number {
    const targetKey = colKeyGen.value(column);
    return tableHeaderLast.value.findIndex(item => colKeyGen.value(item) === targetKey);
}

const {
    config: areaSelectionConfig,
    isSelecting: isAreaSelecting,
    onMD: onSelectionMouseDown,
    // getClass: getAreaSelectionClasses,
    // getRowClass: getAreaSelectionRowClass,
    get: getSelectedArea,
    set: setAreaSelection,
    clear: clearSelectedArea,
    copy: copySelectedArea,
} = ON_DEMAND_FEATURE[useAreaSelectionName](
    props,
    emits,
    tableContainerRef,
    dataSourceCopy,
    tableHeaderLast,
    colKeyGen,
    cellKeyGen,
    scrollTo,
    virtualScroll,
    virtualScrollX,
    getRowIndex,
    getColumnIndex,
);

/** 键盘箭头滚动 */
useKeyboardArrowScroll(tableContainerRef, props, scrollTo, virtualScroll, virtualScrollX, tableHeaders, virtual_on, areaSelectionConfig);

/** 固定列处理 */
const [fixedCols, fixedColClassMap, updateFixedShadow] = useFixedCol(
    props,
    colKeyGen,
    getFixedColPosition,
    tableHeaders,
    tableHeadersForCalc,
    tableContainerRef,
);

if (props.autoResize) {
    useAutoResize(
        tableContainerRef,
        () => {
            initVirtualScroll();
            // 容器宽度变化后，需重新计算固定列状态
            updateFixedShadow();
            // initVirtualScroll 只是把新的 containerWidth/Height 写回 store，
            // 自定义滚动条 thumb 长度依赖 store 值，须在其后重算，否则 resize 后横向滚动条长度不更新
            updateCustomScrollbar();
        },
        props,
        200,
    );
}

const [colResizeOn, isColResizing, onThResizeMouseDown] = useColResize(
    props,
    emits,
    tableContainerRef,
    tableHeaderLast,
    colResizeIndicatorRef,
    colKeyGen,
    fixedCols,
    clearColWidthCache,
    runFlip,
);

const [toggleExpandRow, setRowExpand] = useRowExpand(emits, dataSourceCopy, rowKeyGen, onDataSourceChange, runFlip);

const [toggleTreeNode, setTreeExpand, flatTreeData, isTreeExpandable, reloadTreeNode] = useTree(
    props,
    dataSourceCopy,
    rowKeyGen,
    emits,
    onDataSourceChange,
    runFlip,
);

/** style cache */
const paddingTopStyle = computed(() => `height:${virtualScroll.value.offsetTop}px`);
const offsetBottomStyle = computed(() => `height:${virtual_offsetBottom.value}px`);
const SRBRBottomStyle = computed(() => `height:${SRBRBottomHeight.value}px`);

/** tbody 渲染项：数据行 | 视口上方合并占位段 | 视口下方合并占位段 */
type BodyRenderItem =
    | { type: 'row'; row: DT; rowIndex: number; key: UniqKey }
    | { type: 'above-ph'; count: number; key: string }
    | { type: 'below-ph'; count: number; key: string };

/**
 * 视口上方区域（startIndex..viewportStartIndex-1）的有序渲染段。
 * 含 must-render 单元格（rowspan 跨入视口）的锚点行保留独立 tr；
 * 连续「无 td」的空行（aboveEmptyBlocks，>= 2 行）合并为单个占位段，
 * 以 height: calc(var(--row-height) * N) 保持总高度。
 *
 * 注意：占位段在 DOM 中只算 1 行，跨越它的 rowspan 属性已在
 * mergeCellsWrapper 中按合并行数修正，保证单元格不会多跨行。
 * 不允许合并时返回空数组。
 */
const aboveRenderParts = computed<BodyRenderItem[]>(() => {
    const aboveCount = aboveViewportRowCount.value;
    if (aboveCount <= 0) return [];
    const part = virtual_dataSourcePart.value;
    const blocks = aboveEmptyBlocks.value;
    const { startIndex } = virtualScroll.value;

    const items: BodyRenderItem[] = [];
    let i = 0;
    let blockIdx = 0;
    while (i < aboveCount) {
        const block = blocks[blockIdx];
        if (block && block.start === startIndex + i) {
            items.push({ type: 'above-ph', count: block.count, key: `vt-above-ph-${i}` });
            i += block.count;
            blockIdx++;
        } else {
            const row = part[i];
            items.push({ type: 'row', row, rowIndex: i, key: rowKeyGen(row) });
            i++;
        }
    }
    return items;
});

/**
 * tbody 渲染列表（异构）：视口上方段 + 视口行 + 视口下方占位段。
 * 不允许合并时退化为全量数据行列表。
 */
const bodyRenderItems = computed<BodyRenderItem[]>(() => {
    const part = virtual_dataSourcePart.value;
    const items = aboveRenderParts.value.slice();
    const rowEnd = part.length - belowViewportRowCount.value;
    for (let i = aboveViewportRowCount.value; i < rowEnd; i++) {
        const row = part[i];
        items.push({ type: 'row', row, rowIndex: i, key: rowKeyGen(row) });
    }
    // 下方占位按跨界 rowspan 结束行分段输出，保证不同结束行的单元格止于不同 tr
    const belowSegs = belowPhSegments.value;
    for (let i = 0; i < belowSegs.length; i++) {
        items.push({ type: 'below-ph', count: belowSegs[i].count, key: `vt-below-ph-${i}` });
    }
    return items;
});

/**
 * tbody 命令式 DOM 渲染开关。
 * 支持纯文本 / 序号 / Vue 3 customCell 列；树形、展开、拖拽行与 scrollRowByRow 等
 * 依赖特殊渲染的场景自动回退模板渲染；Vue 2.7 无 render API，存在 customCell 时回退模板。
 * 性能基准可通过 window.__STK_FORCE_VUE_BODY__ 临时强制走模板路径做 A/B 对比。
 */
const domBodyEnabled = computed(() => {
    if (typeof window !== 'undefined' && (window as any).__STK_FORCE_VUE_BODY__) return false;
    const cols = tableHeaderLast.value;
    for (let i = 0; i < cols.length; i++) {
        const col = cols[i];
        // 自定义单元格通过 Vue render 挂载到 td；Vue 2.7 无 render API，回退模板
        if (col.customCell && !canRenderCustomCell) return false;
        if (col.type && col.type !== 'seq') return false;
    }
    if (isSRBRActive.value) return false;
    // 固定模式 + 无表头时 padding-top 行需要真实 td 撑列宽，交回模板处理
    if (props.fixedMode && props.headless && virtual_on.value && !isExperimentalScrollY.value) return false;
    return true;
});

const domTbodyRef = ref<HTMLTableSectionElement>();

/** 文本显示与 Vue 模板插值 toDisplayString 对齐（字符串/数字/布尔/数组/普通对象） */
function domDisplayText(value: any) {
    if (typeof value === 'string') return value;
    if (value == null) return '';
    if (Array.isArray(value) || (typeof value === 'object' && (typeof value.toString !== 'function' || value.toString === Object.prototype.toString))) {
        try {
            return JSON.stringify(value, null, 2);
        } catch {
            return String(value);
        }
    }
    return String(value);
}

/**
 * 行级渲染缓存（仅无合并列时启用）。
 * 滚动换窗时保留行的 DOM/描述对象直接复用：仍显式读取行属性与单元格值以维持
 * Vue 响应式依赖追踪，但不重新分配描述对象、样式 Map 与文本。
 */
interface DomRowCacheEntry {
    row: any;
    colsRef: any[];
    absIndex: number;
    csm: any;
    fixedCls: any;
    selectedKey: any;
    cellActive: boolean;
    emptyFn: any;
    seqStart: any;
    colKeyFn: any;
    values: any[];
    valueCols: any[];
    cells: DomBodyCellDesc[];
    trAttrs: any;
    trDesc: DomBodyTrDesc;
}
const domRowCache = new Map<string | number, DomRowCacheEntry>();
let domStaticCache = new Map<string | number, DomBodyTrDesc>();

function trAttrsEqual(a: any, b: any) {
    return (
        a.id === b.id &&
        a.class === b.class &&
        a.style === b.style &&
        a['data-row-key'] === b['data-row-key'] &&
        a['data-row-i'] === b['data-row-i']
    );
}

function buildDomCells(row: PrivateRowDT, rowIndex: number, cols: any[], canCacheRows: boolean) {
    const cells: DomBodyCellDesc[] = [];
    const values: any[] = [];
    const valueCols: any[] = [];
    const virtualX = virtualX_on.value;
    const seqStart = props.seqConfig?.startIndex || 0;
    const absIndex = getAbsoluteRowIndex(rowIndex);
    if (virtualX) {
        cells.push({ key: '__dom_vt_x_left__', attrs: { class: 'vt-x-left' } });
    }
    const colKeyFn = colKeyGen.value;
    const emptyFn = getEmptyCellText.value;
    const treeExpandable = isTreeExpandable(row);
    for (let c = 0; c < cols.length; c++) {
        const col = cols[c] as PrivateStkTableColumn<PrivateRowDT>;
        if (col.__VT_C_SP__) {
            cells.push({ key: `spacer-${c}`, attrs: { class: 'vt-x-spacer', colspan: col.__VT_C_SP__ } });
            continue;
        }
        if (col.__VT_PH__) {
            cells.push({ key: `ph-${c}`, attrs: { class: 'vt-above-viewport-ph', colspan: col.__VT_PH__ } });
            continue;
        }
        if (!canCacheRows && shouldHideCell(row, col)) continue;
        const attrs = getTDProps(row, col, rowIndex, col.__LF_S__ ?? 0);
        if (col.customCell) {
            const value = row[col.dataIndex];
            values.push(value);
            valueCols.push(col);
            const colIndex = col.__LF_S__ ?? 0;
            const expanded = row.__EXP__;
            const treeExpanded = Boolean(row.__T_EXP__);
            const component: DomBodyComponentDesc = {
                type: col.customCell,
                props: {
                    class: 'table-cell-wrapper',
                    tabindex: '-1',
                    col,
                    colIndex,
                    row,
                    rowIndex: absIndex,
                    cellValue: value,
                    expanded,
                    'tree-expanded': row.__T_EXP__,
                    level: row.__T_LV__ || 0,
                    expandable: treeExpandable,
                    'tree-loading': Boolean(row.__T_LOADING__),
                    'show-guide': col.type === 'tree-node' ? props.treeConfig?.showGuide : void 0,
                },
                slots: {
                    stkFoldIcon: () =>
                        h(TreeFoldIcon, {
                            expandable: col.type === 'expand' || treeExpandable,
                            loading: col.type === 'tree-node' && Boolean(row.__T_LOADING__),
                            expanded: col.type === 'tree-node' ? treeExpanded : Boolean(expanded),
                        }),
                    stkTreeIndent: () => h(TreeIndent, { level: row.__T_LV__ || 0, showGuide: props.treeConfig?.showGuide }),
                    stkDragIcon: () => h(DragHandle, { onDragstart: (e: any) => onTrDragStart(e, absIndex) }),
                },
            };
            cells.push({ key: colKeyFn(col), attrs, component });
            continue;
        }
        let content: DomBodyCellContent;
        if (!col.type) {
            const value = row[col.dataIndex];
            values.push(value);
            valueCols.push(col);
            content = {
                className: 'table-cell-wrapper',
                tabindex: '-1',
                title: value ? String(value) : '',
                text: value != null ? domDisplayText(value) : domDisplayText(emptyFn(col, row)),
            };
        } else {
            content = {
                className: 'table-cell-wrapper',
                tabindex: '-1',
                text: String(seqStart + absIndex + 1),
            };
        }
        cells.push({ key: colKeyFn(col), attrs, content });
    }
    if (virtualX) {
        cells.push({ key: '__dom_vt_x_right__', attrs: { class: 'vt-x-right' } });
    }
    return { cells, values, valueCols };
}

/** 生成 tbody 的描述模型（响应式依赖在 watchEffect 中自动收集） */
function buildDomBodyModel(): DomBodyTrDesc[] {
    const rows: DomBodyTrDesc[] = [];
    const experimentalY = isExperimentalScrollY.value;
    const virtualX = virtualX_on.value;
    const items = bodyRenderItems.value;

    // 合并列/树形占位场景涉及 hiddenCellMap、aboveViewportColumnMap 等动态结构，走无缓存路径
    let canCacheRows = maxRowSpan.size === 0;
    if (canCacheRows) {
        const lastHeaders = tableHeaderLast.value;
        for (let i = 0; i < lastHeaders.length; i++) {
            if (lastHeaders[i].mergeCells) {
                canCacheRows = false;
                break;
            }
        }
    }
    if (!canCacheRows) {
        domRowCache.clear();
    }

    const nextStaticCache = new Map<string | number, DomBodyTrDesc>();
    const pushStatic = (key: string | number, attrs: Record<string, any>) => {
        let desc = domStaticCache.get(key);
        if (!desc || !trAttrsEqual(desc.attrs, attrs)) {
            desc = { key, attrs, cells: [] };
        }
        nextStaticCache.set(key, desc);
        rows.push(desc);
    };
    if (!experimentalY && virtual_on.value && !isSRBRActive.value) {
        pushStatic('__dom_padding_top__', { class: 'padding-top-tr', style: paddingTopStyle.value });
    }

    // 全局单元格属性依赖快照：任一变化则重建所有行的单元格描述
    const csm = cellStyleMap.value;
    const fixedCls = fixedColClassMap.value;
    const selectedKey = currentSelectedCellKey.value;
    const cellActive = props.cellActive;
    const emptyFn = getEmptyCellText.value;
    const seqStart = props.seqConfig?.startIndex || 0;
    const colKeyFn = colKeyGen.value;
    const seenRowKeys = new Set<string | number>();

    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type === 'row') {
            const row = item.row as PrivateRowDT;
            const rowIndex = item.rowIndex;
            const absIndex = getAbsoluteRowIndex(rowIndex);
            const cols = getBodyColumns(row, rowIndex);
            const trAttrs = getTRProps(row, rowIndex);
            const key = item.key;
            if (canCacheRows) seenRowKeys.add(key);

            if (canCacheRows) {
                let entry = domRowCache.get(key);
                if (entry && entry.row === row) {
                    // 仍读取行/单元格值以维持响应式依赖
                    let cellsDirty =
                        entry.colsRef !== cols ||
                        entry.absIndex !== absIndex ||
                        entry.csm !== csm ||
                        entry.fixedCls !== fixedCls ||
                        entry.selectedKey !== selectedKey ||
                        entry.cellActive !== cellActive ||
                        entry.emptyFn !== emptyFn ||
                        entry.seqStart !== seqStart ||
                        entry.colKeyFn !== colKeyFn ||
                        entry.trAttrs === void 0;
                    if (!cellsDirty && entry.valueCols.length) {
                        const values = entry.values;
                        for (let v = 0; v < entry.valueCols.length; v++) {
                            const nextValue = row[entry.valueCols[v].dataIndex];
                            if (nextValue !== values[v]) {
                                cellsDirty = true;
                                break;
                            }
                        }
                    }
                    if (!cellsDirty) {
                        if (trAttrsEqual(entry.trAttrs, trAttrs)) {
                            rows.push(entry.trDesc);
                        } else {
                            entry.trAttrs = trAttrs;
                            entry.trDesc = { key, kind: 'data', attrs: trAttrs, cells: entry.cells };
                            rows.push(entry.trDesc);
                        }
                        continue;
                    }
                    // 单元格内容/属性变化：重建该行
                    const built = buildDomCells(row, rowIndex, cols, true);
                    entry.colsRef = cols;
                    entry.absIndex = absIndex;
                    entry.csm = csm;
                    entry.fixedCls = fixedCls;
                    entry.selectedKey = selectedKey;
                    entry.cellActive = cellActive;
                    entry.emptyFn = emptyFn;
                    entry.seqStart = seqStart;
                    entry.colKeyFn = colKeyFn;
                    entry.values = built.values;
                    entry.valueCols = built.valueCols;
                    entry.cells = built.cells;
                    entry.trAttrs = trAttrs;
                    entry.trDesc = { key, kind: 'data', attrs: trAttrs, cells: built.cells };
                    rows.push(entry.trDesc);
                } else {
                    const built = buildDomCells(row, rowIndex, cols, true);
                    const desc: DomBodyTrDesc = { key, kind: 'data', attrs: trAttrs, cells: built.cells };
                    entry = {
                        row,
                        colsRef: cols,
                        absIndex,
                        csm,
                        fixedCls,
                        selectedKey,
                        cellActive,
                        emptyFn,
                        seqStart,
                        colKeyFn,
                        values: built.values,
                        valueCols: built.valueCols,
                        cells: built.cells,
                        trAttrs,
                        trDesc: desc,
                    };
                    domRowCache.set(key, entry);
                    rows.push(desc);
                }
            } else {
                const built = buildDomCells(row, rowIndex, cols, false);
                rows.push({ key, kind: 'data', attrs: trAttrs, cells: built.cells });
            }
        } else if (item.type === 'above-ph') {
            pushStatic(item.key, {
                class: 'vt-above-viewport-ph-row',
                'data-above-count': item.count,
                style: `height: calc(var(--row-height) * ${item.count})`,
            });
        } else {
            pushStatic(item.key, {
                class: 'vt-below-viewport-ph',
                'data-below-count': item.count,
                style: `height: calc(var(--row-height) * ${item.count})`,
            });
        }
    }
    if (canCacheRows) {
        // 清理离开窗口的行缓存
        for (const key of domRowCache.keys()) {
            if (!seenRowKeys.has(key)) domRowCache.delete(key);
        }
    }
    if (!experimentalY) {
        if (virtual_on.value && !isSRBRActive.value) {
            pushStatic('__dom_offset_bottom__', { style: offsetBottomStyle.value });
        }
        if (SRBRBottomHeight.value) {
            pushStatic('__dom_srbr_bottom__', { style: SRBRBottomStyle.value });
        }
    }
    domStaticCache = nextStaticCache;
    return rows;
}

useDomBodyRenderer({
    tbodyRef: domTbodyRef,
    getModel: buildDomBodyModel,
    setTrRef: trs => {
        trRef.value = trs;
    },
    renderComponent: (container, desc) => {
        const vnode = h(desc.type, desc.props, desc.slots);
        if (domCellAppContext) vnode.appContext = domCellAppContext as any;
        vueRender(vnode, container);
    },
    unmountComponent: container => {
        vueRender(null, container);
    },
});

/** 行高 CSS 变量：computed 等值短路，避免 virtualScroll triggerRef 在窗口变化时触发整表重渲染 */
const rowHeightCss = computed(() => (props.autoRowHeight ? void 0 : virtualScroll.value.rowHeight + 'px'));

watch(
    () => props.columns,
    () => {
        handleDealColumns();
        updateMaxRowSpan();
        // nextTick: initVirtualScrollX need get container width。
        nextTick(() => {
            initVirtualScrollX();
            updateFixedShadow();
            updateCustomScrollbar();
        });
    },
);
watch(
    () => props.virtual,
    () => {
        nextTick(initVirtualScrollY);
    },
);

/**
 * 行高类配置变化后重算虚拟滚动几何。
 * 合并为一个 watcher：同一 tick 内多项同时变化只重算一次。
 * 必须无参调用 initVirtualScrollY（其首参是虚拟滚动容器高度，不能把行高值传入），
 * 且需 nextTick 等新的 --row-height / 表头行高等样式应用到 DOM 后再测量。
 *
 * 监听值拼接为单个原始值（字符串）而非返回数组：getter 返回数组时每次求值都是新数组，
 * 身份比较必然变化，父组件传入内联对象字面量（如 :expand-config="{ height: 40 }"，官方示例即如此写法）
 * 会让本 watcher 在父组件每次重渲染时误触发；展开行/变高大表下误触发一次会连带行高树 O(n) 重建
 * （实测 50K 行每次父重渲染多付 ~10ms）。拼接为原始值后仅在值真正变化时触发，且兼容 Vue 2.7。
 */
watch(
    () => `${props.rowHeight}|${props.headerRowHeight}|${props.footerRowHeight}|${props.expandConfig?.height}`,
    () => nextTick(initVirtualScrollY),
);

watch(
    () => props.virtualX,
    () => {
        handleDealColumns();
        // initVirtualScrollX 需要获取容器滚动宽度等。必须等渲染完成后再调用。因此使用nextTick。
        nextTick(() => {
            initVirtualScrollX();
            updateFixedShadow();
        });
    },
);

watch(
    () => props.dataSource,
    val => {
        updateDataSource(val);
    },
);

watch(
    () => props.fixedColShadow,
    () => updateFixedShadow(),
);

handleDealColumns();
initDataSource();
updateMaxRowSpan();

onMounted(() => {
    initVirtualScroll();
    updateFixedShadow();
    dealDefaultSorter();
});

async function onDataSourceChange() {
    // 数据顺序/行数变化后重算 rowspan 映射（排序后 mergeCells 的 rowIndex 会变化）
    updateMaxRowSpan();
    await nextTick();
    initVirtualScrollY();
    updateCustomScrollbar();
}

function initDataSource(v = props.dataSource, option?: { forceSort?: boolean }) {
    let dataSourceTemp = v.slice(); // shallow copy

    // 排序（tableSort 内部会根据 sortChildren 自动处理树形递归排序）
    if (!props.sortRemote || option?.forceSort) {
        dataSourceTemp = sortData(dataSourceTemp);
    }

    if (isTreeData.value) {
        dataSourceTemp = flatTreeData(dataSourceTemp);
    }
    dataSourceTemp = filterDataSource(dataSourceTemp);
    dataSourceCopy.value = dataSourceTemp;
}

function setFilter(
    status: Record<UniqKey, FilterStatus> | null,
    option?: {
        remote?: boolean;
        silent?: boolean;
    },
) {
    status = status || {};
    filterStatus.value = status;
    if (!option?.remote) {
        initDataSource();
        // #80：筛选改变 dataSourceCopy 后重算虚拟滚动窗口，
        // 否则残留 startIndex/endIndex/scrollHeight 会导致只渲染 1 行或空白视口
        onDataSourceChange();
    }
    if (!option?.silent) {
        emits('filter-change', status);
    }
}

function filterDataSource(dataSource: DT[]) {
    const filterKeys = Object.keys(filterStatus.value);
    if (!filterKeys?.length) return dataSource;
    let result = dataSource;
    for (const key of filterKeys) {
        const { value, filter } = filterStatus.value[key];
        if (!value?.length) continue;
        result = result.filter(row => {
            const cellValue = row[key];
            if (filter) {
                return filter({ row, cellValue, filterValues: value });
            }
            return value.some(v => filterValueEqual(cellValue, v));
        });
    }
    return result;
}

/**
 * Wrapper for dealColumns to pass props.columns
 */
function handleDealColumns() {
    dealColumns(props.columns);
}

function updateDataSource(val: DT[]) {
    if (!Array.isArray(val)) {
        console.warn('invalid dataSource');
        return;
    }

    let needInitVirtualScrollY = false;
    if (/* slots.customBottom || */ dataSourceCopy.value.length !== val.length) {
        needInitVirtualScrollY = true;
    }
    initDataSource(val);
    updateMaxRowSpan();

    // #47
    if (!val.length) {
        clearSelectedArea();
    }

    // if data length is not change, not init virtual scroll
    if (needInitVirtualScrollY) {
        // wait for table render,initVirtualScrollY has get `dom` operation.
        nextTick(() => initVirtualScrollY());
    }
    nextTick(updateCustomScrollbar);
}

/** tr key */
function rowKeyGen(row: DT | null | undefined) {
    if (!row) return row;

    let key = rowKeyGenCache.get(row);
    if (key !== void 0) return key;

    // Check for cached key in row object
    const cachedRowKey = (row as PrivateRowDT).__R_K__;
    if (cachedRowKey !== void 0) {
        rowKeyGenCache.set(row, cachedRowKey);
        return cachedRowKey;
    }

    key = rowKeyGenComputed.value(row);

    if (key === void 0) {
        // key为undefined时，不应该高亮行。因此重新生成key
        key = Math.random().toString(36).slice(2);
    }
    rowKeyGenCache.set(row, key);
    return key;
}

/** td key */
function cellKeyGen(row: DT | null | undefined, col: StkTableColumn<DT>) {
    return rowKeyGen(row) + CELL_KEY_SEPARATE + colKeyGen.value(col);
}

const cellStyleMap = computed(() => {
    const thMap = new Map();
    const tdMap = new Map<string, string>();
    const tfMap = new Map();
    const { virtualX } = props;
    const headers = tableHeaders.value;
    const colKeyGenValue = colKeyGen.value;

    for (let depth = 0, depthLen = headers.length; depth < depthLen; depth++) {
        const cols = headers[depth];
        for (let i = 0, colsLen = cols.length; i < colsLen; i++) {
            const col = cols[i];
            const width = virtualX ? getCalculatedColWidth(col) + 'px' : transformWidthToStr(col.width);
            const minWidthStr = transformWidthToStr(col.minWidth);
            const maxWidthStr = transformWidthToStr(col.maxWidth);
            // en: Use string instead of object to reduce patchStyle overhead
            let styleStr = '';
            if (width) styleStr += `--cw:${width}`;
            if (minWidthStr) styleStr += `;min-width:${minWidthStr}`;
            if (maxWidthStr) styleStr += `;max-width:${maxWidthStr}`;
            const colKey = colKeyGenValue(col);
            thMap.set(colKey, styleStr + ';' + getFixedStyle(TagType.TH, col, depth));
            tdMap.set(colKey, styleStr + ';' + getFixedStyle(TagType.TD, col, depth));
            tfMap.set(colKey, 'position:sticky;' + styleStr + ';' + getFixedStyle(TagType.TF, col, depth));
        }
    }
    return {
        [TagType.TH]: thMap,
        [TagType.TD]: tdMap,
        [TagType.TF]: tfMap,
    };
});

/** 普通定高虚拟行共用列样式，行组件独立追踪单元格值。 */
const plainBodyCells = computed(() => {
    if (!virtual_on.value || props.virtualX || props.autoRowHeight || props.cellActive) return;
    const columns = tableHeaderLast.value;
    if (columns.some(col => col.type || col.mergeCells || col.customCell)) return;

    const styles = cellStyleMap.value[TagType.TD];
    const fixedClasses = fixedColClassMap.value;
    return columns.map(col => {
        const key = colKeyGen.value(col);
        return { col, key, className: getTDBaseClass(col, fixedClasses.get(key)), style: styles.get(key) };
    });
});

/**
 * fixed 模式下 colgroup 中单个 col 的样式。
 * 仅取叶子列的 width（与 cellStyleMap 中 --cw 保持一致）；未设置 width 的列不声明宽度，
 * 由 table-layout:fixed 将剩余空间平分，符合“一列固定、其余列平分”的预期。
 */
function getColGroupColStyle(col: PrivateStkTableColumn<DT>) {
    const width = transformWidthToStr(col.width);
    return width ? `width:${width}` : null;
}

function getAbsoluteRowIndex(rowIndex: number) {
    return rowIndex + virtualScroll.value.startIndex;
}

function shouldHideCell(row: PrivateRowDT | null | undefined, col: StkTableColumn<PrivateRowDT>): boolean | undefined {
    if (!hiddenCellMap.value || !row) return;
    return hiddenCellMap.value[rowKeyGen(row)]?.has(colKeyGen.value(col));
}

/**
 * Get the column list for a body row.
 * - Above-viewport rows: returns a modified list with placeholder entries (__VT_PH__) to reduce DOM nodes.
 *   Rows without any must-render cell return [] and consecutive such rows are merged into a single
 *   placeholder tr (see aboveRenderParts).
 * - Below-viewport rows: normally merged into placeholder tr segments split at crossing rowspan
 *   ends (see belowPhSegments); when still rendered individually (fallback), returns []
 *   (tr already has height via CSS, no td needed).
 *
 * 仅在 canMergeEmptyRows（定高虚拟列表）时启用上述剔除：空 tr 依赖 CSS `height: var(--row-height)`
 * 保持高度，autoRowHeight 模式行高靠 td 内容撑开（容器也不定义 --row-height），
 * 剔除 td 会让视口上方行（stripe/rowspan 修正保留的行）塌陷为 0 高，且塌陷高度会被
 * DOM 测量写入行高缓存，导致行高无法正常撑开。
 */
function getBodyColumns(row: PrivateRowDT | null | undefined, rowIndex: number): PrivateStkTableColumn<PrivateRowDT>[] {
    if (!row) return virtualX_columnPart.value;
    if (canMergeEmptyRows.value) {
        const { startIndex, viewportStartIndex, viewportEndIndex } = virtualScroll.value;
        const aboveCount = viewportStartIndex - startIndex;
        if (aboveCount > 0 && rowIndex < aboveCount) {
            return (aboveViewportColumnMap.value.get(rowKeyGen(row)) || virtualX_columnPart.value) as PrivateStkTableColumn<PrivateRowDT>[];
        }
        // Below-viewport rows: no td needed
        if (startIndex + rowIndex > viewportEndIndex) {
            return [];
        }
    }
    const segments = virtualX_expandColSegments.value;
    if (!segments) return virtualX_columnPart.value;
    return buildExpandColumns(row, rowIndex, segments) as PrivateStkTableColumn<PrivateRowDT>[];
}

/**
 * 超长 colspan 优化：收缩修正扩展区域（virtualX_expandColSegments）内的行渲染列列表。
 * - 左扩展区：colspan/rowspan 锚点单元格保留真实渲染（否则行列占位断裂）；
 *   被覆盖单元格照旧不渲染（槽位由跨越它的单元格占用）；其余连续普通单元格
 *   合并为单个 colspan 占位 td（fixed 布局下恰好占用相同列槽位，保持对齐）；
 * - 右扩展区：完全不渲染（均在可视视口外，不影响可视单元格对齐）。
 */
function buildExpandColumns(
    row: PrivateRowDT,
    rowIndex: number,
    segments: {
        prefix: PrivateStkTableColumn<PrivateRowDT>[];
        leftExpand: PrivateStkTableColumn<PrivateRowDT>[];
        viewport: PrivateStkTableColumn<PrivateRowDT>[];
        suffix: PrivateStkTableColumn<PrivateRowDT>[];
        leftExpandStart: number;
    },
) {
    const { prefix, leftExpand, viewport, suffix, leftExpandStart } = segments;
    const result: (PrivateStkTableColumn<PrivateRowDT> | { __VT_PH__: number })[] = prefix.slice();

    if (leftExpand.length) {
        const hiddenSet = hiddenCellMap.value ? hiddenCellMap.value[rowKeyGen(row)] : void 0;
        const colKeyGenValue = colKeyGen.value;
        const absRowIndex = (virtual_on.value ? virtualScroll.value.startIndex : 0) + rowIndex;
        let run = 0;
        for (let i = 0; i < leftExpand.length; i++) {
            const col = leftExpand[i];
            // 被覆盖单元格：不渲染 td（槽位由上方/左侧的跨越单元格占用）
            if (hiddenSet && hiddenSet.has(colKeyGenValue(col))) continue;
            // 锚点单元格（colspan/rowspan > 1）必须真实渲染，不能占位替代
            if (col.mergeCells) {
                const { colspan, rowspan } = mergeCellsCache.getMergeCellsResult(row, col, absRowIndex, col.__LF_S__ ?? leftExpandStart + i);
                if (colspan > 1 || rowspan > 1) {
                    if (run > 0) {
                        result.push({ __VT_PH__: run } as PrivateStkTableColumn<PrivateRowDT>);
                        run = 0;
                    }
                    result.push(col);
                    continue;
                }
            }
            run++;
        }
        if (run > 0) result.push({ __VT_PH__: run } as PrivateStkTableColumn<PrivateRowDT>);
    }

    // 右扩展区不渲染，直接拼接可视区与右侧固定列
    result.push(...viewport, ...suffix);
    return result;
}
/** th title */
function getHeaderTitle(col: StkTableColumn<DT>): string {
    const colKey = colKeyGen.value(col);
    // hide title
    if (props.hideHeaderTitle === true || (Array.isArray(props.hideHeaderTitle) && props.hideHeaderTitle.includes(colKey))) {
        return '';
    }
    return col.title || '';
}

function getTRProps(row: PrivateRowDT | null | undefined, index: number) {
    const rowIndex = getAbsoluteRowIndex(index);
    const rowKey = rowKeyGen(row);

    // 直接拼接字符串，避免 classList 临时数组分配与 filter(Boolean).join(' ') 开销
    let cls = props.rowClassName(row, rowIndex) || '';
    if (row?.__EXP__) cls += (cls && ' ') + 'expanded';
    if (row?.__EXP_R__) cls += (cls && ' ') + 'expanded-row';
    // 懒加载：加载中整行追加 is-tree-loading 类名（样式可覆盖）
    if (row?.__T_LOADING__) cls += (cls && ' ') + 'is-tree-loading';
    // area selection row highlight
    // if (areaSelectionConfig.value.enabled) {
    //     cls += (cls && ' ') + getAreaSelectionRowClass(rowIndex).join(' ');
    // }
    if (currentRowKey.value === rowKey || row === currentRow.value) cls += (cls && ' ') + 'active';
    if (props.showTrHoverClass && (rowKey === currentHoverRowKey.value || row === currentHoverRow)) cls += (cls && ' ') + 'hover';

    const result: Record<string, number | string | null> = {
        id: stkTableId + '-' + rowKey,
        'data-row-key': rowKey,
        'data-row-i': rowIndex,
        class: cls,
        style: null,
    };

    const needRowHeight = row?.__EXP_R__ && props.virtual && props.expandConfig?.height;

    if (needRowHeight) {
        result.style = `--row-height: ${props.expandConfig?.height}px`;
    }
    return result;
}

function getTHProps(col: PrivateStkTableColumn<DT>) {
    const colKey = colKeyGen.value(col);
    const sortState = getColumnSortState(colKey);
    const isSorted = !!sortState && sortState.order !== null;

    return {
        'data-col-key': colKey,
        draggable: Boolean(isHeaderDraggable(col)),
        rowspan: col.__R_SP__,
        colspan: col.__C_SP__,
        style: cellStyleMap.value[TagType.TH].get(colKey),
        title: getHeaderTitle(col),
        // 键盘可访问性：可排序列的表头可被 Tab 聚焦，Enter/Space 触发排序（与 .sortable class 同条件）
        tabindex: col.sorter ? 0 : void 0,
        // class 用预拼接字符串（而非数组），降低每格 vnode diff 与 GC 开销
        class: (() => {
            let c = col.sorter ? 'sortable' : '';
            if (isSorted) c += (c && ' ') + ('sorter-' + sortState?.order);
            if (col.headerClassName) c += (c && ' ') + col.headerClassName;
            const fixedCls = fixedColClassMap.value.get(colKey);
            if (fixedCls) c += (c && ' ') + fixedCls;
            if (col.headerAlign === 'left') c += (c && ' ') + 'text-l';
            else if (col.headerAlign === 'right') c += (c && ' ') + 'text-r';
            else if (col.headerAlign === 'center') c += (c && ' ') + 'text-c';
            return c;
        })(),
    };
}

function getTFProps(col: StkTableColumn<DT>) {
    const colKey = colKeyGen.value(col);
    // 直接拼接字符串，避免 classList 临时数组分配与 filter(Boolean).join(' ') 开销
    let cls = col.className || '';
    const fixedCls = fixedColClassMap.value.get(colKey);
    if (fixedCls) cls += (cls && ' ') + fixedCls;
    if (col.type === 'seq') cls += (cls && ' ') + 'seq-column';
    if (col.align === 'center') cls += (cls && ' ') + 'text-c';
    else if (col.align === 'right') cls += (cls && ' ') + 'text-r';
    return {
        'data-col-key': colKey,
        style: cellStyleMap.value[TagType.TF].get(colKey),
        class: cls,
    };
}

function getTDBaseClass(col: StkTableColumn<PrivateRowDT>, fixedCls?: string) {
    let cls = col.className || '';
    if (fixedCls) cls += (cls && ' ') + fixedCls;
    if (col.align === 'center') cls += (cls && ' ') + 'text-c';
    else if (col.align === 'right') cls += (cls && ' ') + 'text-r';
    return cls;
}

function getTDProps(row: PrivateRowDT | null | undefined, col: StkTableColumn<PrivateRowDT>, rowIndex: number, colIndex: number) {
    const colKey = colKeyGen.value(col);
    if (!row) {
        return {
            style: cellStyleMap.value[TagType.TD].get(colKey),
        };
    }

    const style = cellStyleMap.value[TagType.TD].get(colKey);
    const fixedCls = fixedColClassMap.value.get(colKey);

    // 快速路径：无对齐/无合并/无类型/未开启格选中的普通列（大多数列走此路径），
    // 避免 classList 临时数组分配与 filter(Boolean).join(' ') 开销
    if (!col.align && !col.mergeCells && !col.type && !props.cellActive) {
        const cls = col.className && fixedCls ? col.className + ' ' + fixedCls : col.className || fixedCls || '';
        return { 'data-col-key': colKey, style, class: cls };
    }

    // 完整路径：直接拼接字符串
    let cls = getTDBaseClass(col, fixedCls);

    // cellKey 只在合并列或单元格选中路径下使用；普通列快速路径不生成，避免每帧每格字符串拼接
    if (col.mergeCells || props.cellActive) {
        const cellKey = cellKeyGen(row, col);
        if (col.mergeCells) {
            if (hoverMergedCells.value.has(cellKey)) cls += (cls && ' ') + 'cell-hover';
            if (activeMergedCells.value.has(cellKey)) cls += (cls && ' ') + 'cell-active';
        }
        if (props.cellActive && currentSelectedCellKey.value === cellKey) cls += (cls && ' ') + 'active';
    }

    // // area selection style
    // if (areaSelectionConfig.value.enabled) {
    //     const absRowIndex = getAbsoluteRowIndex(rowIndex);
    //     classList.push(...getAreaSelectionClasses(cellKey, absRowIndex, colKey));
    // }

    if (col.type === 'seq') cls += (cls && ' ') + 'seq-column';
    else if (col.type === 'expand' && (row.__EXP__ ? colKeyGen.value(row.__EXP__) === colKey : false)) cls += (cls && ' ') + 'expanded';
    else if (col.type === 'tree-node') {
        if (row.__T_EXP__) cls += (cls && ' ') + 'tree-expanded';
    } else if (col.type === 'dragRow') cls += (cls && ' ') + 'drag-row-cell';

    return {
        'data-col-key': colKey,
        style,
        class: cls,
        ...mergeCellsWrapper(row, col, rowIndex, (col as PrivateStkTableColumn<DT>).__LF_S__ ?? 0),
    };
}

function onRowClick(e: MouseEvent) {
    const rowIndex = getClosestTrIndex(e.target as HTMLElement);
    const row = dataSourceCopy.value[rowIndex];
    if (!row) return;
    emits('row-click', e, row, { rowIndex });
    if (rowActiveProp.value.disabled?.(row)) return;
    const isCurrentRow = props.rowKey ? currentRowKey.value === rowKeyGen(row) : currentRow.value === row;
    if (isCurrentRow) {
        if (!rowActiveProp.value.revokable) {
            return;
        }
        setCurrentRow(void 0, { silent: true });
    } else {
        setCurrentRow(row, { silent: true });
    }
    emits('current-change', e, row, { select: !isCurrentRow });
}

function onRowDblclick(e: MouseEvent) {
    const rowIndex = getClosestTrIndex(e.target as HTMLElement);
    const row = dataSourceCopy.value[rowIndex];
    if (!row) return;
    emits('row-dblclick', e, row, { rowIndex });
}

function onHeaderMenu(e: MouseEvent) {
    emits('header-row-menu', e);
}

function onRowMenu(e: MouseEvent) {
    const rowIndex = getClosestTrIndex(e.target as HTMLElement);
    const row = dataSourceCopy.value[rowIndex];
    if (!row) return;
    emits('row-menu', e, row, { rowIndex });
}

function triangleClick(e: MouseEvent, row: DT, col: StkTableColumn<DT>) {
    if (col.type === 'expand') {
        toggleExpandRow(row, col);
    } else if (col.type === 'tree-node') {
        toggleTreeNode(row, col);
    }
}

function onCellClick(e: MouseEvent) {
    const rowIndex = getClosestTrIndex(e.target as HTMLElement);
    const row = dataSourceCopy.value[rowIndex];
    if (!row) return;
    const colKey = getClosestColKey(e.target as HTMLElement);
    const col = tableHeaderLast.value.find(item => colKeyGen.value(item) === colKey);
    if (!col) return;
    // 委托命中展开控件：`data-stk-fold` 为公开契约，`.stk-fold-icon` 是内置件类名（历史隐性用法，继续匹配但不承诺兼容）
    if ((e.target as HTMLElement)?.closest('[data-stk-fold], .stk-fold-icon')) {
        triangleClick(e, row, col);
        return;
    }
    if (props.cellActive) {
        const cellKey = cellKeyGen(row, col);
        const result = { row, col, select: false, rowIndex };
        if (props.selectedCellRevokable && currentSelectedCellKey.value === cellKey) {
            currentSelectedCellKey.value = void 0;
        } else {
            currentSelectedCellKey.value = cellKey;
            result.select = true;
        }
        emits('cell-selected', e, result);
    }
    emits('cell-click', e, row, col, { rowIndex });
}

function getCellEventData(e: MouseEvent) {
    const rowIndex = getClosestTrIndex(e.target as HTMLElement) || 0;
    const row = dataSourceCopy.value[rowIndex];
    const colKey = getClosestColKey(e.target as HTMLElement);
    const col = tableHeaderLast.value.find(item => colKeyGen.value(item) === colKey) as any;
    return { row, col, rowIndex };
}

/** th click */
function onHeaderCellClick(e: MouseEvent, col: StkTableColumn<DT>) {
    onColumnSort(col);
    emits('header-cell-click', e, col);
}

/**
 * th 键盘触发排序（Enter / Space）。
 * 与点击行为对齐但不发 header-cell-click 事件：该事件语义是鼠标点击，
 * 混入键盘事件会改变已有监听方的接收类型契约。
 */
function onHeaderCellKeydown(e: KeyboardEvent, col: StkTableColumn<DT>) {
    if (!col.sorter) return;
    onColumnSort(col);
}

/**
 * Delegated mouseover on tbody: emits cell-mouseover, and simulates cell-mouseenter
 * by checking if relatedTarget is outside the current td.
 */
function onCellMouseOver(e: MouseEvent) {
    const td = getClosestTd(e.target as HTMLElement);
    if (!td) return;
    const { row, col } = getCellEventData(e);
    emits('cell-mouseover', e, row, col);
    // Simulate cell-mouseenter: relatedTarget is outside this td
    const related = e.relatedTarget as Node | null;
    if (!related || !td.contains(related)) {
        emits('cell-mouseenter', e, row, col);
    }
}

/**
 * Delegated mouseout on tbody: handles both cell-mouseleave and tr-mouseleave.
 * - cell-mouseleave: relatedTarget is outside the current td.
 * - tr-mouseleave: relatedTarget is outside the current tr (simulates the old onTrMouseLeave).
 */
function onTbodyMouseOut(e: MouseEvent) {
    const target = e.target as HTMLElement;
    const related = e.relatedTarget as Node | null;

    // Cell mouseleave
    const td = getClosestTd(target);
    if (td && (!related || !td.contains(related))) {
        const { row, col } = getCellEventData(e);
        emits('cell-mouseleave', e, row, col);
    }

    // Tr mouseleave
    const tr = getClosestTr(target);
    if (tr && (!related || !tr.contains(related))) {
        currentHoverRow = null;
        currentHoverRowKey.value = null;
    }
}

/** data-row-i 已经是绝对索引，放手时直接使用。 */
function onBodyDrop(e: DragEvent) {
    const trIndex = getClosestTrIndex(e.target as HTMLElement);
    onTrDrop(e, trIndex);
}

/** 行拖拽落到表头：视为插入到首行之前。 */
function onHeadDrop(e: DragEvent) {
    onTrDrop(e, 0);
}

function onCellMouseDown(e: MouseEvent) {
    const { row, col, rowIndex } = getCellEventData(e);
    emits('cell-mousedown', e, row, col, { rowIndex });

    if (areaSelectionConfig.value.enabled) {
        onSelectionMouseDown(e);
    }
}

// isWheeling: true when wheel event is triggered, auto reset to false after delay
const [isWheeling, setIsWheeling] = useWheeling();

/**
 * proxy scroll, prevent white screen
 * @param e
 */
function onTableWheel(e: WheelEvent) {
    if (props.smoothScroll) return;
    // if is resizing, not allow scroll
    if (isColResizing.value) {
        e.stopPropagation();
        return;
    }
    const dom = tableContainerRef.value as HTMLElement;

    const { deltaY, deltaX, shiftKey } = e;

    if (virtual_on.value && deltaY && !shiftKey) {
        const { containerHeight, scrollTop, scrollHeight } = virtualScroll.value;
        // overflow: hidden mode: manually control scroll, preventDefault to block parent scroll
        const canScrollDown = scrollTop < scrollHeight - containerHeight - 1;
        const canScrollUp = scrollTop > 1;

        if ((deltaY > 0 && canScrollDown) || (deltaY < 0 && canScrollUp)) {
            // Table can still scroll → mark wheeling & prevent parent
            setIsWheeling(true);
            e.preventDefault();
        } else if (isWheeling()) {
            // At boundary but user is still actively wheeling → briefly prevent parent for smooth transition
            e.preventDefault();
        }
        // At boundary + isWheeling expired → no preventDefault → browser scrolls parent naturally

        if (isExperimentalScrollY.value) {
            rafUpdateVirtualScrollYForWheel(scrollTop + deltaY);
            updateCustomScrollbar();
        } else {
            dom.scrollTop += deltaY;
        }
    }
    if (virtualX_on.value) {
        const { containerWidth, scrollLeft, scrollWidth } = virtualScrollX.value;
        let distance = deltaX;
        if (shiftKey && deltaY) {
            distance = deltaY;
        }
        const canScrollRight = scrollLeft < scrollWidth - containerWidth - 1;
        const canScrollLeft = scrollLeft > 1;

        if ((distance > 0 && canScrollRight) || (distance < 0 && canScrollLeft)) {
            setIsWheeling(true);
            e.preventDefault();
        } else if (isWheeling()) {
            e.preventDefault();
        }
        dom.scrollLeft += distance;
    }
}

/** Prevent re-entrant requestAnimationFrame in onTableScroll */
let scrollRAFScheduled = false;
/** 上一次处理过的 DOM 滚动位置。native-proxy 会先同步虚拟窗口再写入 DOM 位置，不能再用虚拟滚动 store 判断是否有新滚动 */
let lastScrollTop = 0;
let lastScrollLeft = 0;

/**
 * @param e scrollEvent
 */
function onTableScroll(e: Event) {
    if (!e?.target || scrollRAFScheduled) return;
    scrollRAFScheduled = true;
    requestAnimationFrame(() => {
        scrollRAFScheduled = false;
        const container = e.target as HTMLElement;
        const { scrollTop, scrollLeft } = container;
        // 在 experimental.scrollY 模式下，纵向滚动通过 transform 模拟，DOM scrollTop 始终为 0，
        // 不能用来判断纵向滚动，否则横向滚动时会误触发纵向滚动重置
        const isYScroll = isExperimentalScrollY.value ? false : scrollTop !== lastScrollTop;
        const isXScroll = scrollLeft !== lastScrollLeft;

        if (isYScroll) {
            if (isNativeRowDrag.value) {
                updateNativeRowDrag(container, scrollTop);
            } else {
                updateVirtualScrollY(scrollTop);
            }
        }

        if (isXScroll) {
            if (virtualX_on.value) {
                updateVirtualScrollX(scrollLeft);
            } else {
                // en: Record the scroll position. Used to determine isXScroll
                virtualScrollX.value.scrollLeft = scrollLeft;
            }
            updateFixedShadow(virtualScrollX);
        }

        if (isYScroll) {
            const { startIndex, endIndex } = virtualScroll.value;
            emits('scroll', e, { startIndex, endIndex });
        }
        if (isXScroll) {
            emits('scroll-x', e);
        }
        if (isYScroll) lastScrollTop = scrollTop;
        if (isXScroll) lastScrollLeft = scrollLeft;

        updateCustomScrollbar();
    });
}

/** tr hover */
function onTrMouseOver(e: MouseEvent) {
    const tr = getClosestTr(e.target as HTMLElement);
    if (!tr) return;
    const rowIndex = Number(tr.dataset.rowI);
    const row = dataSourceCopy.value[rowIndex];
    if (currentHoverRow === row) return;
    currentHoverRow = row;
    currentHoverRowKey.value = tr.dataset.rowKey ?? null;
}

/**
 * 选中一行
 *
 * en: Select a row
 * @param {string} rowKeyOrRow selected rowKey, undefined to unselect
 * @param {boolean} option.silent if set true not emit `current-change`. default:false
 * @param {boolean} option.deep if set true, deep search in children. default:false
 */
function setCurrentRow(rowKeyOrRow: string | undefined | DT, option: { silent?: boolean; deep?: boolean } = { silent: false, deep: false }) {
    const select = rowKeyOrRow !== void 0;
    const currentRowTemp = currentRow.value;
    if (!select) {
        currentRow.value = void 0;
        currentRowKey.value = void 0;
    } else if (typeof rowKeyOrRow === 'string') {
        const findRowByKey = (data: DT[], key: string): DT | null => {
            for (let i = 0; i < data.length; i++) {
                const item = data[i];
                if (rowKeyGen(item) === key) {
                    return item;
                }
                if (option.deep && item.children?.length) {
                    const found = findRowByKey(item.children, key);
                    if (found) {
                        return found;
                    }
                }
            }
            return null;
        };

        currentRowKey.value = rowKeyOrRow;
        const row = findRowByKey(dataSourceCopy.value || [], rowKeyOrRow);
        if (!row) {
            console.warn('setCurrentRow failed.rowKey:', rowKeyOrRow);
            return;
        }
        currentRow.value = row;
    } else {
        currentRow.value = rowKeyOrRow;
        currentRowKey.value = rowKeyGen(rowKeyOrRow);
    }
    if (!option.silent) {
        emits('current-change', /** no Event */ null, select ? currentRow.value : currentRowTemp, { select });
    }
}

/**
 * set highlight active cell (props.cellActive=true)
 * @param row row if undefined, clear highlight
 * @param col column
 * @param option.silent if emit current-change. default:false(not emit `current-change`)
 */
function setSelectedCell(row?: DT, col?: StkTableColumn<DT>, option = { silent: false }) {
    if (!dataSourceCopy.value.length) return;
    const select = row !== void 0 && col !== void 0;
    currentSelectedCellKey.value = select ? cellKeyGen(row, col) : void 0;
    if (!option.silent) {
        emits('cell-selected', /** no Event */ null, { row, col, select });
    }
}

/** smooth 滚动动画时长（ms） */
const SMOOTH_SCROLL_DURATION = 300;
let smoothScrollRafId = 0;
/** 动画代际序号，取消后旧动画的 rAF 回调不再生效 */
let smoothScrollSeq = 0;
/** 当前动画的手势监听清理函数（监听直接挂 cancelSmoothScroll，无额外包装） */
let removeGestureListeners: (() => void) | null = null;

/** 取消进行中的平滑滚动动画 */
function cancelSmoothScroll() {
    smoothScrollSeq++;
    if (smoothScrollRafId) {
        cancelAnimationFrame(smoothScrollRafId);
        smoothScrollRafId = 0;
    }
    if (removeGestureListeners) {
        removeGestureListeners();
        removeGestureListeners = null;
    }
}

/**
 * 解析滚动轴目标为绝对像素坐标
 * @param target 数字坐标或 { index, key, px } 目标，undefined 表示不改变该轴
 * @param resolveByIndex 按 index 解析基准偏移，失败返回 null
 * @param resolveByKey 按 key 解析基准偏移，失败返回 null
 * @returns null 表示该轴不滚动
 */
function resolveScrollAxis(
    target: number | ScrollAxisTarget | undefined,
    resolveByIndex: (index: number) => number | null,
    resolveByKey: (key: string | number) => number | null,
): number | null {
    if (target === void 0) return null;
    if (typeof target === 'number') return target;
    let base: number | null;
    if (target.index !== void 0) {
        // index 优先于 key，非法索引与越界索引一样跳过该轴
        if (!Number.isInteger(target.index)) return null;
        base = resolveByIndex(target.index);
    } else if (target.key !== void 0) {
        base = resolveByKey(target.key);
    } else {
        // 仅传 px：基准为 0
        base = 0;
    }
    if (base === null) return null;
    return base + (target.px ?? 0);
}

/** top 轴基准偏移：目标行之前所有行的累计高度 */
function resolveTopByIndex(index: number): number | null {
    if (index < 0 || index >= dataSourceCopy.value.length) return null;
    return getRowsHeight(index);
}
function resolveTopByKey(key: string | number): number | null {
    const index = dataSourceCopy.value.findIndex(row => rowKeyGen(row) === key);
    return index === -1 ? null : getRowsHeight(index);
}

/** left 轴基准偏移：目标列之前所有列的宽度之和（与区域选择内部 getColPosition 同算法） */
function getColLeft(colIndex: number): number {
    const cols = tableHeaderLast.value;
    let left = 0;
    for (let i = 0; i < colIndex; i++) {
        left += getCalculatedColWidth(cols[i]);
    }
    return left;
}

/** top 轴最大可滚动距离：基于理论内容高度（所有行高之和），不依赖 DOM 测量 */
function getMaxScrollTop(): number {
    return Math.max(0, getRowsHeight(dataSourceCopy.value.length) - virtualScroll.value.containerHeight);
}

function resolveLeftByIndex(index: number): number | null {
    if (index < 0 || index >= tableHeaderLast.value.length) return null;
    return getColLeft(index);
}
function resolveLeftByKey(key: string | number): number | null {
    const index = tableHeaderLast.value.findIndex(col => col.dataIndex === key);
    return index === -1 ? null : getColLeft(index);
}

/** 执行滚动（数字重载与 options 重载共用） */
function applyScrollPosition(top: number | null, left: number | null) {
    if (top !== null) {
        if (isExperimentalScrollY.value) {
            updateVirtualScrollY(top);
            updateCustomScrollbar();
        } else {
            tableContainerRef.value!.scrollTop = top;
        }
    }
    if (left !== null) tableContainerRef.value!.scrollLeft = left;
}

/** 平滑滚动到目标位置（rAF 动画，ease-out）；每帧走与用户滚动相同的路径 */
function smoothScrollTo(top: number | null, left: number | null) {
    const container = tableContainerRef.value;
    if (!container || (top === null && left === null)) return;
    const startTop = isExperimentalScrollY.value ? virtualScroll.value.scrollTop : container.scrollTop;
    const startLeft = container.scrollLeft;
    const deltaTop = top === null ? 0 : top - startTop;
    const deltaLeft = left === null ? 0 : left - startLeft;
    if (!deltaTop && !deltaLeft) return;

    const startTime = Date.now();
    const ease = (t: number) => 1 - Math.pow(1 - t, 3);
    // 用户手势介入时取消动画
    container.addEventListener('wheel', cancelSmoothScroll, { passive: true });
    container.addEventListener('touchstart', cancelSmoothScroll, { passive: true });
    removeGestureListeners = () => {
        container.removeEventListener('wheel', cancelSmoothScroll);
        container.removeEventListener('touchstart', cancelSmoothScroll);
    };

    const seq = smoothScrollSeq;
    const step = () => {
        // 动画已被取消（新调用或用户手势），旧回调直接退出
        if (seq !== smoothScrollSeq) return;
        const t = Math.min(1, (Date.now() - startTime) / SMOOTH_SCROLL_DURATION);
        const eased = ease(t);
        applyScrollPosition(top === null ? null : startTop + deltaTop * eased, left === null ? null : startLeft + deltaLeft * eased);
        if (t < 1) {
            smoothScrollRafId = requestAnimationFrame(step);
        } else {
            smoothScrollRafId = 0;
            removeGestureListeners!();
            removeGestureListeners = null;
        }
    };
    smoothScrollRafId = requestAnimationFrame(step);
}

/**
 * set scroll bar position
 * - 数字重载（向后兼容）：`scrollTo(top, left)`，null 表示不改变该轴，省略默认 0
 * - options 重载：`scrollTo({ top, left, behavior })`，每轴可传像素数字或 `{ index, key, px }` 目标，
 *   省略的轴不改变位置；目标无法解析（index 越界 / key 不存在）时该轴静默跳过
 * @param options null to not change
 * @param leftArg null to not change
 */
function scrollTo(top?: number | null, left?: number | null): void;
function scrollTo(options: ScrollToOptions): void;
function scrollTo(options?: ScrollToOptions | number | null, leftArg?: number | null): void {
    if (!tableContainerRef.value) return;
    cancelSmoothScroll();
    if (options === void 0 || options === null || typeof options === 'number') {
        // 数字重载：保持既有行为
        applyScrollPosition(options === void 0 ? 0 : options, leftArg === void 0 ? 0 : leftArg);
        return;
    }
    // 行定位和滚动上界共用同一份最新预估，避免两次执行用户回调。
    if (options.top !== void 0) refreshRowHeightEstimates();
    let top: number | null = resolveScrollAxis(options.top, resolveTopByIndex, resolveTopByKey);
    let left: number | null = resolveScrollAxis(options.left, resolveLeftByIndex, resolveLeftByKey);
    if (top === null && left === null) return;
    // 钳制到合法滚动范围（基于理论内容尺寸，与滚动条语义一致）
    if (top !== null) top = Math.min(Math.max(top, 0), getMaxScrollTop());
    if (left !== null)
        left = Math.min(Math.max(left, 0), Math.max(0, getColLeft(tableHeaderLast.value.length) - virtualScrollX.value.containerWidth));
    if (options.behavior === 'smooth') {
        smoothScrollTo(top, left);
    } else {
        applyScrollPosition(top, left);
    }
}
// 编译期断言：实现签名与公共类型 ScrollToFn 保持一致（type-tests 依赖此类型）
void (scrollTo satisfies ScrollToFn);

/** get current table data */
function getTableData() {
    return toRaw(dataSourceCopy.value);
}

/**
 * 清空 mergeCells 结果缓存并强制重算合并结果。
 *
 * 缓存以「绝对行索引 + 叶子列索引」为键、行引用同一性校验命中，
 * 仅在 dataSource/列配置变化时自动清空。业务代码原地修改行字段
 * （行对象引用不变，常见于响应式行对象）且 mergeCells 结果依赖这些字段时，
 * 缓存会命中旧结果，需调用本方法显式失效。
 */
function clearMergeCellsCache() {
    // 先显式 clear：即使 initDataSource 因用户回调抛错未能重建 dataSourceCopy，
    // 也能保证公开 API「清空缓存并强制重算」的语义
    mergeCellsCache.clear();
    // 重建 dataSourceCopy（新数组引用）：触发缓存清空 watch 与渲染更新，
    // 使 hiddenCellMap/hoverRowMap 及渲染出的 rowspan/colspan 全部重算
    initDataSource();
    updateMaxRowSpan();
}

defineExpose({
    /**
     * 重新计算虚拟列表宽高
     *
     * en: calc virtual scroll x & y info
     * @see {@link initVirtualScroll}
     */
    initVirtualScroll,
    /**
     * 重新计算虚拟列表宽度
     *
     * en: calc virtual scroll x
     * @see {@link initVirtualScrollX}
     */
    initVirtualScrollX,
    /**
     * 重新计算虚拟列表高度
     *
     * en: calc virtual scroll y
     * @see {@link initVirtualScrollY}
     */
    initVirtualScrollY,
    /**
     * 清空 mergeCells 结果缓存并强制重算合并结果
     *
     * en: Clear mergeCells result cache and force recomputation
     * @see {@link clearMergeCellsCache}
     */
    clearMergeCellsCache,
    /**
     * 选中一行
     *
     * en：select a row
     * @see {@link setCurrentRow}
     */
    setCurrentRow,
    /**
     * 取消选中单元格
     *
     * en: set highlight active cell (props.cellActive=true)
     * @see {@link setSelectedCell}
     */
    setSelectedCell,
    /**
     * 设置高亮单元格
     *
     * en: Set highlight cell
     * @see {@link setHighlightDimCell}
     */
    setHighlightDimCell,
    /**
     * 设置高亮行
     *
     * en: Set highlight row
     * @see {@link setHighlightDimRow}
     */
    setHighlightDimRow,
    /**
     * 表格排序列colKey
     *
     * en: Table sort column colKey
     */
    sortCol,
    /**
     * 排序状态数组
     *
     * en: Multi-column sort states array
     */
    sortStates,
    /**
     * 表格排序列顺序
     *
     * en: get current sort info
     * @see {@link getSortColumns}
     */
    getSortColumns,
    /**
     * 设置表头排序状态
     *
     * en: Set the sort status of the table header
     * @see {@link setSorter}
     */
    setSorter,
    /**
     * 重置sorter状态
     *
     * en: Reset the sorter status
     * @see {@link resetSorter}
     */
    resetSorter,
    /**
     * 滚动至
     * - 数字参数：scrollTo(top, left)，null 表示不改变该轴
     * - 对象参数：scrollTo({ top, left, behavior })，top/left 可传像素数字或 { index, key, px } 目标
     *
     * en: Scroll to position or target row/column
     * @see {@link scrollTo}
     */
    scrollTo,
    /**
     * 获取表格数据
     *
     * en: Get table data
     * @see {@link getTableData}
     */
    getTableData,
    getRowIndex,
    getColumnIndex,
    /**
     * 设置展开的行
     *
     * en: Set expanded rows
     * @see {@link setRowExpand}
     */
    setRowExpand,
    /**
     * 不定行高时，如果行高有变化，则调用此方法更新行高。
     *
     * en: When the row height is not fixed, call this method to update the row height if the row height changes.
     * @see {@link setAutoHeight}
     */
    setAutoHeight,
    /**
     * 清除所有行高
     *
     * en: Clear all row heights
     * @see {@link clearAllAutoHeight}
     */
    clearAllAutoHeight,
    /**
     * 设置树节点展开状态
     *
     * en: Set tree node expand state
     * @see {@link setTreeExpand}
     */
    setTreeExpand,
    /**
     * 重新加载树节点子节点（treeConfig.lazy 懒加载）
     *
     * en: Force reload children of a tree node (treeConfig.lazy)
     * @see {@link reloadTreeNode}
     */
    reloadTreeNode,
    /**
     * 获取拖选选中的单元格信息
     *
     * en: Get selected cells info (areaSelection=true)
     * @see {@link getSelectedArea}
     */
    getSelectedArea,
    /**
     * 设置拖选选区
     *
     * en: Set cell selection range (areaSelection=true)
     * @see {@link setAreaSelection}
     */
    setAreaSelection,
    /**
     * 清空拖选选区
     *
     * en: Clear cell selection range (areaSelection=true)
     * @see {@link clearSelectedArea}
     */
    clearSelectedArea,
    /**
     * 复制选区内容到剪贴板
     *
     * en: Copy selected area to clipboard (areaSelection=true)
     * @see {@link copySelectedArea}
     */
    copySelectedArea,
    /**
     * 设置筛选状态(Beta)
     *
     * en: Set filter status(Beta)
     * @see {@link setFilter}
     */
    setFilter,
});
</script>
