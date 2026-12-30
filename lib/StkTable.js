/**
 * name: stk-table-vue
 * version: v1.4.0-beta.3
 * description: High performance realtime virtual table for vue3 and vue2.7
 * author: japlus
 * homepage: https://ja-plus.github.io/stk-table-vue/
 * license: MIT
 */
import * as VueRuntime from "vue";
import { Fragment, computed, createBlock, createCommentVNode, createElementBlock, createElementVNode, createTextVNode, createVNode, defineComponent, getCurrentInstance, h, isReactive, markRaw, mergeProps, nextTick, normalizeClass, normalizeStyle, onBeforeUnmount, onMounted, onUnmounted, openBlock, provide, ref, renderList, renderSlot, resolveDynamicComponent, shallowRef, toDisplayString, toRaw, triggerRef, unref, watch, watchEffect, withCtx, withDirectives, withKeys, withModifiers } from "vue";
//#region src/StkTable/const.ts
/** highlight background */
var HIGHLIGHT_COLOR = {
	light: {
		from: "#71a2fd",
		to: "#fff"
	},
	dark: {
		from: "#1e4c99",
		to: "#181c21"
	}
};
var HIGHLIGHT_DURATION = 2e3;
/** highlight change frequency 1000/30 -> 30FPS */
var HIGHLIGHT_ROW_CLASS = "highlight-row";
var HIGHLIGHT_CELL_CLASS = "highlight-cell";
var _chromeVersion = getBrowsersVersion("chrome");
var _firefoxVersion = getBrowsersVersion("firefox");
/** legacy sticky compatible mode  */
var IS_LEGACY_MODE = _chromeVersion < 56 || _firefoxVersion < 59;
/** default props.smoothDefault */
var DEFAULT_SMOOTH_SCROLL = _chromeVersion < 85;
/** expanded row key prefix */
var EXPANDED_ROW_KEY_PREFIX = "expanded-";
var DEFAULT_SORT_CONFIG = {
	emptyToBottom: false,
	stringLocaleCompare: false,
	sortChildren: false
};
var DEFAULT_ROW_ACTIVE_CONFIG = {
	enabled: true,
	disabled: () => false,
	revokable: true
};
//#endregion
//#region src/StkTable/utils/index.ts
/** 是否空值 */
function isEmptyValue(val, isNumber) {
	let isEmpty = val === null || val === void 0;
	if (isNumber) isEmpty = isEmpty || typeof val === "boolean" || Number.isNaN(+val);
	return isEmpty;
}
/**
* 筛选时比较单元格值与选中值。
* - 优先严格相等：空字符串、纯空白字符串、布尔值、数组、对象不参与隐式类型转换
* - 仅保留 number 与数字字符串之间的宽松兼容（如 1 匹配 '1'、'01'），纯空白字符串不视为数字字符串
*/
function filterValueEqual(cellValue, filterValue) {
	if (cellValue === filterValue) return true;
	if (typeof cellValue === "number" && typeof filterValue === "string") return filterValue.trim() !== "" && Number(filterValue) === cellValue;
	if (typeof filterValue === "number" && typeof cellValue === "string") return cellValue.trim() !== "" && Number(cellValue) === filterValue;
	return false;
}
/**
* 对有序数组插入新数据
*
* 注意：不会改变原数组，返回新数组
* @param sortState
* @param sortState.dataIndex 排序的字段
* @param sortState.order 排序顺序
* @param sortState.sortType 排序方式
* @param newItem 要插入的数据
* @param targetArray 表格数据
* @return targetArray 的浅拷贝
*/
function insertToOrderedArray(sortState, newItem, targetArray, sortConfig = {}) {
	const { dataIndex, sortField, order } = sortState;
	let { sortType } = sortState;
	const field = sortField || dataIndex;
	if (!sortType) sortType = typeof newItem[field];
	const isNumber = sortType === "number";
	const data = targetArray.slice();
	if (!order || !data.length) {
		data.unshift(newItem);
		return data;
	}
	const { emptyToBottom, customCompare, stringLocaleCompare } = {
		emptyToBottom: false,
		...sortConfig
	};
	const targetVal = newItem[field];
	if (emptyToBottom && isEmptyValue(targetVal, isNumber)) data.push(newItem);
	else {
		const isAsc = order === "asc";
		const customCompareFn = customCompare || ((a, b) => {
			const midVal = a[field];
			const compareRes = strCompare(midVal, targetVal, isNumber, stringLocaleCompare);
			return isAsc ? compareRes : -compareRes;
		});
		const sIndex = binarySearch(data, (midIndex) => customCompareFn(data[midIndex], newItem));
		data.splice(sIndex, 0, newItem);
	}
	return data;
}
/**
* 二分查找
*  @param searchArray 查找数组
*  @param compareCallback 比较函数，返回 -1|0|1
*/
function binarySearch(searchArray, compareCallback) {
	let sIndex = 0;
	let eIndex = searchArray.length - 1;
	while (sIndex <= eIndex) {
		const midIndex = Math.floor((sIndex + eIndex) / 2);
		const compareRes = compareCallback(midIndex);
		if (compareRes === 0) {
			sIndex = midIndex;
			break;
		} else if (compareRes < 0) sIndex = midIndex + 1;
		else eIndex = midIndex - 1;
	}
	return sIndex;
}
/**
* 字符串比较
* @param a
* @param b
* @param type 类型
* @param isNumber 是否是数字类型
* @param localeCompare 是否 使用Array.prototyshpe.localeCompare
* @return {number} <0: a < b, 0: a = b, >0: a > b
*/
function strCompare(a, b, isNumber, localeCompare = false) {
	let _a = a;
	let _b = b;
	if (isNumber) {
		_a = +a;
		_b = +b;
	} else if (localeCompare) return String(a).localeCompare(b);
	if (_a > _b) return 1;
	else if (_a === _b) return 0;
	else return -1;
}
/**
* 分离出空数据和非空数据成两个数组。NaN视为空数据。
* @param sortOption
* @param targetDataSource
* @param isNumber 是否数字
* @return [值数组,空数组]
*/
function separatedData(sortOption, targetDataSource, isNumber) {
	const emptyArr = [];
	const valueArr = [];
	const sortField = sortOption.sortField || sortOption.dataIndex;
	for (let i = 0, len = targetDataSource.length; i < len; i++) {
		const row = targetDataSource[i];
		if (isEmptyValue(row === null || row === void 0 ? void 0 : row[sortField], isNumber)) emptyArr.push(row);
		else valueArr.push(row);
	}
	return [valueArr, emptyArr];
}
/**
* 表格排序抽离
* 可以在组件外部自己实现表格排序，组件配置remote，使表格不排序。
* 使用者在@sort-change事件中自行更改table props 'dataSource'完成排序。
* TODO: key 唯一值，排序字段相同时，根据唯一值排序。
*
* sortConfig.defaultSort 会在order为null时生效
* @param sortOption 列配置
* @param order 排序方式
* @param dataSource 排序的数组
*/
function tableSort(sortOption, order, dataSource, sortConfig = {}) {
	if (!(dataSource === null || dataSource === void 0 ? void 0 : dataSource.length) || !sortOption) return dataSource || [];
	sortConfig = {
		...DEFAULT_SORT_CONFIG,
		...sortConfig
	};
	let targetDataSource = dataSource.slice();
	let sortField = sortOption.sortField || sortOption.dataIndex;
	const { defaultSort, stringLocaleCompare, emptyToBottom, sortChildren } = sortConfig;
	if (!order && defaultSort) {
		order = defaultSort.order;
		sortField = defaultSort.dataIndex;
	}
	if (typeof sortOption.sorter === "function") {
		const customSorterData = sortOption.sorter(targetDataSource, {
			order,
			column: sortOption
		});
		if (customSorterData) targetDataSource = customSorterData;
		if (sortChildren) targetDataSource.forEach((item) => {
			var _item$children;
			if (!((_item$children = item.children) === null || _item$children === void 0 ? void 0 : _item$children.length)) return;
			item.children = tableSort(sortOption, order, item.children, sortConfig);
		});
	} else if (order) {
		let { sortType } = sortOption;
		if (!sortType) sortType = typeof dataSource[0][sortField];
		const isNumber = sortType === "number";
		const [valueArr, emptyArr] = separatedData(sortOption, targetDataSource, isNumber);
		if (order === "asc") valueArr.sort((a, b) => strCompare(a[sortField], b[sortField], isNumber, stringLocaleCompare));
		else valueArr.sort((a, b) => strCompare(b[sortField], a[sortField], isNumber, stringLocaleCompare));
		targetDataSource = order === "desc" || emptyToBottom ? valueArr.concat(emptyArr) : emptyArr.concat(valueArr);
		if (sortChildren) targetDataSource.forEach((item) => {
			var _item$children2;
			if (!((_item$children2 = item.children) === null || _item$children2 === void 0 ? void 0 : _item$children2.length)) return;
			item.children = tableSort(sortOption, order, item.children, sortConfig);
		});
	}
	return targetDataSource;
}
/** 多级表头深度 从0开始为一级*/
function howDeepTheHeader(arr, level = 0) {
	const levels = [level];
	arr.forEach((item) => {
		var _item$children3;
		if ((_item$children3 = item.children) === null || _item$children3 === void 0 ? void 0 : _item$children3.length) levels.push(howDeepTheHeader(item.children, level + 1));
	});
	return Math.max(...levels);
}
/** number width +px */
function transformWidthToStr(width) {
	if (width === void 0) return;
	const numberWidth = Number(width);
	return width + (!Number.isNaN(numberWidth) ? "px" : "");
}
function getBrowsersVersion(browserName) {
	try {
		const reg = new RegExp(`${browserName}/\\d+`, "i");
		const userAgent = navigator.userAgent.match(reg);
		if (userAgent) return +userAgent[0].split("/")[1];
	} catch (e) {
		console.error("Cannot get version", e);
	}
	return 100;
}
function pureCellKeyGen(rowKey, colKey) {
	return rowKey + "--" + colKey;
}
function getClosestTr(target) {
	return target === null || target === void 0 ? void 0 : target.closest("tr");
}
function getClosestTh(target) {
	return target === null || target === void 0 ? void 0 : target.closest("th");
}
function getClosestTd(target) {
	return target === null || target === void 0 ? void 0 : target.closest("td");
}
function getClosestTrIndex(target) {
	const tr = getClosestTr(target);
	if (!tr) return -1;
	return Number(tr.dataset.rowI);
}
function getClosestColKey(target) {
	var _getClosestTd;
	return (_getClosestTd = getClosestTd(target)) === null || _getClosestTd === void 0 ? void 0 : _getClosestTd.dataset.colKey;
}
/**
* 改进的节流函数，确保最后一个调用不会被丢弃
* @param fn 要执行的函数
* @param delay 延迟时间（毫秒）
* @returns 节流处理后的函数
*/
function throttle(fn, delay) {
	let timer;
	let lastArgs = null;
	const callFn = () => {
		if (lastArgs) {
			fn(...lastArgs);
			lastArgs = null;
		}
	};
	return function(...args) {
		lastArgs = args;
		if (!timer) {
			callFn();
			timer = self.setTimeout(() => {
				callFn();
				timer = 0;
			}, delay);
		}
	};
}
/**
* Creates a requestAnimationFrame-based throttled function for smooth scrolling performance.
* Multiple calls within a single frame are coalesced - only the last call is executed.
* @param fn The function to throttle
* @returns A throttled function that executes on the next animation frame
*/
function rafThrottle(fn) {
	let rafId = null;
	let lastArgs = null;
	const callFn = () => {
		if (lastArgs) {
			fn(...lastArgs);
			lastArgs = null;
		}
	};
	return function(...args) {
		lastArgs = args;
		if (rafId === null) rafId = requestAnimationFrame(() => {
			callFn();
			rafId = null;
		});
	};
}
//#endregion
//#region src/StkTable/utils/constRefUtils.ts
/**
* 获取列宽
*
* 关于列宽的操作往往在横向滚动中使用。既然已经有横向滚动了，则列宽会被压缩至minWidth，所以优先取minWidth
*/
function getColWidth(col) {
	const val = col.minWidth ?? col.width ?? 100;
	if (typeof val === "number") return Math.floor(val);
	return parseInt(val);
}
/** 获取计算后的宽度 */
function getCalculatedColWidth(col) {
	return (col === null || col === void 0 ? void 0 : col.__W__) || 100;
}
/** 创建组件唯一标识 */
function createStkTableId() {
	let id = window.__STK_TB_ID_COUNT__;
	if (!id) id = 0;
	id += 1;
	window.__STK_TB_ID_COUNT__ = id;
	return "stk" + id.toString(36);
}
//#endregion
//#region src/StkTable/features/const.ts
var MY_FN_NAME = "stkName";
//#endregion
//#region src/StkTable/features/useAreaSelection.ts
/**
* 单元格区域选择功能（Excel 式交互）。
* 支持鼠标拖拽选择、键盘导航（方向键/Tab/Shift+Tab，Ctrl 多选、Shift 扩选）、复制到剪贴板。
* en: Cell area selection feature with mouse drag, keyboard navigation, copy-paste, etc.
*
* 分区说明：
* - 选区状态：锚点 begin / 终点 end、选区集合、是否正在拖拽选中（isAreaSelecting）。
* - 鼠标交互：mousedown 起锚、mousemove 扩展选区、拖拽靠近容器边缘时自动滚动（EDGE_ZONE/SCROLL_SPEED_MAX）。
* - 键盘交互：方向键/Tab 移动选区（见 useKeyboardArrowScroll 联动）、Ctrl 切换多选、Shift 扩选。
* - 复制：通过 formatCellForClipboard 回调（若配置了 customCell 应自定义）生成剪贴板文本。
* - 选区转换：单元格的可见/数据坐标通过 getRowIndex/getColumnIndex、cellKeyGen/colKeyGen 与
*   虚拟滚动(虚拟窗口裁剪)和列宽缓存(getCalculatedColWidth)相互换算。
*
* 对外返回：选区配置/状态、选区范围读写(setAreaSelection/getAreaSelection)、复制处理、选择/取消等。
*/
function useAreaSelectionImpl(props, emits, tableContainerRef, dataSourceCopy, tableHeaderLast, colKeyGen, cellKeyGen, scrollTo, virtualScroll, virtualScrollX, getRowIndex, getColumnIndex) {
	/**
	* 自动滚动：鼠标距容器边缘多少px开始触发
	* en: Mouse distance from container edge to start auto scroll
	*/
	const EDGE_ZONE = 40;
	/**
	* 自动滚动：每帧最大滚动像素
	* en: Maximum scroll pixels per frame
	*/
	const SCROLL_SPEED_MAX = 15;
	const POINT_EDGE_OFFSET = 2;
	const KEY_ARROW_UP = "ArrowUp";
	const KEY_ARROW_DOWN = "ArrowDown";
	const KEY_ARROW_LEFT = "ArrowLeft";
	const KEY_ARROW_RIGHT = "ArrowRight";
	const KEY_TAB = "Tab";
	const KEY_ESCAPE = "Escape";
	const KEY_ESC = "Esc";
	const KEY_C = "c";
	const ATTR_CELL_SELECTED = "data-cs-s";
	const ATTR_CELL_TOP = "data-cs-t";
	const ATTR_CELL_BOTTOM = "data-cs-b";
	const ATTR_CELL_LEFT = "data-cs-l";
	const ATTR_CELL_RIGHT = "data-cs-r";
	const ATTR_ROW_SELECTED = "data-rs-s";
	const selectionRanges = ref([]);
	const isSelecting = ref(false);
	/** start cell */
	let anchorCell = null;
	/** auto scroll rAF id */
	let autoScrollRafId = 0;
	/**
	* 最后一次鼠标位置（用于边界自动滚动计算）
	* en: Last mouse position (for boundary auto scroll calculation)
	*/
	let lastMouseClientX = 0;
	let lastMouseClientY = 0;
	const config = computed(() => {
		if (typeof props.areaSelection === "boolean") {
			const b = props.areaSelection;
			return {
				enabled: b,
				keyboard: b,
				ctrl: b,
				shift: b,
				highlight: {
					cell: b,
					row: false
				}
			};
		}
		const { highlight: userHighlight, ...restConfig } = props.areaSelection || {};
		return {
			enabled: true,
			ctrl: true,
			shift: true,
			highlight: {
				cell: true,
				row: false,
				...userHighlight
			},
			...restConfig
		};
	});
	/** 是否启用键盘控制选区移动 */
	const keyboardEnabled = computed(() => config.value.keyboard);
	/** 是否启用 Ctrl 多选 */
	const ctrlEnabled = computed(() => config.value.ctrl);
	/** 是否启用 Shift 扩选 */
	const shiftEnabled = computed(() => config.value.shift);
	/** 是否启用单元格高亮 */
	const highlightCellEnabled = computed(() => {
		var _config$value$highlig;
		return (_config$value$highlig = config.value.highlight) === null || _config$value$highlig === void 0 ? void 0 : _config$value$highlig.cell;
	});
	/** 是否启用行高亮 */
	const highlightRowEnabled = computed(() => {
		var _config$value$highlig2;
		return (_config$value$highlig2 = config.value.highlight) === null || _config$value$highlig2 === void 0 ? void 0 : _config$value$highlig2.row;
	});
	/** colKey → absolute index 映射 */
	const colKeyToIndexMap = computed(() => {
		const headers = tableHeaderLast.value;
		const map = /* @__PURE__ */ new Map();
		for (let i = 0; i < headers.length; i++) map.set(colKeyGen.value(headers[i]), i);
		return map;
	});
	/**
	* 获取固定列宽度的函数
	* 缓存每个固定列位置的累计宽度，查询时直接返回
	* @param colIndex 目标列索引
	* @returns [leftFixedWidth, rightFixedWidth]
	*/
	const getFixedColWidths = computed(() => {
		const cols = tableHeaderLast.value;
		const leftWidths = new Array(cols.length + 1).fill(0);
		const rightWidths = new Array(cols.length + 1).fill(0);
		let leftSum = 0;
		for (let i = 0; i < cols.length; i++) {
			var _cols$i;
			leftWidths[i] = leftSum;
			if (((_cols$i = cols[i]) === null || _cols$i === void 0 ? void 0 : _cols$i.fixed) === "left") leftSum += getCalculatedColWidth(cols[i]);
		}
		leftWidths[cols.length] = leftSum;
		let rightSum = 0;
		for (let i = cols.length - 1; i >= 0; i--) {
			var _cols$i2;
			rightWidths[i] = rightSum;
			if (((_cols$i2 = cols[i]) === null || _cols$i2 === void 0 ? void 0 : _cols$i2.fixed) === "right") rightSum += getCalculatedColWidth(cols[i]);
		}
		return (colIndex) => {
			return [leftWidths[colIndex] ?? 0, rightWidths[colIndex + 1] ?? 0];
		};
	});
	/** 根据 selectionRanges 计算所有选区内 cellKey 的并集（非响应式，用于 DOM 操作） */
	let selectedCellKeys = /* @__PURE__ */ new Set();
	/** 重新计算 selectedCellKeys */
	function recomputeSelectedCellKeys() {
		const ranges = selectionRanges.value;
		if (!ranges.length) {
			selectedCellKeys = /* @__PURE__ */ new Set();
			return;
		}
		const keys = /* @__PURE__ */ new Set();
		const cols = tableHeaderLast.value;
		const data = dataSourceCopy.value;
		for (const range of ranges) {
			const { begin: { row: r1, col: c1 }, end: { row: r2, col: c2 } } = range.index;
			const [rStart, rEnd] = r1 < r2 ? [r1, r2] : [r2, r1];
			const [cStart, cEnd] = c1 < c2 ? [c1, c2] : [c2, c1];
			for (let r = rStart; r <= rEnd; r++) {
				const row = data[r];
				if (!row) continue;
				for (let c = cStart; c <= cEnd; c++) {
					const col = cols[c];
					if (col) keys.add(cellKeyGen(row, col));
				}
			}
		}
		selectedCellKeys = keys;
	}
	/**
	* 直接操作 DOM 更新选区样式（不触发 Vue re-render）
	* 用于替代在渲染函数中读取响应式选区数据，避免拖选时频繁触发整个表格重渲染
	*/
	function updateSelectionDOM() {
		const container = tableContainerRef.value;
		if (!container) return;
		const cellHighlight = highlightCellEnabled.value;
		const rowHighlight = highlightRowEnabled.value;
		const oldSelectedCells = container.querySelectorAll(`[${ATTR_CELL_SELECTED}]`);
		for (let i = 0; i < oldSelectedCells.length; i++) {
			const el = oldSelectedCells[i];
			el.removeAttribute(ATTR_CELL_SELECTED);
			el.removeAttribute(ATTR_CELL_TOP);
			el.removeAttribute(ATTR_CELL_BOTTOM);
			el.removeAttribute(ATTR_CELL_LEFT);
			el.removeAttribute(ATTR_CELL_RIGHT);
		}
		const oldSelectedRows = container.querySelectorAll(`[${ATTR_ROW_SELECTED}]`);
		for (let i = 0; i < oldSelectedRows.length; i++) oldSelectedRows[i].removeAttribute(ATTR_ROW_SELECTED);
		recomputeSelectedCellKeys();
		const ranges = selectionRanges.value;
		if (!ranges.length) return;
		const tbody = container.querySelector(".stk-tbody-main");
		if (!tbody) return;
		if (rowHighlight) for (const range of ranges) {
			const { minRow, maxRow } = normalizeRange(range);
			for (let r = minRow; r <= maxRow; r++) {
				const tr = tbody.querySelector(`tr[data-row-i="${r}"]`);
				if (tr) tr.setAttribute(ATTR_ROW_SELECTED, "");
			}
		}
		if (cellHighlight) {
			const lastRange = ranges[ranges.length - 1];
			const { minRow: lrMinRow, maxRow: lrMaxRow, minCol: lrMinCol, maxCol: lrMaxCol } = normalizeRange(lastRange);
			const trs = tbody.querySelectorAll("tr[data-row-i]");
			for (let t = 0; t < trs.length; t++) {
				const tr = trs[t];
				const rowIndex = parseInt(tr.getAttribute("data-row-i"), 10);
				let inAnyRange = false;
				for (const range of ranges) {
					const { minRow, maxRow } = normalizeRange(range);
					if (rowIndex >= minRow && rowIndex <= maxRow) {
						inAnyRange = true;
						break;
					}
				}
				if (!inAnyRange) continue;
				const tds = tr.querySelectorAll("td[data-col-key]");
				for (let d = 0; d < tds.length; d++) {
					const td = tds[d];
					const colKey = td.getAttribute("data-col-key");
					const colIndex = colKeyToIndexMap.value.get(colKey);
					if (colIndex === void 0 || colIndex < 0) continue;
					const row = dataSourceCopy.value[rowIndex];
					const cols = tableHeaderLast.value;
					if (!row || !cols[colIndex]) continue;
					const ck = cellKeyGen(row, cols[colIndex]);
					if (!selectedCellKeys.has(ck)) continue;
					td.setAttribute(ATTR_CELL_SELECTED, "");
					if (rowIndex >= lrMinRow && rowIndex <= lrMaxRow && colIndex >= lrMinCol && colIndex <= lrMaxCol) {
						const effEndRow = rowIndex + (parseInt(td.getAttribute("rowspan") || "1", 10) || 1) - 1;
						const effEndCol = colIndex + (parseInt(td.getAttribute("colspan") || "1", 10) || 1) - 1;
						if (rowIndex === lrMinRow) td.setAttribute(ATTR_CELL_TOP, "");
						if (effEndRow === lrMaxRow) td.setAttribute(ATTR_CELL_BOTTOM, "");
						if (colIndex === lrMinCol) td.setAttribute(ATTR_CELL_LEFT, "");
						if (effEndCol === lrMaxCol) td.setAttribute(ATTR_CELL_RIGHT, "");
					}
				}
			}
		}
	}
	/**
	* 监听 selectionRanges 变化，在 DOM 更新后直接操作选区 class
	* 同时在虚拟滚动等导致 DOM 重建时也能重新应用选区样式
	*/
	watch(() => {
		const ranges = selectionRanges.value;
		const vs = virtualScroll.value;
		const vsx = virtualScrollX.value;
		return [
			ranges.length,
			ranges.length > 0 ? JSON.stringify(ranges.map((r) => r.index)) : "",
			vsx.scrollLeft,
			vs.startIndex,
			vs.endIndex,
			vsx.startIndex,
			vsx.endIndex,
			dataSourceCopy.value.length,
			tableHeaderLast.value.length
		];
	}, () => {
		nextTick(updateSelectionDOM);
	}, { flush: "post" });
	onMounted(() => {
		addListener();
	});
	onBeforeUnmount(() => {
		removeListener();
	});
	/**
	* 监听数据行数/列数变化，当行列变少时钳制选区与锚点，避免越界
	* en: Watch row/col count changes, clamp selection ranges and anchor to avoid out-of-bounds
	*/
	watch([() => dataSourceCopy.value.length, () => tableHeaderLast.value.length], ([rowCount, colCount]) => {
		if (!config.value.enabled) return;
		if (anchorCell) if (rowCount === 0 || colCount === 0) anchorCell = null;
		else {
			anchorCell.rowIndex = clamp(anchorCell.rowIndex, 0, rowCount - 1);
			anchorCell.colIndex = clamp(anchorCell.colIndex, 0, colCount - 1);
		}
		if (!selectionRanges.value.length) return;
		if (rowCount === 0 || colCount === 0) {
			clearSelectedArea();
			emitSelectionChange();
			return;
		}
		const maxRow = rowCount - 1;
		const maxCol = colCount - 1;
		let changed = false;
		const newRanges = [];
		for (const range of selectionRanges.value) {
			const { begin, end } = range.index;
			const nbRow = clamp(begin.row, 0, maxRow);
			const nbCol = clamp(begin.col, 0, maxCol);
			const neRow = clamp(end.row, 0, maxRow);
			const neCol = clamp(end.col, 0, maxCol);
			if (nbRow !== begin.row || nbCol !== begin.col || neRow !== end.row || neCol !== end.col) {
				changed = true;
				newRanges.push(makeRange(nbRow, nbCol, neRow, neCol));
			} else newRanges.push(range);
		}
		if (changed) {
			selectionRanges.value = newRanges;
			emitSelectionChange();
		}
	});
	function addListener() {
		var _tableContainerRef$va;
		removeListener();
		(_tableContainerRef$va = tableContainerRef.value) === null || _tableContainerRef$va === void 0 || _tableContainerRef$va.addEventListener("keydown", onKeydown);
	}
	function removeListener() {
		var _tableContainerRef$va2;
		(_tableContainerRef$va2 = tableContainerRef.value) === null || _tableContainerRef$va2 === void 0 || _tableContainerRef$va2.removeEventListener("keydown", onKeydown);
		document.removeEventListener("mousemove", onDocumentMouseMove);
		document.removeEventListener("mouseup", onDocumentMouseUp);
		stopAutoScroll();
	}
	/** 获取归一化（min/max）后的选区范围 */
	function normalizeRange(range) {
		const { begin, end } = range.index;
		return {
			minRow: Math.min(begin.row, end.row),
			maxRow: Math.max(begin.row, end.row),
			minCol: Math.min(begin.col, end.col),
			maxCol: Math.max(begin.col, end.col)
		};
	}
	/**
	* 构造选区范围。begin = 拖拽起点，end = 拖拽终点。
	* 同时填充已废弃的 x/y 字段以保证向后兼容。
	*/
	function makeRange(beginRow, beginCol, endRow, endCol) {
		return { index: {
			x: [beginCol, endCol],
			y: [beginRow, endRow],
			begin: {
				row: beginRow,
				col: beginCol
			},
			end: {
				row: endRow,
				col: endCol
			}
		} };
	}
	/** 根据colKey获取列的绝对索引 */
	function getColIndexByKey(colKey) {
		if (!colKey) return -1;
		return colKeyToIndexMap.value.get(colKey) ?? -1;
	}
	/** 获取指定单元格的合并信息 [rowspan, colspan]，无合并返回 [1, 1] */
	function getMergeSpan(rowIndex, colIndex) {
		const data = dataSourceCopy.value;
		const cols = tableHeaderLast.value;
		const row = data[rowIndex];
		const col = cols[colIndex];
		if (!row || !col || !col.mergeCells) return [1, 1];
		const { rowspan = 1, colspan = 1 } = col.mergeCells({
			row,
			col,
			rowIndex,
			colIndex
		}) || {};
		return [rowspan || 1, colspan || 1];
	}
	/**
	* 扩展选区范围，使其完整覆盖边界上部分选中的合并单元格
	* en: Expand selection range to fully cover merged cells that are partially selected at boundaries
	*/
	function expandRangeToCoverMergedCells(range) {
		const { minRow, maxRow, minCol, maxCol } = normalizeRange(range);
		const data = dataSourceCopy.value;
		const cols = tableHeaderLast.value;
		const rowCount = data.length;
		const colCount = cols.length;
		const mergeColIndices = [];
		for (let c = 0; c < colCount; c++) {
			var _cols$c;
			if ((_cols$c = cols[c]) === null || _cols$c === void 0 ? void 0 : _cols$c.mergeCells) mergeColIndices.push(c);
		}
		if (!mergeColIndices.length) return range;
		let [eMinRow, eMaxRow, eMinCol, eMaxCol] = [
			minRow,
			maxRow,
			minCol,
			maxCol
		];
		let changed = true;
		let guard = 0;
		while (changed && guard++ < 100) {
			changed = false;
			for (const c of mergeColIndices) {
				if (c < eMinCol || c > eMaxCol) continue;
				const [rs] = getMergeSpan(eMaxRow, c);
				if (rs > 1 && eMaxRow + rs - 1 < rowCount && eMaxRow + rs - 1 > eMaxRow) {
					eMaxRow = eMaxRow + rs - 1;
					changed = true;
				}
			}
			for (let r = eMinRow; r <= eMaxRow; r++) {
				const [, cs] = getMergeSpan(r, eMaxCol);
				if (cs > 1 && eMaxCol + cs - 1 < colCount && eMaxCol + cs - 1 > eMaxCol) {
					eMaxCol = eMaxCol + cs - 1;
					changed = true;
				}
			}
			for (const c of mergeColIndices) {
				if (c < eMinCol || c > eMaxCol) continue;
				for (let r = eMinRow - 1; r >= 0 && r > eMinRow - 500; r--) {
					const [rs] = getMergeSpan(r, c);
					if (rs <= 1) continue;
					if (r + rs - 1 >= eMinRow) {
						if (r < eMinRow) {
							eMinRow = r;
							changed = true;
						}
					} else break;
				}
			}
			for (let r = eMinRow; r <= eMaxRow; r++) for (let c = eMinCol - 1; c >= 0 && c > eMinCol - 500; c--) {
				const [, cs] = getMergeSpan(r, c);
				if (cs <= 1) continue;
				if (c + cs - 1 >= eMinCol) {
					if (c < eMinCol) {
						eMinCol = c;
						changed = true;
					}
				} else break;
			}
		}
		if (eMinRow === minRow && eMaxRow === maxRow && eMinCol === minCol && eMaxCol === maxCol) return range;
		const { begin, end } = range.index;
		const newBeginRow = begin.row < end.row || begin.row === end.row ? eMinRow : eMaxRow;
		const newEndRow = begin.row < end.row || begin.row === end.row ? eMaxRow : eMinRow;
		return makeRange(newBeginRow, begin.col <= end.col ? eMinCol : eMaxCol, newEndRow, begin.col <= end.col ? eMaxCol : eMinCol);
	}
	/** 获取列的左边距和宽度
	* @param colIndex 列的绝对索引
	* @returns [left, width]
	*/
	function getColPosition(colIndex) {
		let left = 0;
		const cols = tableHeaderLast.value;
		for (let i = 0; i < cols.length; i++) {
			const colWidth = getCalculatedColWidth(cols[i]);
			if (i === colIndex) return [left, colWidth];
			left += colWidth;
		}
		return [left, 0];
	}
	/** 根据按键计算移动方向 */
	function getMovementDelta(key, shiftKey) {
		let rowDelta = 0;
		let colDelta = 0;
		switch (key) {
			case KEY_ARROW_UP:
				rowDelta = -1;
				break;
			case KEY_ARROW_DOWN:
				rowDelta = 1;
				break;
			case KEY_ARROW_LEFT:
				colDelta = -1;
				break;
			case KEY_ARROW_RIGHT:
				colDelta = 1;
				break;
			case KEY_TAB:
				colDelta = shiftKey ? -1 : 1;
				break;
		}
		return [rowDelta, colDelta];
	}
	/** 钳制值到指定范围内 */
	function clamp(value, min, max) {
		return Math.max(min, Math.min(value, max));
	}
	/** 处理Tab键的换行逻辑 */
	function handleTabWrap(row, col, rawCol, rowCount, colCount) {
		if (rawCol >= colCount) return [Math.min(row + 1, rowCount - 1), 0];
		if (rawCol < 0) return [Math.max(row - 1, 0), colCount - 1];
		return [row, col];
	}
	/** 计算自动滚动的增量 */
	function calculateAutoScrollDelta(mouseX, mouseY, rect) {
		const { top, bottom, left, right } = rect;
		let deltaX = 0;
		let deltaY = 0;
		if (mouseY < top + EDGE_ZONE) {
			const dist = Math.max(0, top + EDGE_ZONE - mouseY);
			deltaY = -Math.ceil(dist / EDGE_ZONE * SCROLL_SPEED_MAX);
		} else if (mouseY > bottom - EDGE_ZONE) {
			const dist = Math.max(0, mouseY - (bottom - EDGE_ZONE));
			deltaY = Math.ceil(dist / EDGE_ZONE * SCROLL_SPEED_MAX);
		}
		if (mouseX < left + EDGE_ZONE) {
			const dist = Math.max(0, left + EDGE_ZONE - mouseX);
			deltaX = -Math.ceil(dist / EDGE_ZONE * SCROLL_SPEED_MAX);
		} else if (mouseX > right - EDGE_ZONE) {
			const dist = Math.max(0, mouseX - (right - EDGE_ZONE));
			deltaX = Math.ceil(dist / EDGE_ZONE * SCROLL_SPEED_MAX);
		}
		return {
			deltaX,
			deltaY
		};
	}
	/** mousedown 处理：设置锚点，开始拖选 */
	function onSelectionMouseDown(e) {
		if (!config.value.enabled || e.button !== 0) return;
		const rowIndex = getClosestTrIndex(e.target);
		const colIndex = getColIndexByKey(getClosestColKey(e.target));
		if (rowIndex < 0 || colIndex < 0) return;
		const ctrlKey = e.ctrlKey || e.metaKey;
		const range = expandRangeToCoverMergedCells(makeRange(rowIndex, colIndex, rowIndex, colIndex));
		if (e.shiftKey && anchorCell && shiftEnabled.value) {
			const ranges = selectionRanges.value.slice();
			const shiftRange = expandRangeToCoverMergedCells(makeRange(anchorCell.rowIndex, anchorCell.colIndex, rowIndex, colIndex));
			if (ranges.length) ranges[ranges.length - 1] = shiftRange;
			else ranges.push(shiftRange);
			selectionRanges.value = ranges;
		} else {
			anchorCell = {
				rowIndex,
				colIndex
			};
			if (ctrlKey && ctrlEnabled.value) selectionRanges.value = selectionRanges.value.concat([range]);
			else selectionRanges.value = [range];
		}
		isSelecting.value = true;
		lastMouseClientX = e.clientX;
		lastMouseClientY = e.clientY;
		document.addEventListener("mousemove", onDocumentMouseMove);
		document.addEventListener("mouseup", onDocumentMouseUp);
	}
	/** document mousemove 处理：更新选区终点 + 检测边界自动滚动 */
	function onDocumentMouseMove(e) {
		if (!isSelecting.value) return;
		lastMouseClientX = e.clientX;
		lastMouseClientY = e.clientY;
		updateSelectionFromEvent(e);
		checkAutoScroll();
	}
	/** 从 MouseEvent 目标元素更新选区 */
	function updateSelectionFromEvent(e) {
		const target = e.target;
		if (!target) return;
		const rowIndex = getClosestTrIndex(target);
		if (Number.isNaN(rowIndex) || rowIndex < 0) return;
		const colIndex = getColIndexByKey(getClosestColKey(target));
		if (colIndex < 0) return;
		updateSelectionEnd(rowIndex, colIndex);
	}
	/** 更新最后一个选区的终点（拖拽过程中） */
	function updateSelectionEnd(endRowIndex, endColIndex) {
		if (!anchorCell) return;
		const newRange = expandRangeToCoverMergedCells(makeRange(anchorCell.rowIndex, anchorCell.colIndex, endRowIndex, endColIndex));
		const ranges = [...selectionRanges.value];
		if (ranges.length > 0) ranges[ranges.length - 1] = newRange;
		else ranges.push(newRange);
		selectionRanges.value = ranges;
	}
	/** 检查鼠标是否在容器边缘附近，启动或停止自动滚动 */
	function checkAutoScroll() {
		const container = tableContainerRef.value;
		if (!container) return;
		const { top, bottom, left, right } = container.getBoundingClientRect();
		const nearEdge = lastMouseClientY < top + EDGE_ZONE || lastMouseClientY > bottom - EDGE_ZONE || lastMouseClientX < left + EDGE_ZONE || lastMouseClientX > right - EDGE_ZONE;
		if (nearEdge && !autoScrollRafId) autoScrollLoop();
		else if (!nearEdge && autoScrollRafId) stopAutoScroll();
	}
	/** rAF 循环：边界自动滚动 + 更新选区 */
	function autoScrollLoop() {
		const container = tableContainerRef.value;
		if (!container || !isSelecting.value) {
			stopAutoScroll();
			return;
		}
		const rect = container.getBoundingClientRect();
		const { deltaX, deltaY } = calculateAutoScrollDelta(lastMouseClientX, lastMouseClientY, rect);
		if (deltaX !== 0 || deltaY !== 0) {
			container.scrollTop += deltaY;
			container.scrollLeft += deltaX;
			updateSelectionFromPoint(container, rect);
		}
		if (isSelecting.value && (deltaX !== 0 || deltaY !== 0)) autoScrollRafId = requestAnimationFrame(autoScrollLoop);
		else autoScrollRafId = 0;
	}
	/** 将鼠标位置钳制到容器内部，用 elementFromPoint 找到边缘单元格并更新选区 */
	function updateSelectionFromPoint(container, containerRect) {
		const thead = container.querySelector("thead");
		const { top, bottom, left, right } = containerRect;
		const headerBottom = thead ? top + thead.offsetHeight : top;
		const x = Math.max(left + POINT_EDGE_OFFSET, Math.min(lastMouseClientX, right - POINT_EDGE_OFFSET));
		const y = Math.max(headerBottom + POINT_EDGE_OFFSET, Math.min(lastMouseClientY, bottom - POINT_EDGE_OFFSET));
		const el = document.elementFromPoint(x, y);
		if (!el) return;
		const td = getClosestTd(el);
		const tr = getClosestTr(el);
		if (!td || !tr) return;
		const rowIndex = getClosestTrIndex(tr);
		const colIndex = getColIndexByKey(getClosestColKey(td));
		if (Number.isNaN(rowIndex) || rowIndex < 0 || colIndex < 0) return;
		updateSelectionEnd(rowIndex, colIndex);
	}
	/** 停止自动滚动 */
	function stopAutoScroll() {
		if (autoScrollRafId) {
			cancelAnimationFrame(autoScrollRafId);
			autoScrollRafId = 0;
		}
	}
	/** document mouseup 处理：结束拖选 */
	function onDocumentMouseUp() {
		if (!isSelecting.value) return;
		isSelecting.value = false;
		stopAutoScroll();
		document.removeEventListener("mousemove", onDocumentMouseMove);
		document.removeEventListener("mouseup", onDocumentMouseUp);
		const ranges = selectionRanges.value;
		if (ranges.length) {
			const expanded = expandRangeToCoverMergedCells(ranges[ranges.length - 1]);
			if (expanded !== ranges[ranges.length - 1]) {
				const newRanges = [...ranges];
				newRanges[newRanges.length - 1] = expanded;
				selectionRanges.value = newRanges;
			}
		}
		emitSelectionChange();
	}
	function emitSelectionChange() {
		emits("area-selection-change", selectionRanges.value);
	}
	/** 获取 areaSelection 配置中的格式化回调 */
	function getFormatCellFn() {
		const cfg = config.value;
		return typeof cfg.formatCellForClipboard === "function" ? cfg.formatCellForClipboard : null;
	}
	/**
	* 复制选区内容到剪贴板,只复制最后一个选区
	* en: Copy selected area content to clipboard, only copy the last selected area
	* @returns {string} text
	*/
	function copySelectedArea() {
		const ranges = selectionRanges.value;
		if (!ranges.length) return "";
		const range = ranges[ranges.length - 1];
		const { minRow, maxRow, minCol, maxCol } = normalizeRange(range);
		const data = dataSourceCopy.value;
		const cols = tableHeaderLast.value;
		const formatCell = getFormatCellFn();
		const lines = [];
		for (let r = minRow; r <= maxRow; r++) {
			const row = data[r];
			if (!row) continue;
			const cells = [];
			for (let c = minCol; c <= maxCol; c++) {
				const col = cols[c];
				if (!col) {
					cells.push("");
					continue;
				}
				const rawValue = row[col.dataIndex];
				cells.push(formatCell ? formatCell(row, col, rawValue) : !rawValue ? "" : String(rawValue));
			}
			lines.push(cells.join("	"));
		}
		const text = lines.join("\n");
		navigator.clipboard.writeText(text).catch(() => {
			console.warn("Failed to copy to clipboard");
		});
		return text;
	}
	function blurCellElement() {
		const container = tableContainerRef.value;
		const activeEl = document.activeElement;
		if (container && activeEl && container.contains(activeEl) && activeEl !== container) container.focus({ preventScroll: true });
	}
	/**
	* Ctrl+C / Cmd+C copy
	* Esc ：cancel
	* Arrow keys / Tab move (when keyboard=true)
	**/
	function onKeydown(e) {
		if (!config.value.enabled) return;
		const key = e.key;
		if (key === KEY_ESCAPE || key === KEY_ESC) {
			blurCellElement();
			if (selectionRanges.value.length) e.preventDefault();
			return;
		}
		if ((e.ctrlKey || e.metaKey) && key === KEY_C && selectionRanges.value.length) {
			copySelectedArea();
			e.preventDefault();
			return;
		}
		if (!keyboardEnabled.value) return;
		const isArrowKey = [
			KEY_ARROW_UP,
			KEY_ARROW_DOWN,
			KEY_ARROW_LEFT,
			KEY_ARROW_RIGHT
		].includes(key);
		const isTabKey = key === KEY_TAB;
		if (!(isArrowKey || isTabKey)) return;
		e.preventDefault();
		const rowCount = dataSourceCopy.value.length;
		const colCount = tableHeaderLast.value.length;
		if (rowCount === 0 || colCount === 0) return;
		if (!selectionRanges.value.length) {
			anchorCell = {
				rowIndex: 0,
				colIndex: 0
			};
			selectionRanges.value = [makeRange(0, 0, 0, 0)];
			emitSelectionChange();
			scrollToCell(0, 0);
			return;
		}
		const [rowDelta, colDelta] = getMovementDelta(key, e.shiftKey);
		if (e.shiftKey && isArrowKey && shiftEnabled.value) {
			blurCellElement();
			const ranges = [...selectionRanges.value];
			const range = ranges.length > 0 ? ranges[ranges.length - 1] : null;
			if (!range) return;
			const { begin, end } = range.index;
			let newEndRow = end.row + rowDelta;
			let newEndCol = end.col + colDelta;
			newEndRow = clamp(newEndRow, 0, rowCount - 1);
			newEndCol = clamp(newEndCol, 0, colCount - 1);
			ranges[ranges.length - 1] = makeRange(begin.row, begin.col, newEndRow, newEndCol);
			selectionRanges.value = ranges;
			scrollToCell(newEndRow, newEndCol);
		} else {
			blurCellElement();
			const ranges = selectionRanges.value;
			const range = ranges.length > 0 ? ranges[ranges.length - 1] : null;
			const baseRow = range ? normalizeRange(range).minRow : 0;
			const baseCol = range ? normalizeRange(range).minCol : 0;
			let newRow = baseRow + rowDelta;
			let newCol = baseCol + colDelta;
			newRow = clamp(newRow, 0, rowCount - 1);
			newCol = clamp(newCol, 0, colCount - 1);
			if (isTabKey) {
				const rawCol = baseCol + colDelta;
				const [tabRow, tabCol] = handleTabWrap(baseRow, newCol, rawCol, rowCount, colCount);
				newRow = tabRow;
				newCol = tabCol;
			}
			anchorCell = {
				rowIndex: newRow,
				colIndex: newCol
			};
			selectionRanges.value = [makeRange(newRow, newCol, newRow, newCol)];
			scrollToCell(newRow, newCol);
		}
		emitSelectionChange();
	}
	/**
	* 滚动到指定单元格，确保其在可视区域内
	* @param rowIndex 行索引
	* @param colIndex 列索引
	*/
	function scrollToCell(rowIndex, colIndex) {
		const container = tableContainerRef.value;
		if (!container) return;
		const row = dataSourceCopy.value[rowIndex];
		const col = tableHeaderLast.value[colIndex];
		if (!row || !col) return;
		const thead = container.querySelector("thead");
		const headerHeight = thead ? thead.offsetHeight : 0;
		const tfoot = container.querySelector("tfoot");
		const footerHeight = tfoot ? tfoot.offsetHeight : 0;
		const vs = virtualScroll.value;
		const vsx = virtualScrollX.value;
		const isScrollRowByRow = props.scrollRowByRow;
		const rowHeight = vs.rowHeight;
		const targetRowTop = rowIndex * rowHeight;
		const targetRowBottom = targetRowTop + rowHeight;
		const visibleTop = isScrollRowByRow ? vs.scrollTop : container.scrollTop;
		const visibleBottom = visibleTop + vs.containerHeight - headerHeight - footerHeight;
		let newScrollTop = null;
		if (targetRowTop < visibleTop) newScrollTop = targetRowTop;
		else if (targetRowBottom > visibleBottom) newScrollTop = targetRowBottom - (vs.containerHeight - headerHeight - footerHeight);
		const [targetColLeft, targetColWidth] = getColPosition(colIndex);
		const targetColRight = targetColLeft + targetColWidth;
		const visibleLeft = container.scrollLeft;
		const visibleRight = visibleLeft + vsx.containerWidth;
		const [leftFixedWidth, rightFixedWidth] = getFixedColWidths.value(colIndex);
		let newScrollLeft = null;
		if (targetColLeft < visibleLeft + leftFixedWidth) newScrollLeft = targetColLeft - leftFixedWidth;
		else if (targetColRight > visibleRight - rightFixedWidth) newScrollLeft = targetColRight - vsx.containerWidth + rightFixedWidth;
		if (newScrollTop !== null || newScrollLeft !== null) scrollTo(newScrollTop, newScrollLeft);
	}
	/**
	* 判断一个单元格的选区样式类名
	* @param cellKey 单元格唯一键
	* @param absoluteRowIndex 行在 dataSourceCopy 中的绝对索引
	* @param colKey 列唯一键
	* @returns 样式类名数组
	*/
	/**
	* 判断一行的选区样式类名（行高亮）
	* @param absoluteRowIndex 行在 dataSourceCopy 中的绝对索引
	* @returns 样式类名数组
	*/
	/** 获取选中的单元格信息 */
	function getSelectedArea() {
		const ranges = selectionRanges.value;
		if (!ranges.length) return {
			rows: [],
			cols: [],
			ranges: []
		};
		const data = dataSourceCopy.value;
		const cols = tableHeaderLast.value;
		const rowSet = /* @__PURE__ */ new Set();
		const colSet = /* @__PURE__ */ new Set();
		for (const range of ranges) {
			const { minRow, maxRow, minCol, maxCol } = normalizeRange(range);
			for (let r = minRow; r <= maxRow; r++) rowSet.add(r);
			for (let c = minCol; c <= maxCol; c++) colSet.add(c);
		}
		const sortedRows = [...rowSet].sort((a, b) => a - b);
		const sortedCols = [...colSet].sort((a, b) => a - b);
		return {
			rows: sortedRows.map((i) => data[i]).filter(Boolean),
			cols: sortedCols.map((i) => cols[i]).filter(Boolean),
			ranges: ranges.map((r) => ({ ...r }))
		};
	}
	function clearSelectedArea() {
		selectionRanges.value = [];
		isSelecting.value = false;
	}
	function setAreaSelection(ranges, option = {}) {
		if (!config.value.enabled) return selectionRanges.value;
		const { silent = false, scrollToView = false } = option;
		const rowCount = dataSourceCopy.value.length;
		const colCount = tableHeaderLast.value.length;
		if (rowCount <= 0 || colCount <= 0) {
			clearSelectedArea();
			if (!silent) emitSelectionChange();
			return selectionRanges.value;
		}
		const maxRow = rowCount - 1;
		const maxCol = colCount - 1;
		let beginRow = 0;
		let endRow = maxRow;
		let beginCol = 0;
		let endCol = maxCol;
		if (ranges) {
			const begin = ranges.begin;
			const end = ranges.end ?? begin;
			beginRow = typeof begin.row === "number" ? begin.row : getRowIndex(begin.row);
			endRow = typeof end.row === "number" ? end.row : getRowIndex(end.row);
			const beginColInput = typeof begin.col === "number" ? begin.col : begin.col ? getColumnIndex(begin.col) : void 0;
			const endColInput = typeof end.col === "number" ? end.col : end.col ? getColumnIndex(end.col) : void 0;
			if (beginColInput !== void 0) {
				beginCol = beginColInput;
				endCol = endColInput !== void 0 ? endColInput : beginColInput;
			} else if (endColInput !== void 0) {
				beginCol = 0;
				endCol = endColInput;
			}
		}
		beginRow = clamp(beginRow, 0, maxRow);
		endRow = clamp(endRow, 0, maxRow);
		beginCol = clamp(beginCol, 0, maxCol);
		endCol = clamp(endCol, 0, maxCol);
		selectionRanges.value = [makeRange(beginRow, beginCol, endRow, endCol)];
		anchorCell = {
			rowIndex: beginRow,
			colIndex: beginCol
		};
		isSelecting.value = false;
		if (scrollToView) scrollToCell(endRow, endCol);
		if (!silent) emitSelectionChange();
		return selectionRanges.value;
	}
	return {
		config,
		isSelecting,
		get: getSelectedArea,
		set: setAreaSelection,
		clear: clearSelectedArea,
		copy: copySelectedArea,
		onMD: onSelectionMouseDown
	};
}
var useAreaSelectionName = "useAreaSelection";
var useAreaSelection = /* @__PURE__ */ Object.assign(useAreaSelectionImpl, { [MY_FN_NAME]: useAreaSelectionName });
//#endregion
//#region src/StkTable/context.ts
/** StkTable 实例注入键：供内置/自定义单元格通过 inject 获取最近的表格实例 */
var STK_TABLE_INSTANCE_KEY = Symbol("stkTableInstance");
//#endregion
//#region src/StkTable/reuseCustomCell.ts
/** 按表体行槽位复用同列组件。换行仅更新 props，组件的本地状态不会自动重置。 */
function reuseCustomCell(component) {
	return markRaw({ __reuseCustomCell: component });
}
/** 直接解出原组件，避免引入额外的 Vue 包装实例。 */
function reusableComponent(cell) {
	return cell === null || cell === void 0 ? void 0 : cell.__reuseCustomCell;
}
//#endregion
//#region src/StkTable/utils/cellText.ts
function stringifyCellText(value) {
	if (value == null) return "";
	if (typeof value === "string") return value;
	if (Array.isArray(value) || typeof value === "object" && (typeof value.toString !== "function" || value.toString === Object.prototype.toString)) try {
		return JSON.stringify(value, null, 2);
	} catch {
		return String(value);
	}
	return String(value);
}
function mountCellText(el, binding) {
	if (el.__vtTextNode) return;
	const text = stringifyCellText(binding.value);
	const existing = el.firstChild;
	if (existing && existing.nodeType === 3) {
		existing.nodeValue = text;
		el.__vtTextNode = existing;
		return;
	}
	const node = document.createTextNode(text);
	el.__vtTextNode = node;
	el.appendChild(node);
}
function updateCellText(el, binding) {
	if (binding.value === binding.oldValue) return;
	const text = stringifyCellText(binding.value);
	let node = el.__vtTextNode;
	if (!node || node.parentNode !== el) {
		el.textContent = "";
		node = document.createTextNode(text);
		el.__vtTextNode = node;
		el.appendChild(node);
		return;
	}
	if (node.nodeValue !== text) node.nodeValue = text;
}
var vCellText = {
	beforeMount: mountCellText,
	updated: updateCellText,
	bind: mountCellText,
	update: updateCellText
};
//#endregion
//#region src/StkTable/features/useFlash.ts
function normalizeAttrs(raw) {
	const map = /* @__PURE__ */ new Map();
	for (const key in raw) {
		const value = raw[key];
		if (value === null || value === void 0 || value === false) continue;
		map.set(key, value === true ? "" : String(value));
	}
	return map;
}
function patchAttrs(el, prev, raw) {
	const next = normalizeAttrs(raw);
	for (const key of prev.keys()) if (!next.has(key)) {
		if (key === "class") el.className = "";
		else if (key === "style") el.style.cssText = "";
		else el.removeAttribute(key);
		prev.delete(key);
	}
	for (const [key, value] of next) if (prev.get(key) !== value) {
		if (key === "class") el.className = value;
		else if (key === "style") el.style.cssText = value;
		else el.setAttribute(key, value);
		prev.set(key, value);
	}
}
function patchContent(rec, content, options, component) {
	if (component) {
		var _options$renderCompon;
		if (rec.contentEl) {
			rec.contentEl.remove();
			rec.contentEl = void 0;
			rec.contentMeta = void 0;
			rec.textNode = void 0;
			rec.text = void 0;
		}
		(_options$renderCompon = options.renderComponent) === null || _options$renderCompon === void 0 || _options$renderCompon.call(options, rec.el, component);
		rec.component = component.reusable ? "reusable" : "normal";
		return;
	}
	if (rec.component) {
		var _options$unmountCompo;
		(_options$unmountCompo = options.unmountComponent) === null || _options$unmountCompo === void 0 || _options$unmountCompo.call(options, rec.el);
		rec.component = void 0;
	}
	if (!content) {
		if (rec.contentEl) {
			rec.contentEl.remove();
			rec.contentEl = void 0;
			rec.contentMeta = void 0;
			rec.textNode = void 0;
			rec.text = void 0;
		}
		return;
	}
	let el = rec.contentEl;
	if (!el) {
		el = document.createElement("div");
		rec.contentEl = el;
		rec.el.appendChild(el);
		rec.contentMeta = void 0;
		rec.textNode = void 0;
		rec.text = void 0;
	}
	const meta = `${content.className}|${content.tabindex ?? ""}|${content.title === void 0 ? "\0" : content.title}`;
	if (rec.contentMeta !== meta) {
		if (content.title === void 0) el.removeAttribute("title");
		else el.setAttribute("title", content.title);
		if (content.tabindex === void 0) el.removeAttribute("tabindex");
		else el.setAttribute("tabindex", content.tabindex);
		el.className = content.className;
		rec.contentMeta = meta;
	}
	if (rec.text !== content.text) {
		let textNode = rec.textNode;
		if (!textNode || textNode.parentNode !== el) {
			const first = el.firstChild;
			if (first && first.nodeType === 3) textNode = first;
			else {
				el.textContent = "";
				textNode = document.createTextNode("");
				el.appendChild(textNode);
			}
			rec.textNode = textNode;
		}
		if (textNode.nodeValue !== content.text) textNode.nodeValue = content.text;
		rec.text = content.text;
	}
}
function createCell(desc, options) {
	const td = document.createElement("td");
	const record = {
		el: td,
		attrs: /* @__PURE__ */ new Map()
	};
	patchAttrs(td, record.attrs, desc.attrs);
	patchContent(record, desc.content, options, desc.component);
	return record;
}
function createRow(desc, options) {
	const tr = document.createElement("tr");
	const record = {
		el: tr,
		kind: desc.kind === "data" ? "data" : "static",
		attrs: /* @__PURE__ */ new Map(),
		cells: /* @__PURE__ */ new Map()
	};
	patchAttrs(tr, record.attrs, desc.attrs);
	const cells = desc.cells;
	for (let i = 0; i < cells.length; i++) {
		const cell = createCell(cells[i], options);
		record.cells.set(cells[i].key, cell);
		tr.appendChild(cell.el);
	}
	record.lastDesc = desc;
	record.cellsArr = desc.cells;
	return record;
}
function disposeCell(cell, options) {
	if (cell.component) {
		var _options$unmountCompo2;
		(_options$unmountCompo2 = options.unmountComponent) === null || _options$unmountCompo2 === void 0 || _options$unmountCompo2.call(options, cell.el);
		cell.component = void 0;
	}
	cell.el.remove();
}
function unmountRowComponents(record, options, recycling = false) {
	for (const cell of record.cells.values()) if (cell.component && !(recycling && cell.component === "reusable")) {
		var _options$unmountCompo3;
		(_options$unmountCompo3 = options.unmountComponent) === null || _options$unmountCompo3 === void 0 || _options$unmountCompo3.call(options, cell.el);
		cell.component = void 0;
	}
}
function disposeRow(record, options) {
	unmountRowComponents(record, options);
	record.el.remove();
}
/** 把一个已退出视口的行槽位原地复用给新行：复用 tr/td，只更新属性与单元格内容 */
function reuseRow(record, desc, options) {
	record.kind = desc.kind === "data" ? "data" : "static";
	patchAttrs(record.el, record.attrs, desc.attrs);
	for (const cell of record.cells.values()) {
		var _cell$contentEl;
		if ((_cell$contentEl = cell.contentEl) === null || _cell$contentEl === void 0 ? void 0 : _cell$contentEl.hasAttribute("title")) cell.contentMeta = void 0;
	}
	syncCells(record.el, record, desc.cells, options);
	record.lastDesc = desc;
	record.cellsArr = desc.cells;
	return record;
}
function takeRowFromPool(pool, kind) {
	for (let i = 0; i < pool.length; i++) if (pool[i].kind === kind) return pool.splice(i, 1)[0];
}
function syncCells(tr, record, cells, options) {
	const seen = /* @__PURE__ */ new Set();
	const ordered = [];
	for (let i = 0; i < cells.length; i++) {
		const desc = cells[i];
		seen.add(desc.key);
		let cell = record.cells.get(desc.key);
		if (!cell) {
			cell = createCell(desc, options);
			record.cells.set(desc.key, cell);
		} else {
			patchAttrs(cell.el, cell.attrs, desc.attrs);
			patchContent(cell, desc.content, options, desc.component);
		}
		ordered.push(cell);
	}
	for (const [key, cell] of record.cells) if (!seen.has(key)) {
		disposeCell(cell, options);
		record.cells.delete(key);
	}
	let cursor = tr.firstChild;
	for (let i = 0; i < ordered.length; i++) {
		const el = ordered[i].el;
		if (el === cursor) cursor = cursor.nextSibling;
		else tr.insertBefore(el, cursor);
	}
}
function arraysEqual(a, b) {
	if (a.length !== b.length) return false;
	for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
	return true;
}
/**
* 命令式 DOM tbody 渲染器内核。
* - 滚动窗口变化时复用行/单元格节点，仅更新描述发生变化的属性与文本；
* - 组件模板不再订阅行窗口，窗口变化不触发整表 vnode 重建；
* - 单元格事件仍由 tbody 委托处理器通过 data-row-i / data-col-key 解析，与模板路径 DOM 契约一致。
*/
function createFlashRenderer(options) {
	let rowRecords = /* @__PURE__ */ new Map();
	let lastDataTrs = [];
	/**
	* 已退出窗口但 DOM 节点仍保留的行槽位池。
	* 先在首轮回收行槽位，再让新进入窗口的行从池中取用，避免滚动换窗时创建/销毁 tr、td。
	* 仅显式复用的组件在回收时保留；未被使用的槽位在本轮结束时完整卸载。
	*/
	let rowPool = [];
	function clear() {
		for (const record of rowRecords.values()) disposeRow(record, options);
		rowPool = [];
		rowRecords = /* @__PURE__ */ new Map();
		lastDataTrs = [];
	}
	function sync() {
		const tbody = options.tbodyRef.value;
		if (!tbody) {
			clear();
			return;
		}
		const descs = options.getModel();
		const seen = /* @__PURE__ */ new Set();
		for (let i = 0; i < descs.length; i++) seen.add(descs[i].key);
		for (const [key, record] of rowRecords) if (!seen.has(key)) {
			rowRecords.delete(key);
			unmountRowComponents(record, options, true);
			record.el.remove();
			rowPool.push(record);
		}
		const ordered = [];
		const dataTrs = [];
		for (let i = 0; i < descs.length; i++) {
			const desc = descs[i];
			const kind = desc.kind === "data" ? "data" : "static";
			let record = rowRecords.get(desc.key);
			if (record && record.kind !== kind) {
				disposeRow(record, options);
				rowRecords.delete(desc.key);
				record = void 0;
			}
			if (!record) {
				record = takeRowFromPool(rowPool, kind);
				if (record) reuseRow(record, desc, options);
				else record = createRow(desc, options);
				rowRecords.set(desc.key, record);
			} else if (record.lastDesc !== desc) {
				patchAttrs(record.el, record.attrs, desc.attrs);
				if (record.cellsArr !== desc.cells) {
					syncCells(record.el, record, desc.cells, options);
					record.cellsArr = desc.cells;
				}
				record.lastDesc = desc;
			}
			ordered.push(record);
			if (kind === "data") dataTrs.push(record.el);
		}
		if (!tbody.firstChild) {
			const fragment = document.createDocumentFragment();
			for (let i = 0; i < ordered.length; i++) fragment.appendChild(ordered[i].el);
			tbody.appendChild(fragment);
		} else {
			let cursor = tbody.firstChild;
			for (let i = 0; i < ordered.length; i++) {
				const el = ordered[i].el;
				if (el === cursor && cursor) cursor = cursor.nextSibling;
				else tbody.insertBefore(el, cursor);
			}
		}
		if (rowPool.length) {
			for (let i = 0; i < rowPool.length; i++) disposeRow(rowPool[i], options);
			rowPool = [];
		}
		if (!arraysEqual(lastDataTrs, dataTrs)) {
			var _options$setTrRef;
			lastDataTrs = dataTrs;
			(_options$setTrRef = options.setTrRef) === null || _options$setTrRef === void 0 || _options$setTrRef.call(options, dataTrs);
		}
		if (rowPool.length) rowPool = [];
	}
	onMounted(sync);
	onBeforeUnmount(clear);
	watchEffect(sync);
}
/** Vue 3 / Vue 2.7 兼容：无 effectScope 时退回全量构建路径（不使用行内容 computed 缓存） */
var createFlashEffectScope = VueRuntime.effectScope;
function trAttrsEqual(a, b) {
	return a.id === b.id && a.class === b.class && a.style === b.style && a["data-row-key"] === b["data-row-key"] && a["data-row-i"] === b["data-row-i"];
}
/**
* useFlash：DOM tbody 渲染 feature（可选注册）。
*
* 默认不启用：需要 registerFeature(useFlash) 且传入 props.flash=true。
* 保持原有 Vue 模板（vnode）tbody 路径不变；支持纯文本 / seq / customCell 列，
* 树形、展开、拖拽行、scrollRowByRow 等其余特性自动回退模板路径。
* 仅支持 Vue 3：缺少 render API（Vue 2.7）时整体回退模板路径。
*/
function useFlashImpl(ctx) {
	const tbodyRef = ref();
	const instance = getCurrentInstance();
	const vueRender = VueRuntime.render;
	const canRenderCustomCell = typeof vueRender === "function";
	const flashCellAppContext = (() => {
		const appContext = instance === null || instance === void 0 ? void 0 : instance.appContext;
		if (!appContext) return void 0;
		const baseProvides = (instance === null || instance === void 0 ? void 0 : instance.provides) || appContext.provides || {};
		const provides = Object.create(baseProvides);
		provides[STK_TABLE_INSTANCE_KEY] = instance;
		return {
			...appContext,
			provides
		};
	})();
	const enabled = computed(() => {
		if (!ctx.props.flash || !canRenderCustomCell) return false;
		const cols = ctx.tableHeaderLast.value;
		for (let i = 0; i < cols.length; i++) {
			const col = cols[i];
			if (col.type && col.type !== "seq") return false;
		}
		if (ctx.props.scrollRowByRow) return false;
		if (ctx.isSRBRActive.value) return false;
		if (ctx.props.fixedMode && ctx.props.headless && ctx.virtual_on.value && !ctx.isExperimentalScrollY.value) return false;
		return true;
	});
	const flashRowCache = /* @__PURE__ */ new Map();
	let flashStaticCache = /* @__PURE__ */ new Map();
	let lastDataSourceCopy;
	function clearFlashRowCache() {
		for (const entry of flashRowCache.values()) entry.scope.stop();
		flashRowCache.clear();
	}
	function clearFlashCaches() {
		clearFlashRowCache();
		flashStaticCache.clear();
		lastDataSourceCopy = void 0;
	}
	watch(enabled, (value) => {
		if (!value) clearFlashCaches();
	});
	function buildFlashCells(row, rowIndex, absIndex, cols, canCacheRows) {
		var _ctx$props$seqConfig;
		const cells = [];
		const values = [];
		const valueCols = [];
		const valueSnapshots = [];
		const virtualX = ctx.virtualX_on.value;
		const seqStart = ((_ctx$props$seqConfig = ctx.props.seqConfig) === null || _ctx$props$seqConfig === void 0 ? void 0 : _ctx$props$seqConfig.startIndex) || 0;
		if (virtualX) {
			const offsetLeft = ctx.virtualX_offsetLeft.value;
			cells.push({
				key: "__dom_vt_x_left__",
				attrs: {
					class: "vt-x-left",
					style: `min-width:${offsetLeft}px;width:${offsetLeft}px`
				}
			});
		}
		const colKeyFn = ctx.colKeyGen.value;
		const emptyFn = ctx.getEmptyCellText.value;
		const treeExpandable = ctx.isTreeExpandable(row);
		for (let c = 0; c < cols.length; c++) {
			const col = cols[c];
			if (col.__VT_C_SP__) {
				cells.push({
					key: `spacer-${c}`,
					attrs: {
						class: "vt-x-spacer",
						colspan: col.__VT_C_SP__
					}
				});
				continue;
			}
			if (col.__VT_PH__) {
				cells.push({
					key: `ph-${c}`,
					attrs: {
						class: "vt-above-viewport-ph",
						colspan: col.__VT_PH__
					}
				});
				continue;
			}
			if (!canCacheRows && ctx.shouldHideCell(row, col)) continue;
			const attrs = ctx.getTDProps(row, col, rowIndex, col.__LF_S__ ?? 0);
			if (col.customCell) {
				var _ctx$props$treeConfig;
				const value = row[col.dataIndex];
				values.push(value);
				valueCols.push(col);
				valueSnapshots.push(void 0);
				const colIndex = col.__LF_S__ ?? 0;
				const expanded = row.__EXP__;
				const reusable = reusableComponent(col.customCell);
				const component = {
					reusable: !!reusable,
					type: reusable || col.customCell,
					props: {
						key: reusable ? 0 : void 0,
						class: "table-cell-wrapper",
						tabindex: "-1",
						col,
						colIndex,
						row,
						rowIndex: absIndex,
						cellValue: value,
						expanded,
						"tree-expanded": row.__T_EXP__,
						level: row.__T_LV__ || 0,
						expandable: treeExpandable,
						"tree-loading": Boolean(row.__T_LOADING__),
						"show-guide": col.type === "tree-node" ? (_ctx$props$treeConfig = ctx.props.treeConfig) === null || _ctx$props$treeConfig === void 0 ? void 0 : _ctx$props$treeConfig.showGuide : void 0
					}
				};
				cells.push({
					key: colKeyFn(col),
					attrs,
					component
				});
				continue;
			}
			let content;
			if (!col.type) {
				const value = row[col.dataIndex];
				const text = value != null ? stringifyCellText(value) : stringifyCellText(emptyFn(col, row));
				values.push(value);
				valueCols.push(col);
				valueSnapshots.push(value !== null && typeof value === "object" ? text : null);
				content = {
					className: "table-cell-wrapper",
					tabindex: "-1",
					title: ctx.virtual_on.value ? void 0 : value ? String(value) : "",
					text
				};
			} else content = {
				className: "table-cell-wrapper",
				tabindex: "-1",
				text: String(seqStart + absIndex + 1)
			};
			cells.push({
				key: colKeyFn(col),
				attrs,
				content
			});
		}
		if (virtualX) if (cells.length > 1) {
			const offsetRight = ctx.virtualX_offsetRight.value;
			cells.push({
				key: "__dom_vt_x_right__",
				attrs: {
					class: "vt-x-right",
					style: `min-width:${offsetRight}px;width:${offsetRight}px`
				}
			});
		} else cells.length = 0;
		return {
			cells,
			values,
			valueCols,
			valueSnapshots
		};
	}
	function buildFlashModel() {
		const rows = [];
		const experimentalY = ctx.isExperimentalScrollY.value;
		const items = ctx.bodyRenderItems.value;
		const dataSource = ctx.dataSourceCopy.value;
		const dataSourceChanged = dataSource !== lastDataSourceCopy;
		lastDataSourceCopy = dataSource;
		let canCacheRows = !!createFlashEffectScope && ctx.maxRowSpan.size === 0;
		if (canCacheRows) {
			const lastHeaders = ctx.tableHeaderLast.value;
			for (let i = 0; i < lastHeaders.length; i++) if (lastHeaders[i].mergeCells) {
				canCacheRows = false;
				break;
			}
		}
		if (!canCacheRows) clearFlashRowCache();
		const nextStaticCache = /* @__PURE__ */ new Map();
		const pushStatic = (key, attrs) => {
			let desc = flashStaticCache.get(key);
			if (!desc || !trAttrsEqual(desc.attrs, attrs)) desc = {
				key,
				attrs,
				cells: []
			};
			nextStaticCache.set(key, desc);
			rows.push(desc);
		};
		if (!experimentalY && ctx.virtual_on.value && !ctx.isSRBRActive.value) pushStatic("__dom_padding_top__", {
			class: "padding-top-tr",
			style: ctx.paddingTopStyle.value
		});
		const seenRowKeys = /* @__PURE__ */ new Set();
		for (let i = 0; i < items.length; i++) {
			const item = items[i];
			if (item.type === "row") {
				const row = item.row;
				const rowIndex = item.rowIndex;
				const absIndex = ctx.getAbsoluteRowIndex(rowIndex);
				const cols = ctx.getBodyColumns(row, rowIndex);
				const trAttrs = ctx.getTRProps(row, rowIndex);
				const key = item.key;
				if (canCacheRows) {
					seenRowKeys.add(key);
					const rowReactive = isReactive(row);
					let entry = flashRowCache.get(key);
					if (entry && (entry.row !== row || entry.reactive !== rowReactive || entry.colsRef !== cols || entry.absIndex !== absIndex)) {
						entry.scope.stop();
						flashRowCache.delete(key);
						entry = void 0;
					}
					if (entry && dataSourceChanged && !rowReactive) {
						const values = entry.built.values;
						const valueCols = entry.built.valueCols;
						const valueSnapshots = entry.built.valueSnapshots;
						let changed = false;
						for (let v = 0; v < valueCols.length; v++) {
							const value = row[valueCols[v].dataIndex];
							const snapshot = valueSnapshots[v];
							if (value !== values[v] || snapshot !== void 0 && value !== null && typeof value === "object" && stringifyCellText(value) !== snapshot) {
								changed = true;
								break;
							}
						}
						if (changed) {
							entry.scope.stop();
							flashRowCache.delete(key);
							entry = void 0;
						}
					}
					if (entry) {
						entry.rowIndex = rowIndex;
						const built = entry.content.value;
						const contentChanged = built !== entry.built;
						if (contentChanged) entry.built = built;
						let trChanged = false;
						if (!trAttrsEqual(entry.trAttrs, trAttrs)) {
							entry.trAttrs = trAttrs;
							trChanged = true;
						}
						if (contentChanged || trChanged) entry.trDesc = {
							key,
							kind: "data",
							attrs: entry.trAttrs,
							cells: entry.built.cells
						};
						rows.push(entry.trDesc);
					} else {
						const scope = createFlashEffectScope();
						let newEntry;
						const content = scope.run(() => computed(() => buildFlashCells(row, newEntry.rowIndex, absIndex, cols, true)));
						newEntry = {
							row,
							reactive: rowReactive,
							colsRef: cols,
							absIndex,
							rowIndex,
							scope,
							content,
							built: void 0,
							trAttrs,
							trDesc: void 0
						};
						const built = content.value;
						newEntry.built = built;
						newEntry.trDesc = {
							key,
							kind: "data",
							attrs: trAttrs,
							cells: built.cells
						};
						flashRowCache.set(key, newEntry);
						rows.push(newEntry.trDesc);
					}
				} else {
					const built = buildFlashCells(row, rowIndex, absIndex, cols, false);
					rows.push({
						key,
						kind: "data",
						attrs: trAttrs,
						cells: built.cells
					});
				}
			} else if (item.type === "above-ph") pushStatic(item.key, {
				class: "vt-above-viewport-ph-row",
				"data-above-count": item.count,
				style: `height: calc(var(--row-height) * ${item.count})`
			});
			else pushStatic(item.key, {
				class: "vt-below-viewport-ph",
				"data-below-count": item.count,
				style: `height: calc(var(--row-height) * ${item.count})`
			});
		}
		if (canCacheRows) {
			for (const [key, entry] of flashRowCache) if (!seenRowKeys.has(key)) {
				entry.scope.stop();
				flashRowCache.delete(key);
			}
		}
		if (!experimentalY) {
			if (ctx.virtual_on.value && !ctx.isSRBRActive.value) pushStatic("__dom_offset_bottom__", { style: ctx.offsetBottomStyle.value });
			if (ctx.SRBRBottomHeight.value) pushStatic("__dom_srbr_bottom__", { style: ctx.SRBRBottomStyle.value });
		}
		flashStaticCache = nextStaticCache;
		return rows;
	}
	createFlashRenderer({
		tbodyRef,
		getModel: buildFlashModel,
		setTrRef: (trs) => {
			ctx.trRef.value = trs;
		},
		renderComponent: (container, desc) => {
			const vnode = h(desc.type, desc.props);
			if (flashCellAppContext) vnode.appContext = flashCellAppContext;
			vueRender(vnode, container);
		},
		unmountComponent: (container) => {
			vueRender(null, container);
		}
	});
	onBeforeUnmount(() => {
		clearFlashCaches();
	});
	return {
		enabled,
		tbodyRef
	};
}
var useFlashName = "useFlash";
var useFlash = /* @__PURE__ */ Object.assign(useFlashImpl, { [MY_FN_NAME]: useFlashName });
//#endregion
//#region src/StkTable/registerFeature.ts
var ON_DEMAND_FEATURE = {
	[useAreaSelectionName]: ((props) => {
		if ("useAreaSelection" in props) console.warn("useAreaSelection is not registered");
		return {
			config: computed(() => ({ enabled: false })),
			isSelecting: ref(false),
			onMD: () => {},
			get: () => ({
				rows: [],
				cols: [],
				ranges: []
			}),
			set: () => [],
			clear: () => {},
			copy: () => ""
		};
	}),
	[useFlashName]: ((ctx) => {
		var _ctx$props;
		if (ctx === null || ctx === void 0 || (_ctx$props = ctx.props) === null || _ctx$props === void 0 ? void 0 : _ctx$props.flash) console.warn("useFlash is not registered");
		return {
			enabled: computed(() => false),
			tbodyRef: ref()
		};
	})
};
function registerFeature(feature) {
	(Array.isArray(feature) ? feature : [feature]).forEach((f) => {
		const fnName = f[MY_FN_NAME];
		if (!fnName) {
			console.warn("invalid feature");
			return;
		}
		ON_DEMAND_FEATURE[fnName] = f;
	});
}
//#endregion
//#region \0plugin-vue:export-helper
var _plugin_vue_export_helper_default = (sfc, props) => {
	const target = sfc.__vccOpts || sfc;
	for (const [key, val] of props) target[key] = val;
	return target;
};
//#endregion
//#region src/StkTable/components/DragHandle.vue
var _sfc_main$1 = {};
var _hoisted_1$6 = {
	class: "drag-row-handle",
	"data-stk-drag": "",
	draggable: "true"
};
function _sfc_render$1(_ctx, _cache) {
	return openBlock(), createElementBlock("span", _hoisted_1$6, [..._cache[0] || (_cache[0] = [createElementVNode("svg", {
		viewBox: "0 0 1024 1024",
		width: "20",
		height: "20",
		fill: "currentColor"
	}, [createElementVNode("path", { d: "M640 853.3a85.3 85.3 0 1 1 85.3-85.3 85.3 85.3 0 0 1-85.3 85.3z m-256 0a85.3 85.3 0 1 1 85.3-85.3 85.3 85.3 0 0 1-85.3 85.3z m256-256a85.3 85.3 0 1 1 85.3-85.3 85.3 85.3 0 0 1-85.3 85.3z m-256 0a85.3 85.3 0 1 1 85.3-85.3 85.3 85.3 0 0 1-85.3 85.3z m256-256a85.3 85.3 0 1 1 85.3-85.3 85.3 85.3 0 0 1-85.3 85.3zM384 341.3a85.3 85.3 0 1 1 85.3-85.3 85.3 85.3 0 0 1-85.3 85.3z" })], -1)])]);
}
var DragHandle_default = /*#__PURE__*/ _plugin_vue_export_helper_default(_sfc_main$1, [["render", _sfc_render$1]]);
//#endregion
//#region src/StkTable/components/NativeScrollbarLayer.vue
var NativeScrollbarLayer_default = /* @__PURE__ */ defineComponent({
	__name: "NativeScrollbarLayer",
	props: { range: {} },
	emits: ["scroll", "native-refs"],
	setup(__props, { emit: __emit }) {
		const emit = __emit;
		const nativeX = ref();
		const nativeY = ref();
		function onScroll(e, axis) {
			emit("scroll", e, axis);
		}
		watch([nativeX, nativeY], () => emit("native-refs", {
			x: nativeX.value,
			y: nativeY.value
		}), { flush: "post" });
		onBeforeUnmount(() => emit("native-refs", {}));
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", {
				class: normalizeClass(["stk-sb-native-layer", { "has-corner": __props.range.x && __props.range.y && __props.range.verticalSize && __props.range.horizontalSize }]),
				style: normalizeStyle({
					"--stk-sb-native-height": `${__props.range.height}px`,
					"--stk-sb-native-x-box": `${(__props.range.horizontalSize || 16) + 1}px`,
					"--stk-sb-native-y-box": `${(__props.range.verticalSize || 16) + 1}px`
				}),
				"aria-hidden": "true"
			}, [__props.range.x ? (openBlock(), createElementBlock("div", {
				key: 0,
				ref_key: "nativeX",
				ref: nativeX,
				class: "stk-sb-native horizontal",
				tabindex: "-1",
				onScroll: _cache[0] || (_cache[0] = ($event) => onScroll($event, "x"))
			}, [createElementVNode("div", { style: normalizeStyle({
				width: `calc(100% + ${__props.range.x}px)`,
				height: "1px"
			}) }, null, 4)], 544)) : createCommentVNode("", true), __props.range.y ? (openBlock(), createElementBlock("div", {
				key: 1,
				ref_key: "nativeY",
				ref: nativeY,
				class: normalizeClass(["stk-sb-native vertical", { "has-corner": __props.range.x }]),
				tabindex: "-1",
				onScroll: _cache[1] || (_cache[1] = ($event) => onScroll($event, "y"))
			}, [createElementVNode("div", { style: normalizeStyle({
				height: `calc(100% + ${__props.range.y}px)`,
				width: "1px"
			}) }, null, 4)], 34)) : createCommentVNode("", true)], 6);
		};
	}
});
//#endregion
//#region src/StkTable/components/PlainBodyRow.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$5 = ["data-col-key"];
var _hoisted_2$1 = ["title"];
//#endregion
//#region src/StkTable/components/PlainBodyRow.vue
var PlainBodyRow_default = /* @__PURE__ */ defineComponent({
	__name: "PlainBodyRow",
	props: {
		row: {},
		cells: {},
		getEmptyCellText: { type: Function },
		dataSourceVersion: {}
	},
	setup(__props) {
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("tr", null, [(openBlock(true), createElementBlock(Fragment, null, renderList(__props.cells, ({ col, key, className, style }) => {
				return openBlock(), createElementBlock("td", {
					key,
					"data-col-key": key,
					class: normalizeClass(className),
					style: normalizeStyle(style)
				}, [createElementVNode("div", {
					class: "table-cell-wrapper",
					tabindex: "-1",
					title: __props.row[col.dataIndex] || ""
				}, toDisplayString(__props.row[col.dataIndex] != null ? __props.row[col.dataIndex] : __props.getEmptyCellText(col, __props.row)), 9, _hoisted_2$1)], 14, _hoisted_1$5);
			}), 128))]);
		};
	}
});
//#endregion
//#region src/StkTable/components/ScrollbarThumb.vue
var ScrollbarThumb_default = /* @__PURE__ */ defineComponent({
	__name: "ScrollbarThumb",
	props: {
		direction: {},
		state: {}
	},
	emits: ["drag-start"],
	setup(__props, { emit: __emit }) {
		const emit = __emit;
		function onDragStart(e) {
			emit("drag-start", e);
		}
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", {
				class: normalizeClass(["stk-sb-thumb", __props.direction]),
				style: normalizeStyle(__props.direction === "vertical" ? `height:${__props.state.h}px;transform:translateY(${__props.state.t}px)` : `width:${__props.state.w}px;transform:translateX(${__props.state.l}px)`),
				onMousedown: onDragStart,
				onTouchstartPassive: onDragStart
			}, null, 38);
		};
	}
});
//#endregion
//#region src/StkTable/components/SortIcon.vue
var _sfc_main = {};
var _hoisted_1$4 = {
	xmlns: "http://www.w3.org/2000/svg",
	width: "16px",
	height: "16px",
	viewBox: "0 0 16 16"
};
function _sfc_render(_ctx, _cache) {
	return openBlock(), createElementBlock("svg", _hoisted_1$4, [..._cache[0] || (_cache[0] = [createElementVNode("polygon", {
		class: "arrow-up",
		fill: "#757699",
		points: "8 2 4.8 6 11.2 6"
	}, null, -1), createElementVNode("polygon", {
		class: "arrow-down",
		transform: "translate(8, 12) rotate(-180) translate(-8, -12) ",
		points: "8 10 4.8 14 11.2 14"
	}, null, -1)])]);
}
var SortIcon_default = /*#__PURE__*/ _plugin_vue_export_helper_default(_sfc_main, [["render", _sfc_render]]);
//#endregion
//#region src/StkTable/components/TreeFoldIcon.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$3 = ["aria-expanded"];
//#endregion
//#region src/StkTable/components/TreeFoldIcon.vue
var TreeFoldIcon_default = /* @__PURE__ */ defineComponent({
	__name: "TreeFoldIcon",
	props: {
		expandable: { type: Boolean },
		loading: { type: Boolean },
		expanded: { type: Boolean }
	},
	setup(__props) {
		const props = __props;
		/**
		* 展开控件位的三态：箭头 / 懒加载 loading / 叶子占位。
		* 三态共用一个元素，箭头态额外带 `data-stk-fold`（点击委托判据，见 StkTable 的 onCellClick）。
		*/
		const state = computed(() => {
			if (props.loading) return "loading";
			if (props.expandable) return "icon";
			return "holder";
		});
		const stateClass = computed(() => ({
			icon: ["stk-fold-icon", { "is-expanded": props.expanded }],
			loading: "stk-tree-loading-icon",
			holder: "stk-fold-holder"
		})[state.value]);
		const foldAttr = computed(() => state.value === "icon" ? { "data-stk-fold": "" } : {});
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("span", mergeProps(foldAttr.value, {
				class: stateClass.value,
				"aria-expanded": state.value === "icon" ? Boolean(__props.expanded) : void 0
			}), null, 16, _hoisted_1$3);
		};
	}
});
//#endregion
//#region src/StkTable/components/TreeIndent.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$2 = {
	key: 0,
	class: "stk-tree-guide"
};
//#endregion
//#region src/StkTable/components/TreeIndent.vue
var TreeIndent_default = /* @__PURE__ */ defineComponent({
	__name: "TreeIndent",
	props: {
		level: {},
		showGuide: { type: Boolean },
		offset: {}
	},
	setup(__props) {
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("span", {
				class: "stk-tree-indent",
				style: normalizeStyle({
					"--stk-tree-indent-cells": __props.level,
					"--stk-tree-guide-offset": __props.offset
				})
			}, [__props.showGuide && __props.level ? (openBlock(), createElementBlock("span", _hoisted_1$2)) : createCommentVNode("", true)], 4);
		};
	}
});
//#endregion
//#region src/StkTable/components/TreeNodeCell.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1$1 = ["title"];
//#endregion
//#region src/StkTable/components/TreeNodeCell.vue
var TreeNodeCell_default = /* @__PURE__ */ defineComponent({
	__name: "TreeNodeCell",
	props: {
		row: {},
		col: {},
		cellValue: {},
		rowIndex: {},
		colIndex: {},
		expanded: {},
		treeExpanded: { type: Boolean },
		level: {},
		expandable: { type: Boolean },
		treeLoading: { type: Boolean },
		showGuide: { type: Boolean },
		offset: {}
	},
	setup(__props) {
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", {
				class: "stk-tree-cell",
				title: __props.row[__props.col.dataIndex] || ""
			}, [
				createVNode(TreeIndent_default, {
					level: __props.level ?? 0,
					"show-guide": __props.showGuide,
					offset: __props.offset
				}, null, 8, [
					"level",
					"show-guide",
					"offset"
				]),
				createVNode(TreeFoldIcon_default, {
					expandable: __props.expandable,
					loading: __props.treeLoading,
					expanded: __props.treeExpanded
				}, null, 8, [
					"expandable",
					"loading",
					"expanded"
				]),
				createElementVNode("span", null, toDisplayString(__props.cellValue ?? __props.row[__props.col.dataIndex] ?? ""), 1)
			], 8, _hoisted_1$1);
		};
	}
});
//#endregion
//#region src/StkTable/types/index.ts
/** th td type */
var TagType = {
	TH: 0,
	TD: 1,
	/** tfoot */
	TF: 2
};
//#endregion
//#region src/StkTable/utils/transition.ts
/**
* MediaQueryList 缓存。键为创建时的 matchMedia 函数引用——
* 测试桩（vi.spyOn/vi.stubGlobal）会替换该引用，引用变化时自动失效并重建，
* 生产环境中引用稳定，MQL 只创建一次。
*/
var reducedMotionCache;
/** easing 写法是否被当前环境支持，按字符串缓存（页面生命周期内不变）。 */
var easingSupport = /* @__PURE__ */ new Map();
function prefersReducedMotion() {
	if (typeof matchMedia !== "function") return false;
	if (!reducedMotionCache || reducedMotionCache.fn !== matchMedia) reducedMotionCache = {
		fn: matchMedia,
		mql: matchMedia("(prefers-reduced-motion: reduce)")
	};
	return reducedMotionCache.mql.matches;
}
function supportsEasing(easing) {
	let ok = easingSupport.get(easing);
	if (ok === void 0) {
		var _CSS$supports, _CSS;
		ok = typeof CSS !== "undefined" && !!((_CSS$supports = (_CSS = CSS).supports) === null || _CSS$supports === void 0 ? void 0 : _CSS$supports.call(_CSS, "animation-timing-function", easing));
		easingSupport.set(easing, ok);
	}
	return ok;
}
/** 返回当前操作的动画选项。关闭、参数无效或偏好减少动效时跳过动画。 */
function getTransitionOptions(config, kind) {
	const flags = typeof config === "object" ? config : void 0;
	if (kind === "colResize" ? (flags === null || flags === void 0 ? void 0 : flags.colResize) !== true : config !== true && !(flags === null || flags === void 0 ? void 0 : flags[kind])) return;
	const duration = (flags === null || flags === void 0 ? void 0 : flags.duration) ?? 250;
	const easing = (flags === null || flags === void 0 ? void 0 : flags.easing) || "cubic-bezier(0.2, 0, 0.2, 1)";
	if (!Number.isFinite(duration) || duration <= 0) return;
	if (prefersReducedMotion()) return;
	if (!supportsEasing(easing)) return;
	return {
		duration,
		easing
	};
}
/**
* 主题过渡是否开启。主题过渡由 CSS 完成，这里只判定开关：
* 未配置 / `true` 开启；`false` 关闭；配置对象为白名单，需显式 `theme: true`。
*/
function isThemeTransitionOn(config) {
	if (typeof config === "object") return config.theme === true;
	return config !== false;
}
/** 关闭/不支持环境时直接执行 mutate 的直通 runner @private */
var runFlipDirect = (_kind, mutate) => mutate();
//#endregion
//#region src/StkTable/useFlip.ts
var MAX_ELEMENTS = 4e3;
var ENTER_DISTANCE = 48;
var ROWS = "tbody > tr[data-row-key]";
var CELLS = "th[data-col-key], td[data-col-key]";
var TOP_ANCHORS = "tr.padding-top-tr, tr.vt-above-viewport-ph-row";
function measure(elements) {
	return new Map(elements.map((el) => [el, el.getBoundingClientRect()]));
}
function select(table, selector, limit = Infinity) {
	const elements = table.querySelectorAll(selector);
	if (elements.length > limit) return [];
	return Array.from(elements).filter((el) => el.closest("table") === table);
}
/** 重排或展开时，测量渲染前后的位置，用 Web Animations API 播放反转位移。 */
function useFlip(props, rootRef) {
	const animations = /* @__PURE__ */ new Set();
	let revision = 0;
	function cancelAnimations() {
		animations.forEach((animation) => animation.cancel());
		animations.clear();
	}
	onBeforeUnmount(() => {
		revision++;
		cancelAnimations();
	});
	return (kind, mutate, draggedItem) => {
		const current = ++revision;
		const root = rootRef.value;
		const options = getTransitionOptions(props.viewTransition, kind);
		if (!root || !options || typeof Element === "undefined" || typeof Element.prototype.animate !== "function") {
			cancelAnimations();
			mutate();
			return;
		}
		const table = root.querySelector(".stk-table-scroll-container > .stk-table-main");
		const horizontal = kind === "colOrderChange" || kind === "colResize";
		const selector = horizontal ? CELLS : ROWS;
		const before = table && select(table, selector, MAX_ELEMENTS);
		if (!table || !(before === null || before === void 0 ? void 0 : before.length)) {
			cancelAnimations();
			mutate();
			return;
		}
		const first = measure(before);
		const keyAttr = horizontal ? "data-col-key" : "data-row-key";
		const beforeKeys = new Set(before.map((el) => el.getAttribute(keyAttr)));
		const incoming = draggedItem && !beforeKeys.has(draggedItem.key) ? draggedItem : void 0;
		const anchors = measure(select(table, TOP_ANCHORS));
		const { scrollTop, scrollLeft } = root;
		const tbody = table.querySelector(".stk-tbody-main");
		const translateY = tbody === null || tbody === void 0 ? void 0 : tbody.getAttribute("style");
		mutate();
		nextTick(async () => {
			await nextTick();
			if (current !== revision || rootRef.value !== root) return;
			cancelAnimations();
			if (!getTransitionOptions(props.viewTransition, kind) || !root.contains(table)) return;
			if (root.scrollTop !== scrollTop || root.scrollLeft !== scrollLeft || (tbody === null || tbody === void 0 ? void 0 : tbody.getAttribute("style")) !== translateY) return;
			const after = select(table, selector, MAX_ELEMENTS);
			if (!after.length) return;
			const anchorsAfter = select(table, TOP_ANCHORS);
			if (anchorsAfter.length !== anchors.size) return;
			for (const el of anchorsAfter) {
				const a = anchors.get(el);
				if (!a) return;
				const b = el.getBoundingClientRect();
				if (Math.abs(b.top - a.top) > 1 || Math.abs(b.height - a.height) > 1) return;
			}
			const { duration, easing } = options;
			const last = measure(after);
			try {
				for (const [el, b] of last) {
					const currentKey = el.getAttribute(keyAttr);
					const existedBefore = beforeKeys.has(currentKey);
					const a = existedBefore ? first.get(el) : void 0;
					let animation;
					if (!existedBefore && kind === "rowExpand") animation = el.animate([{ opacity: 0 }, { opacity: 1 }], {
						duration: Math.round(duration * .8),
						easing
					});
					else {
						let delta;
						if (a) delta = horizontal ? a.left - b.left : a.top - b.top;
						else if (incoming && currentKey === incoming.key) delta = -incoming.direction * Math.min(horizontal ? b.width : b.height, ENTER_DISTANCE);
						else continue;
						if (Math.abs(delta) <= 1) continue;
						const transform = horizontal ? `translateX(${delta}px)` : `translateY(${delta}px)`;
						animation = el.animate([{ transform }, { transform: "translate(0, 0)" }], {
							duration,
							easing
						});
					}
					animations.add(animation);
					const forget = () => animations.delete(animation);
					if (animation.finished) animation.finished.then(forget, forget);
					else animation.onfinish = forget;
				}
			} catch {
				cancelAnimations();
			}
		});
	};
}
//#endregion
//#region src/StkTable/useAutoResize.ts
/**
* 窗口变化自动重置虚拟滚动
* @param tableContainerRef
* @param onResize 容器尺寸变化后的重算逻辑（虚拟滚动、固定列等）
* @param props
* @param debounceMs
*/
function useAutoResize(tableContainerRef, onResize, props, debounceMs) {
	let resizeObserver = null;
	let isObserved = false;
	let debounceTime = 0;
	watch(() => props.virtual, (v) => {
		if (v) initResizeObserver();
		else removeResizeObserver();
	});
	watch(() => props.virtualX, (v) => {
		if (v) initResizeObserver();
		else removeResizeObserver();
	});
	onMounted(() => {
		if (props.virtual || props.virtualX) initResizeObserver();
	});
	onBeforeUnmount(() => {
		removeResizeObserver();
		if (debounceTime) {
			window.clearTimeout(debounceTime);
			debounceTime = 0;
		}
	});
	function initResizeObserver() {
		if (isObserved) removeResizeObserver();
		if (window.ResizeObserver) {
			if (!tableContainerRef.value) {
				const watchDom = watch(() => tableContainerRef, () => {
					initResizeObserver();
					watchDom();
				});
				return;
			}
			resizeObserver = new ResizeObserver(resizeCallback);
			resizeObserver.observe(tableContainerRef.value);
		} else window.addEventListener("resize", resizeCallback);
		isObserved = true;
	}
	function removeResizeObserver() {
		if (!isObserved) return;
		if (resizeObserver) {
			resizeObserver.disconnect();
			resizeObserver = null;
		} else window.removeEventListener("resize", resizeCallback);
		isObserved = false;
	}
	function resizeCallback() {
		if (debounceTime) window.clearTimeout(debounceTime);
		debounceTime = window.setTimeout(() => {
			debounceTime = 0;
			if (!tableContainerRef.value) return;
			if (props.autoResize) {
				onResize();
				if (typeof props.autoResize === "function") props.autoResize();
			}
		}, debounceMs);
	}
}
//#endregion
//#region src/StkTable/useColResize.ts
/** 列宽拖动 */
function useColResize(props, emits, tableContainerRef, tableHeaderLast, colResizeIndicatorRef, colKeyGen, fixedCols, onColWidthChange, runFlip = runFlipDirect) {
	/** 列宽是否在拖动 */
	const isColResizing = ref(false);
	/** 列宽调整状态 */
	let colResizeState = {
		currentCol: null,
		lastCol: null,
		startX: 0,
		startOffsetTableX: 0,
		revertMoveX: false
	};
	/** 是否可拖动 */
	const colResizeOn = computed(() => {
		if (Object.prototype.toString.call(props.colResizable) === "[object Object]") return (col) => !props.colResizable.disabled(col);
		return () => props.colResizable;
	});
	onMounted(() => {
		initColResizeEvent();
	});
	onBeforeUnmount(() => {
		clearColResizeEvent();
	});
	/** 初始化列宽拖动事件 */
	function initColResizeEvent() {
		window.addEventListener("mousemove", onThResizeMouseMove);
		window.addEventListener("mouseup", onThResizeMouseUp);
	}
	/** 清除列宽拖动事件 */
	function clearColResizeEvent() {
		window.removeEventListener("mousemove", onThResizeMouseMove);
		window.removeEventListener("mouseup", onThResizeMouseUp);
	}
	/**
	* 拖动开始
	* @param e
	* @param col 当前列配置
	* @param leftHandle 是否是左侧的拖动条
	*/
	function onThResizeMouseDown(e, col, leftHandle = false) {
		if (!tableContainerRef.value) return;
		e.stopPropagation();
		e.preventDefault();
		const { clientX } = e;
		const { scrollLeft, scrollTop } = tableContainerRef.value;
		const { left } = tableContainerRef.value.getBoundingClientRect();
		const tableHeaderLastValue = tableHeaderLast.value;
		let revertMoveX = false;
		const colKey = colKeyGen.value;
		const colKeyValue = colKey(col);
		const colIndex = tableHeaderLastValue.findIndex((it) => colKey(it) === colKeyValue);
		const fixedIndex = fixedCols.value.indexOf(col);
		const isColFixed = fixedIndex !== -1;
		if (leftHandle) {
			if (isColFixed && col.fixed === "right") revertMoveX = true;
			else if (colIndex - 1 >= 0) col = tableHeaderLastValue[colIndex - 1];
		} else if (isColFixed && col.fixed === "right") col = fixedCols.value[fixedIndex + 1] || col;
		const offsetTableX = clientX - left + scrollLeft;
		isColResizing.value = true;
		Object.assign(colResizeState, {
			currentCol: col,
			lastCol: findLastChildCol(col),
			startX: clientX,
			startOffsetTableX: offsetTableX,
			revertMoveX
		});
		if (colResizeIndicatorRef.value) {
			const style = colResizeIndicatorRef.value.style;
			style.display = "block";
			style.left = offsetTableX + "px";
			style.top = scrollTop + "px";
		}
	}
	/**
	* @param {MouseEvent} e
	*/
	function onThResizeMouseMove(e) {
		if (!isColResizing.value) return;
		e.stopPropagation();
		e.preventDefault();
		const { lastCol, startX, startOffsetTableX } = colResizeState;
		const { clientX } = e;
		let moveX = clientX - startX;
		const currentColWidth = getCalculatedColWidth(lastCol);
		const minWidth = (lastCol === null || lastCol === void 0 ? void 0 : lastCol.minWidth) ?? props.colMinWidth;
		if (currentColWidth + moveX < minWidth) moveX = -currentColWidth;
		const offsetTableX = startOffsetTableX + moveX;
		if (!colResizeIndicatorRef.value) return;
		colResizeIndicatorRef.value.style.left = offsetTableX + "px";
	}
	/**
	* @param {MouseEvent} e
	*/
	function onThResizeMouseUp(e) {
		if (!isColResizing.value) return;
		const { startX, lastCol, revertMoveX } = colResizeState;
		const { clientX } = e;
		const moveX = revertMoveX ? startX - clientX : clientX - startX;
		let width = getCalculatedColWidth(lastCol) + moveX;
		if (width < props.colMinWidth) width = props.colMinWidth;
		const colKey = colKeyGen.value;
		const curCol = tableHeaderLast.value.find((it) => colKey(it) === colKey(lastCol));
		if (curCol) {
			runFlip("colResize", () => {
				curCol.width = width + "px";
				onColWidthChange === null || onColWidthChange === void 0 || onColWidthChange();
				emits("update:columns", props.columns.slice());
			});
			emits("col-resize", { ...curCol });
		}
		if (colResizeIndicatorRef.value) {
			const style = colResizeIndicatorRef.value.style;
			style.display = "none";
			style.left = "0";
			style.top = "0";
		}
		isColResizing.value = false;
		colResizeState = {
			currentCol: null,
			lastCol: null,
			startX: 0,
			startOffsetTableX: 0,
			revertMoveX: false
		};
	}
	/**获取最后一个叶子 */
	function findLastChildCol(column) {
		var _column$children;
		if (column === null || column === void 0 || (_column$children = column.children) === null || _column$children === void 0 ? void 0 : _column$children.length) {
			const lastChild = column.children.slice(-1)[0];
			return findLastChildCol(lastChild);
		}
		return column;
	}
	return [
		colResizeOn,
		isColResizing,
		onThResizeMouseDown
	];
}
//#endregion
//#region src/StkTable/useFixedCol.ts
/** 无固定列时固定列 class 映射的稳定空 Map，所有 useFixedCol 实例共享同一引用。
*  当列配置中不存在任何 fixed 列时，fixedColClassMap 返回此常量，从而避免将
*  fixedShadowCols/fixedCols 加入响应式依赖，防止每次横向滚动帧都重算该 computed。 */
var FIXED_COL_EMPTY_CLASS_MAP = /* @__PURE__ */ new Map();
/** 无固定列时共享的空列数组，避免每次 reset 分配新数组 */
var EMPTY_FIXED_COLS = [];
/** 仅在固定列状态变化时通知渲染，按列对象比较以识别列配置替换。 */
function updateFixedColumns(target, columns) {
	const previous = target.value;
	if (previous.length !== columns.length || columns.some((col, index) => col !== previous[index])) target.value = columns;
}
/**
* 固定列处理
* @returns
*/
function useFixedCol(props, colKeyGen, getFixedColPosition, tableHeaders, tableHeadersForCalc, tableContainerRef) {
	/** 保存需要出现阴影的列 */
	const fixedShadowCols = shallowRef([]);
	/** 正在被固定的列 */
	const fixedCols = shallowRef([]);
	/**
	* 需要自行绘制左边框的右固定列。
	* 单元格的左边框由左侧相邻单元格的 border-right 提供，右固定列吸附遮挡内容后两者不再相邻，因此需要自行绘制。
	*/
	const fixedBorderLeftCols = shallowRef([]);
	/** 列配置中是否存在任意 fixed 列（只依赖表头配置，跨横向滚动帧稳定） */
	const hasFixedColumn = computed(() => {
		const headers = tableHeaders.value;
		for (let i = 0, len = headers.length; i < len; i++) {
			const cols = headers[i];
			for (let j = 0, colLen = cols.length; j < colLen; j++) if (cols[j].fixed) return true;
		}
		return false;
	});
	/** 固定列的class */
	const fixedColClassMap = computed(() => {
		const headers = tableHeaders.value;
		if (!hasFixedColumn.value) return FIXED_COL_EMPTY_CLASS_MAP;
		const colMap = /* @__PURE__ */ new Map();
		const fixedShadowColsValue = fixedShadowCols.value;
		const fixedColsValue = fixedCols.value;
		const fixedBorderLeftColsValue = fixedBorderLeftCols.value;
		const colKeyFn = colKeyGen.value;
		const fixedColShadow = props.fixedColShadow;
		for (let i = 0, len = headers.length; i < len; i++) {
			const cols = headers[i];
			for (let j = 0, colLen = cols.length; j < colLen; j++) {
				const col = cols[j];
				const fixed = col.fixed;
				const showShadow = fixed && fixedColShadow && fixedShadowColsValue.includes(col);
				const classList = [];
				if (fixedColsValue.includes(col)) classList.push("fixed-cell--active");
				if (fixed) {
					classList.push("fixed-cell");
					classList.push("fixed-cell--" + fixed);
				}
				if (showShadow) classList.push("fixed-cell--shadow");
				if (fixed === "right" && fixedBorderLeftColsValue.includes(col)) classList.push("fixed-cell--border-left");
				colMap.set(colKeyFn(col), classList.join(" "));
			}
		}
		return colMap;
	});
	/**
	* 返回所有父元素，包括自己
	* @param col
	* @param type 1-shadow（阴影） 2-active(被固定的列)
	*
	*/
	/** 滚动条变化时，更新需要展示阴影的列 */
	function updateFixedShadow(virtualScrollX) {
		if (!hasFixedColumn.value) {
			updateFixedColumns(fixedShadowCols, EMPTY_FIXED_COLS);
			updateFixedColumns(fixedBorderLeftCols, EMPTY_FIXED_COLS);
			updateFixedColumns(fixedCols, EMPTY_FIXED_COLS);
			return;
		}
		const fixedColsTemp = [];
		const getFixedColPositionValue = getFixedColPosition.value;
		let clientWidth, scrollLeft;
		if (virtualScrollX === null || virtualScrollX === void 0 ? void 0 : virtualScrollX.value) {
			const { containerWidth: cw, scrollLeft: sl } = virtualScrollX.value;
			clientWidth = cw;
			scrollLeft = sl;
		} else {
			const { clientWidth: cw, scrollLeft: sl } = tableContainerRef.value;
			clientWidth = cw;
			scrollLeft = sl;
		}
		/*******
		* 根据横向滚动位置，计算出哪个列需要展示阴影
		*****/
		/** 左侧需要展示阴影的列 */
		const leftShadowCol = [];
		/** 右侧展示阴影的列 */
		const rightShadowCol = [];
		const len = tableHeadersForCalc.value.length;
		for (let level = 0; level < len; level++) {
			const row = tableHeadersForCalc.value[level];
			/**
			* 左侧第n个fixed:left 计算要加上前面所有left 的列宽。
			*/
			let left = 0;
			for (let i = 0, rowLen = row.length; i < rowLen; i++) {
				const col = row[i];
				const position = getFixedColPositionValue(col);
				const isFixedLeft = col.fixed === "left";
				const isFixedRight = col.fixed === "right";
				if (isFixedLeft && position + scrollLeft > left) {
					fixedColsTemp.push(col);
					leftShadowCol[level] = col;
				}
				left += getCalculatedColWidth(col);
				if (isFixedRight) {
					/**
					* 是否需要固定。依赖列声明宽度累加，声明宽度与实际渲染宽度不一致时会失真。
					* 不可无条件把右侧固定列视为“正在固定”：无横向溢出时 sticky 不生效，该列仍在自然位置，
					* 列宽拖动需按普通列处理（左侧拖动条调整上一列），fixedCols 会影响该语义。
					*/
					const needFix = scrollLeft + clientWidth - left < position;
					if (needFix) fixedColsTemp.push(col);
					if (needFix && !rightShadowCol[level]) rightShadowCol[level] = col;
				}
			}
		}
		if (props.fixedColShadow) updateFixedColumns(fixedShadowCols, leftShadowCol.concat(rightShadowCol).filter(Boolean));
		else updateFixedColumns(fixedShadowCols, EMPTY_FIXED_COLS);
		updateFixedColumns(fixedBorderLeftCols, rightShadowCol.filter(Boolean));
		updateFixedColumns(fixedCols, fixedColsTemp);
	}
	return [
		fixedCols,
		fixedColClassMap,
		updateFixedShadow
	];
}
//#endregion
//#region src/StkTable/useFixedStyle.ts
/**
* 固定列style
* @param props
* @param isRelativeMode
* @param getFixedColPosition
* @param virtualScroll
* @param virtualScrollX
* @param virtualX_on
* @param virtualX_offsetRight
* @returns
*/
function useFixedStyle(props, isRelativeMode, getFixedColPosition, virtualScroll, virtualScrollX, virtualX_on, virtualX_offsetRight) {
	/**
	* fixed columns style
	* @param tagType 1-th 2-td
	* @param col
	* @param depth tagType = 1时使用
	*/
	function getFixedStyle(tagType, col, depth = 0) {
		const { fixed } = col;
		if ((tagType === TagType.TD || tagType === TagType.TF) && !fixed) return "";
		const { headerRowHeight, rowHeight } = props;
		const isFixedLeft = fixed === "left";
		let style = "";
		if (tagType === TagType.TH) if (!isRelativeMode.value) {
			if (depth) style += `top:${depth * (headerRowHeight ?? rowHeight)}px;`;
		} else style += `top:${virtualScroll.value.scrollTop}px;`;
		else if (tagType === TagType.TF) style += "bottom:0;";
		if (fixed) if (!isRelativeMode.value) {
			const lr = getFixedColPosition.value(col) + "px";
			if (isFixedLeft) style += `left:${lr};`;
			else style += `right:${lr};`;
		} else {
			const { scrollLeft, scrollWidth, offsetLeft, containerWidth } = virtualScrollX.value;
			const scrollRight = scrollWidth - containerWidth - scrollLeft;
			if (isFixedLeft) style += `left:${scrollLeft - (virtualX_on.value ? offsetLeft : 0)}px;`;
			else style += `right:${Math.max(scrollRight - (virtualX_on.value ? virtualX_offsetRight.value : 0), 0)}px;`;
		}
		return style;
	}
	return getFixedStyle;
}
//#endregion
//#region src/StkTable/useGetFixedColPosition.ts
/**
* 固定列fixed左侧或者右侧的距离
* - col.fixed = left 则得到距离左侧的距离
* - col.fixed = right 则得到距离右侧的距离
*/
function useGetFixedColPosition(tableHeadersForCalc, colKeyGen) {
	return computed(() => {
		/** colKey 作为唯一标识 */
		const colKeyStore = {};
		/** 没有 colKey 的多级表头列，使用对象引用做标识 */
		const refStore = /* @__PURE__ */ new WeakMap();
		const colKeyGenValue = colKeyGen.value;
		tableHeadersForCalc.value.forEach((cols) => {
			let left = 0;
			/**遍历右侧fixed时，因为left已经遍历过一次了。所以，可以拿到right遍历边界 */
			let rightStartIndex = 0;
			for (let i = 0; i < cols.length; i++) {
				const item = cols[i];
				if (item.fixed === "left") {
					const colKey = colKeyGenValue(item);
					if (colKey) colKeyStore[colKey] = left;
					else refStore.set(item, left);
					left += getCalculatedColWidth(item);
				}
				if (!rightStartIndex && item.fixed === "right") rightStartIndex = i;
			}
			let right = 0;
			for (let i = cols.length - 1; i >= rightStartIndex; i--) {
				const item = cols[i];
				const colKey = colKeyGenValue(item);
				if (item.fixed === "right") {
					if (colKey) colKeyStore[colKey] = right;
					else refStore.set(item, right);
					right += getCalculatedColWidth(item);
				}
			}
		});
		return (col) => {
			const colKey = colKeyGenValue(col);
			return colKey ? colKeyStore[colKey] : refStore.get(col) || 0;
		};
	});
}
//#endregion
//#region src/StkTable/useHighlight.ts
/**
* 高亮单元格，行
*/
function useHighlight(props, stkTableId, tableContainerRef) {
	const config = props.highlightConfig;
	/** 高亮颜色 */
	const highlightColor = {
		light: HIGHLIGHT_COLOR.light,
		dark: HIGHLIGHT_COLOR.dark
	};
	/** 持续时间 */
	const highlightDuration = computed(() => config.duration ? config.duration * 1e3 : HIGHLIGHT_DURATION);
	/** 高亮频率*/
	const highlightFrequency = computed(() => config.fps && config.fps > 0 ? 1e3 / config.fps : null);
	/** 高亮帧数（非帧率），用于 timing-function: steps() */
	const highlightSteps = computed(() => highlightFrequency.value ? Math.round(highlightDuration.value / highlightFrequency.value) : null);
	/** 高亮开始 */
	const highlightFrom = computed(() => highlightColor[props.theme].from);
	/**
	* 存放高亮行的状态-使用animation api实现
	* @key 行唯一键
	* @value 记录高亮配置
	*/
	const highlightDimRowsAnimation = /* @__PURE__ */ new Map();
	/** 是否正在计算高亮行的循环-使用animation api实现 */
	let calcHighlightDimLoopAnimation = false;
	/** 高亮后渐暗的行定时器 */
	const highlightDimRowsTimeout = /* @__PURE__ */ new Map();
	/** 高亮后渐暗的单元格定时器 */
	const highlightDimCellsTimeout = /* @__PURE__ */ new Map();
	/** 高亮函数的默认参数 */
	const defaultHighlightDimOption = computed(() => {
		const keyframe = { backgroundColor: [highlightFrom.value, ""] };
		if (highlightSteps.value) keyframe.easing = `steps(${highlightSteps.value})`;
		return {
			duration: highlightDuration.value,
			keyframe
		};
	});
	/**
	* 计算高亮渐暗颜色的循环
	*/
	function calcRowHighlightLoop() {
		if (calcHighlightDimLoopAnimation) return;
		calcHighlightDimLoopAnimation = true;
		const recursion = () => {
			window.requestAnimationFrame(() => {
				const nowTs = performance.now();
				const keysToDelete = [];
				highlightDimRowsAnimation.forEach((store, rowKeyValue) => {
					const { ts, duration } = store;
					const timeOffset = nowTs - ts;
					if (timeOffset < duration) {
						if (updateRowAnimation(rowKeyValue, store, timeOffset)) keysToDelete.push(rowKeyValue);
					} else keysToDelete.push(rowKeyValue);
				});
				keysToDelete.forEach((key) => highlightDimRowsAnimation.delete(key));
				if (highlightDimRowsAnimation.size) recursion();
				else {
					calcHighlightDimLoopAnimation = false;
					highlightDimRowsAnimation.clear();
				}
			});
		};
		recursion();
	}
	/**
	* 高亮一个单元格。暂不支持虚拟滚动高亮状态记忆。
	* @param rowKeyValue 一行的key
	* @param colKeyValue 列key
	* @param options.method css-使用css渲染，animation-使用animation api。默认animation;
	* @param option.className 自定义css动画的class。
	* @param option.keyframe 如果自定义keyframe，则 highlightConfig.fps 将会失效。Keyframe：https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API/Keyframe_Formats
	* @param option.duration 动画时长。method='css'状态下，用于移除class，如果传入了className则需要与自定义的动画时间一致。
	*/
	function setHighlightDimCell(rowKeyValue, colKeyValue, option = {}) {
		var _tableContainerRef$va;
		const cellEl = (_tableContainerRef$va = tableContainerRef.value) === null || _tableContainerRef$va === void 0 ? void 0 : _tableContainerRef$va.querySelector(`[data-row-key="${rowKeyValue}"] [data-col-key="${colKeyValue}"]`);
		if (!cellEl) return;
		const { className, method, duration, keyframe } = {
			className: HIGHLIGHT_CELL_CLASS,
			method: "animation",
			...defaultHighlightDimOption.value,
			...option
		};
		if (method === "animation") cellEl.animate(keyframe, duration);
		else highlightCellsInCssKeyFrame(cellEl, rowKeyValue, colKeyValue, className, duration);
	}
	/**
	* 高亮一行
	* @param rowKeyValues 行唯一键的数组
	* @param option.method css-使用css渲染，animation-使用animation api，js-使用js计算颜色。默认animation
	* @param option.className 自定义css动画的class。
	* @param option.keyframe 如果自定义keyframe，则 highlightConfig.fps 将会失效。Keyframe：https://developer.mozilla.org/zh-CN/docs/Web/API/Web_Animations_API/Keyframe_Formats。
	* @param option.duration 动画时长。method='css'状态下，用于移除class，如果传入了className则需要与自定义的动画时间一致。。
	*/
	function setHighlightDimRow(rowKeyValues, option = {}) {
		if (!Array.isArray(rowKeyValues)) rowKeyValues = [rowKeyValues];
		if (!rowKeyValues.length) return;
		const { className, method, keyframe, duration } = {
			className: HIGHLIGHT_ROW_CLASS,
			method: "animation",
			...defaultHighlightDimOption.value,
			...option
		};
		const ignoreInvisible = Boolean(option.ignoreInvisible);
		if (method === "animation") if (props.virtual) {
			const nowTs = performance.now();
			for (let i = 0; i < rowKeyValues.length; i++) {
				const rowKeyValue = rowKeyValues[i];
				const store = {
					ts: nowTs,
					visible: false,
					keyframe,
					duration,
					ignoreInvisible
				};
				const shouldDelete = updateRowAnimation(rowKeyValue, store, 0);
				if (ignoreInvisible && shouldDelete) highlightDimRowsAnimation.delete(rowKeyValue);
				else highlightDimRowsAnimation.set(rowKeyValue, store);
			}
			calcRowHighlightLoop();
		} else for (let i = 0; i < rowKeyValues.length; i++) {
			const rowEl = document.getElementById(stkTableId + "-" + String(rowKeyValues[i]));
			if (!rowEl) continue;
			rowEl.animate(keyframe, duration);
		}
		else highlightRowsInCssKeyframe(rowKeyValues, className, duration);
	}
	/**
	* 使用css @keyframes动画，实现高亮行动画
	* 此方案作为兼容方式。v0.3.4 将使用Element.animate 接口实现动画。
	*/
	function highlightRowsInCssKeyframe(rowKeyValues, className, duration) {
		/**是否需要重绘 */
		let needRepaint = false;
		const rowElTemp = [];
		for (let i = 0; i < rowKeyValues.length; i++) {
			const rowKeyValue = rowKeyValues[i];
			const rowEl = document.getElementById(stkTableId + "-" + String(rowKeyValue));
			if (!rowEl) continue;
			if (rowEl.classList.contains(className)) {
				rowEl.classList.remove(className);
				needRepaint = true;
			}
			rowElTemp.push(rowEl);
			window.clearTimeout(highlightDimRowsTimeout.get(rowKeyValue));
			highlightDimRowsTimeout.set(rowKeyValue, window.setTimeout(() => {
				rowEl.classList.remove(className);
				highlightDimRowsTimeout.delete(rowKeyValue);
			}, duration));
		}
		if (needRepaint) {
			var _tableContainerRef$va2;
			(_tableContainerRef$va2 = tableContainerRef.value) === null || _tableContainerRef$va2 === void 0 || _tableContainerRef$va2.offsetWidth;
		}
		rowElTemp.forEach((el) => el.classList.add(className));
	}
	/**
	* 使用css @keyframes动画，实现高亮单元格动画
	* 此方案作为兼容方式。v0.3.4 将使用Element.animate 接口实现动画。
	*/
	function highlightCellsInCssKeyFrame(cellEl, rowKeyValue, colKeyValue, className, duration) {
		if (cellEl.classList.contains(className)) {
			cellEl.classList.remove(className);
			cellEl.offsetHeight;
		}
		cellEl.classList.add(className);
		const cellKey = `${rowKeyValue}-${colKeyValue}`;
		window.clearTimeout(highlightDimCellsTimeout.get(cellKey));
		if (!duration) return;
		highlightDimCellsTimeout.set(cellKey, window.setTimeout(() => {
			cellEl.classList.remove(className);
			highlightDimCellsTimeout.delete(cellKey);
		}, duration));
	}
	/**
	*  更新行状态
	* @param rowKeyValue 行唯一键
	* @param store highlightDimRowStore 的引用对象
	* @param timeOffset 距动画开始经过的时长
	* @returns 是否应该从store中删除（ignoreInvisible为true且DOM不存在时返回true）
	*/
	function updateRowAnimation(rowKeyValue, store, timeOffset) {
		const rowEl = document.getElementById(stkTableId + "-" + String(rowKeyValue));
		const { visible, ignoreInvisible } = store;
		if (!rowEl) {
			if (ignoreInvisible) return true;
			if (visible) store.visible = false;
			return false;
		}
		const { keyframe, duration: initialDuration } = store;
		if (!visible) {
			store.visible = true;
			/** 经过的时间 ÷ 高亮持续时间 计算出 颜色过渡进度 (0-1) */
			const iterationStart = timeOffset / initialDuration;
			rowEl.animate(keyframe, {
				duration: initialDuration - timeOffset,
				/** 从什么时候开始，0-1 */
				iterationStart,
				/** 持续多久 0-1 */
				iterations: 1 - iterationStart
			});
		}
		return false;
	}
	return [
		highlightSteps,
		setHighlightDimRow,
		setHighlightDimCell
	];
}
//#endregion
//#region src/StkTable/useKeyboardArrowScroll.ts
/** 翻页按键 */
var ScrollCodes = {
	ArrowUp: "ArrowUp",
	ArrowRight: "ArrowRight",
	ArrowDown: "ArrowDown",
	ArrowLeft: "ArrowLeft",
	PageUp: "PageUp",
	PageDown: "PageDown",
	Home: "Home",
	End: "End"
};
/** 所有翻页按键数组 */
var ScrollCodesValues = Object.values(ScrollCodes);
/**
* 按下键盘箭头滚动。只有悬浮在表体上才能生效键盘。
*
* 在低版本浏览器中，虚拟滚动时，使用键盘滚动，等选中的行消失在视口外时，滚动会失效。
*/
function useKeyboardArrowScroll(targetElement, props, scrollTo, virtualScroll, virtualScrollX, tableHeaders, virtual_on, areaSelectionConfig) {
	/** 检测鼠标是否悬浮在表格体上 */
	let isMouseOver = false;
	watch(virtual_on, (val) => {
		removeListeners();
		if (val) addEventListeners();
	});
	onMounted(addEventListeners);
	onBeforeUnmount(removeListeners);
	function addEventListeners() {
		var _targetElement$value, _targetElement$value2, _targetElement$value3;
		window.addEventListener("keydown", handleKeydown);
		(_targetElement$value = targetElement.value) === null || _targetElement$value === void 0 || _targetElement$value.addEventListener("mouseenter", handleMouseEnter);
		(_targetElement$value2 = targetElement.value) === null || _targetElement$value2 === void 0 || _targetElement$value2.addEventListener("mouseleave", handleMouseLeave);
		(_targetElement$value3 = targetElement.value) === null || _targetElement$value3 === void 0 || _targetElement$value3.addEventListener("mousedown", handleMouseDown);
	}
	function removeListeners() {
		var _targetElement$value4, _targetElement$value5, _targetElement$value6;
		window.removeEventListener("keydown", handleKeydown);
		(_targetElement$value4 = targetElement.value) === null || _targetElement$value4 === void 0 || _targetElement$value4.removeEventListener("mouseenter", handleMouseEnter);
		(_targetElement$value5 = targetElement.value) === null || _targetElement$value5 === void 0 || _targetElement$value5.removeEventListener("mouseleave", handleMouseLeave);
		(_targetElement$value6 = targetElement.value) === null || _targetElement$value6 === void 0 || _targetElement$value6.removeEventListener("mousedown", handleMouseDown);
	}
	/** 键盘按下事件 */
	function handleKeydown(e) {
		if (!virtual_on.value) return;
		if (areaSelectionConfig.value.keyboard) return;
		const keyCode = e.code;
		if (!ScrollCodesValues.includes(keyCode)) return;
		if (!isTableEngaged()) return;
		e.preventDefault();
		const { scrollTop, rowHeight, containerHeight, scrollHeight } = virtualScroll.value;
		const { scrollLeft } = virtualScrollX.value;
		const { headless, headerRowHeight } = props;
		const headerHeight = headless ? 0 : tableHeaders.value.length * (headerRowHeight || rowHeight);
		/** 表体的page */
		const bodyPageSize = Math.floor((containerHeight - headerHeight) / rowHeight);
		if (keyCode === ScrollCodes.ArrowUp) scrollTo(scrollTop - rowHeight, null);
		else if (keyCode === ScrollCodes.ArrowRight) scrollTo(null, scrollLeft + 50);
		else if (keyCode === ScrollCodes.ArrowDown) scrollTo(scrollTop + rowHeight, null);
		else if (keyCode === ScrollCodes.ArrowLeft) scrollTo(null, scrollLeft - 50);
		else if (keyCode === ScrollCodes.PageUp) scrollTo(scrollTop - rowHeight * bodyPageSize + headerHeight, null);
		else if (keyCode === ScrollCodes.PageDown) scrollTo(scrollTop + rowHeight * bodyPageSize - headerHeight, null);
		else if (keyCode === ScrollCodes.Home) scrollTo(0, null);
		else if (keyCode === ScrollCodes.End) scrollTo(scrollHeight, null);
	}
	function handleMouseEnter() {
		isMouseOver = true;
	}
	/**
	* 键盘可访问性判定：焦点是否落在表格容器内部（含容器自身）。
	* 通过 document.activeElement 即时读取，无需额外 focus 监听与状态维护，
	* 也不会在容器外元素聚焦时误吞按键。
	*/
	function isTableEngaged() {
		if (isMouseOver) return true;
		const el = targetElement.value;
		if (!el) return false;
		const active = document.activeElement;
		return !!active && (active === el || el.contains(active));
	}
	function handleMouseLeave() {
		isMouseOver = false;
	}
	/**
	* 兜底。
	* 是否存在不触发mouseEnter的时候？
	*/
	function handleMouseDown() {
		if (!isMouseOver) isMouseOver = true;
	}
}
//#endregion
//#region src/StkTable/useMaxRowSpan.ts
function useMaxRowSpan(props, tableHeaderLast, rowKeyGen, dataSourceCopy) {
	/** max rowspan of each row */
	const maxRowSpan = /* @__PURE__ */ new Map();
	/** 全局最大 rowspan：用于限定滚动时跨界修正的扫描范围（O(maxSpan) 而非 O(startIndex)） */
	let maxRowSpanValue = 0;
	/**
	* Use dataSourceCopy and tableHeaderLast to calculate maxRowSpan
	* @link {maxRowSpan}
	*/
	function updateMaxRowSpan() {
		if (!props.virtual) {
			if (maxRowSpan.size) maxRowSpan.clear();
			maxRowSpanValue = 0;
			return;
		}
		maxRowSpan.clear();
		maxRowSpanValue = 0;
		const data = dataSourceCopy.value;
		const columns = tableHeaderLast.value;
		const columnsWithMerge = [];
		for (let i = 0; i < columns.length; i++) if (columns[i].mergeCells) columnsWithMerge.push({
			col: columns[i],
			index: i
		});
		if (!columnsWithMerge.length) return;
		const dataLength = data.length;
		const mergeColumnsLength = columnsWithMerge.length;
		for (let rowIndex = 0; rowIndex < dataLength; rowIndex++) {
			const row = data[rowIndex];
			let rowMax = 1;
			for (let colIndex = 0; colIndex < mergeColumnsLength; colIndex++) {
				const { col, index } = columnsWithMerge[colIndex];
				const { rowspan = 1 } = col.mergeCells({
					row,
					col,
					rowIndex,
					colIndex: index
				}) || {};
				if (rowspan > rowMax) rowMax = rowspan;
			}
			if (rowMax > 1) {
				const rowKey = rowKeyGen(row);
				if (rowMax > (maxRowSpan.get(rowKey) || 0)) maxRowSpan.set(rowKey, rowMax);
				if (rowMax > maxRowSpanValue) maxRowSpanValue = rowMax;
			}
		}
	}
	return [
		maxRowSpan,
		updateMaxRowSpan,
		() => maxRowSpanValue
	];
}
//#endregion
//#region src/StkTable/mergeCellsCache.ts
/** 无合并时的默认结果（只读共享，调用方均只解构读取） */
var DEFAULT_RESULT = {
	colspan: 1,
	rowspan: 1
};
/**
* 缓存键编码为数字：绝对行索引 * 0x10000 + 叶子列索引。
* 相比字符串键更省内存、查询更快（0x10000 = 65536，远超浏览器表格的实际列数）。
*/
var COL_INDEX_BASE = 65536;
/**
* mergeCells 结果缓存工厂。
*
* - 缓存键为「绝对行索引 + 叶子列索引」，所有 mergeCells 调用处
*   （hiddenCellMap 构建、virtual-x 可视列范围修正、视口上方占位计算、单元格渲染）共享，
*   同一单元格只调用一次用户回调；
* - 缓存可跨虚拟滚动帧复用（键为绝对索引，不随窗口滑动变化），
*   稳态滚动时仅新进入窗口的行会触发回调，只需在数据/列真正变化时 clear；
* - 条目额外保存行引用并在命中时校验同一性：即使数据被重排/替换（如排序后同一批行对象
*   顺序变化），也不会取到错行的旧结果，缓存清理时机不再影响正确性。
* - 注意：引用同一性校验无法感知行字段被原地修改（行引用不变）。
*   业务原地改行且 mergeCells 结果依赖该字段时，需调用 clear() 显式失效
*   （组件已暴露 clearMergeCellsCache 实例方法）。
*/
function createMergeCellsCache() {
	const cache = /* @__PURE__ */ new Map();
	/**
	* 获取（必要时计算并缓存）mergeCells 结果
	* @param row 行数据
	* @param col 列配置
	* @param rowIndex 绝对行索引
	* @param colIndex 叶子列索引
	*/
	function getMergeCellsResult(row, col, rowIndex, colIndex) {
		if (!col.mergeCells) return DEFAULT_RESULT;
		const cacheKey = rowIndex * COL_INDEX_BASE + colIndex;
		const cached = cache.get(cacheKey);
		if (cached && cached.row === row) return cached;
		let { colspan = 1, rowspan = 1 } = col.mergeCells({
			row,
			col,
			rowIndex,
			colIndex
		}) || {};
		colspan = colspan || 1;
		rowspan = rowspan || 1;
		const entry = {
			row,
			colspan,
			rowspan
		};
		cache.set(cacheKey, entry);
		return entry;
	}
	/** 清空缓存（数据/列变化时自动调用；行字段被原地修改时需显式调用以强制重算） */
	function clear() {
		cache.clear();
	}
	return {
		getMergeCellsResult,
		clear
	};
}
//#endregion
//#region src/StkTable/useMergeCells.ts
/** 视口上方占位单元格（共享常量；模板仅读取 __VT_PH__ 属性、key 使用列下标，可安全复用同一对象） */
var ABOVE_VIEWPORT_PH = { __VT_PH__: 1 };
function useMergeCells(hoverRowKey, activeRowKey, tableHeaderLast, rowKeyGen, colKeyGen, virtual_dataSourcePart, virtualScroll, virtualX_columnPart, dataSourceCopy, mergeCellsCache, canMergeEmptyRows, belowViewportRowCount) {
	const mergeMaps = computed(buildHiddenCellMap);
	const hiddenCellMap = computed(() => {
		var _mergeMaps$value;
		return ((_mergeMaps$value = mergeMaps.value) === null || _mergeMaps$value === void 0 ? void 0 : _mergeMaps$value.hiddenCellMap) ?? null;
	});
	const emptySet = /* @__PURE__ */ new Set();
	function getMergedCells(rowKey) {
		var _mergeMaps$value2;
		if (rowKey === null || rowKey === void 0) return emptySet;
		return ((_mergeMaps$value2 = mergeMaps.value) === null || _mergeMaps$value2 === void 0 ? void 0 : _mergeMaps$value2.hoverRowMap[rowKey]) ?? emptySet;
	}
	const hoverMergedCells = computed(() => getMergedCells(hoverRowKey.value));
	const activeMergedCells = computed(() => getMergedCells(activeRowKey.value));
	/** colKey → 表头列索引映射（表头或 colKey 方案变化时自动重建） */
	const colKeyToIndexMap = computed(() => {
		const headers = tableHeaderLast.value;
		const keyGen = colKeyGen.value;
		const map = /* @__PURE__ */ new Map();
		for (let i = 0; i < headers.length; i++) {
			const key = keyGen(headers[i]);
			if (!map.has(key)) map.set(key, i);
		}
		return map;
	});
	/** 空合并段列表（start 为绝对行索引）。禁止合并时返回共享空数组 */
	const EMPTY_BLOCKS = [];
	/** 空下方占位段列表。无下方合并行时返回共享空数组 */
	const EMPTY_SEGMENTS = [];
	/**
	* mergeCellsWrapper 返回值记忆化缓存（WeakMap<行对象, Map<colKey, 结果>>）。
	* 签名 = 绝对行索引 + 代际（wrapperCacheGen）：窗口/列/视口修正（上方空行段、
	* 下方占位段、viewportEndIndex、下方行数）任一变化即整体失效。
	*/
	const wrapperCache = /* @__PURE__ */ new WeakMap();
	/** 是否存在合并列（仅依赖列配置，跨滚动帧缓存，不随数据/滚动重算） */
	const hasMergeColumn = computed(() => tableHeaderLast.value.some((col) => !!col.mergeCells));
	/**
	* 视口上方连续「无 td」空行段（行数 >= 2 才成段；单行保留独立 tr）。
	* 空行判定与渲染保持一致：aboveViewportColumnMap 中列结果为空且非展开行。
	* 供模板合并渲染（StkTable aboveRenderParts）与 rowspan 属性修正共用。
	*/
	const aboveEmptyBlocks = computed(() => {
		if (!canMergeEmptyRows.value) return EMPTY_BLOCKS;
		const data = virtual_dataSourcePart.value;
		const { startIndex, viewportStartIndex } = virtualScroll.value;
		const aboveCount = Math.min(data.length, Math.max(0, viewportStartIndex - startIndex));
		if (aboveCount <= 0) return EMPTY_BLOCKS;
		const colMap = aboveViewportColumnMap.value;
		const isEmptyRow = (row) => {
			if (!row || row.__EXP_R__) return false;
			const cols = colMap.get(rowKeyGen(row));
			return cols !== void 0 && cols.length === 0;
		};
		const blocks = [];
		let runStart = -1;
		const flushRun = (endExclusive) => {
			if (endExclusive - runStart >= 2) blocks.push({
				start: startIndex + runStart,
				count: endExclusive - runStart
			});
			runStart = -1;
		};
		for (let i = 0; i < aboveCount; i++) {
			if (isEmptyRow(data[i])) {
				if (runStart < 0) runStart = i;
				continue;
			}
			if (runStart >= 0) flushRun(i);
		}
		if (runStart >= 0) flushRun(aboveCount);
		return blocks.length ? blocks : EMPTY_BLOCKS;
	});
	/**
	* 视口下方占位段：把 [viewportEndIndex+1, endIndex] 按跨界 rowspan 的
	* 去重结束行切分为多段，每段渲染一个占位 tr。
	*
	* 单个占位 tr 无法表达多个 rowspan 的不同逻辑结束位置（不规律合并下
	* 多个单元格会塌缩到同一 tr 底边，滚动时高度跳动）；按结束行切段后，
	* 每个单元格的修正 rowspan 恰好止于包含其逻辑结束行的段。
	* 超长 rowspan 场景只有一个结束行（= 区域末端），仍只产生 1 段，不增加 DOM。
	*/
	const belowPhSegments = computed(() => {
		const belowCount = belowViewportRowCount.value;
		if (belowCount <= 0) return EMPTY_SEGMENTS;
		const data = virtual_dataSourcePart.value;
		const { startIndex, viewportEndIndex, endIndex } = virtualScroll.value;
		const regionEnd = Math.min(endIndex, startIndex + data.length - 1);
		const columns = virtualX_columnPart.value;
		const endsSet = /* @__PURE__ */ new Set();
		const anchorRowEnd = Math.min(data.length - 1, viewportEndIndex - startIndex);
		for (let rowOffset = 0; rowOffset <= anchorRowEnd; rowOffset++) {
			const row = data[rowOffset];
			if (!row) continue;
			const absRowIndex = startIndex + rowOffset;
			for (let colIdx = 0; colIdx < columns.length; colIdx++) {
				const col = columns[colIdx];
				if (!col.mergeCells) continue;
				const leafIndex = col.__LF_S__ ?? colIdx;
				const { rowspan } = mergeCellsCache.getMergeCellsResult(row, col, absRowIndex, leafIndex);
				if (rowspan <= 1) continue;
				const spanEnd = absRowIndex + rowspan - 1;
				if (spanEnd > viewportEndIndex) endsSet.add(Math.min(spanEnd, regionEnd));
			}
		}
		if (!endsSet.size) return [{ count: belowCount }];
		const ends = Array.from(endsSet).sort((a, b) => a - b);
		const segments = [];
		let prev = viewportEndIndex;
		for (let i = 0; i < ends.length; i++) {
			const count = ends[i] - prev;
			if (count > 0) segments.push({ count });
			prev = ends[i];
		}
		if (regionEnd > prev) segments.push({ count: regionEnd - prev });
		return segments;
	});
	let wrapperCacheGen = 0;
	watch([
		virtual_dataSourcePart,
		tableHeaderLast,
		aboveEmptyBlocks,
		belowPhSegments,
		() => virtualScroll.value.viewportEndIndex,
		belowViewportRowCount
	], () => {
		wrapperCacheGen++;
	});
	/**
	* 数据/列真正变化时才清空 mergeCells 结果缓存。
	* 缓存键为绝对索引且命中时校验行引用同一性，滚动换窗（virtual_dataSourcePart 变化）
	* 无需清缓存——相邻帧高度重叠，复用缓存可避免对同一单元格重复调用用户回调。
	* 行字段被原地修改（引用不变）时不会触发本 watch，需由外部调用暴露的
	* clearMergeCellsCache 实例方法显式失效缓存并重算。
	*/
	watch([dataSourceCopy, tableHeaderLast], () => {
		mergeCellsCache.clear();
	}, { flush: "sync" });
	function buildHiddenCellMap() {
		if (!hasMergeColumn.value) return null;
		const hiddenCellMap = Object.create(null);
		const hoverRowMap = Object.create(null);
		const headers = tableHeaderLast.value;
		const keyGen = colKeyGen.value;
		const data = virtual_dataSourcePart.value;
		/**
		* 只遍历实际渲染的列：virtual-x 模式下即视列子集 + 固定列，
		* 非 virtual-x 时即 tableHeaderLast。
		* hiddenCellMap/hoverRowMap 只会被渲染出来的 td 消费（shouldHideCell、hover 高亮），
		* 未渲染列的合并无需计算；colspan 锚点列已被可视列范围修正保证包含在列表内。
		*/
		const columns = virtualX_columnPart.value;
		/**
		* mergeCells 入参与缓存键统一使用绝对行索引（不随虚拟窗口滑动变化）。
		* 此前这里使用切片内相对索引，而 aboveViewportColumnMap 使用绝对索引，
		* 二者共用 mergeCellsCache 时会发生键冲突，导致取到错误行的合并结果
		* （表现为滚动时视口上方合并单元格锚点丢失/闪烁）。
		*/
		const baseRowIndex = virtualScroll.value.startIndex;
		for (let rowIndex = 0; rowIndex < data.length; rowIndex++) {
			const row = data[rowIndex];
			if (!row) continue;
			const absRowIndex = baseRowIndex + rowIndex;
			for (let colIdx = 0; colIdx < columns.length; colIdx++) {
				const col = columns[colIdx];
				if (!col.mergeCells) continue;
				const leafIndex = col.__LF_S__ ?? colIdx;
				const { colspan, rowspan } = mergeCellsCache.getMergeCellsResult(row, col, absRowIndex, leafIndex);
				if (colspan === 1 && rowspan === 1) continue;
				const colKey = keyGen(col);
				const startIndex = colKeyToIndexMap.value.get(colKey);
				if (startIndex === void 0) continue;
				const endIndex = Math.min(startIndex + colspan, headers.length);
				const mergedCellKey = pureCellKeyGen(rowKeyGen(row), colKey);
				for (let i = rowIndex; i < rowIndex + rowspan; i++) {
					const targetRow = data[i];
					if (!targetRow) break;
					const rowKey = rowKeyGen(targetRow);
					(hoverRowMap[rowKey] ?? (hoverRowMap[rowKey] = /* @__PURE__ */ new Set())).add(mergedCellKey);
					const firstHidden = i === rowIndex ? startIndex + 1 : startIndex;
					if (firstHidden >= endIndex) continue;
					const hiddenSet = hiddenCellMap[rowKey] ?? (hiddenCellMap[rowKey] = /* @__PURE__ */ new Set());
					for (let c = firstHidden; c < endIndex; c++) hiddenSet.add(keyGen(headers[c]));
				}
			}
		}
		return {
			hiddenCellMap,
			hoverRowMap
		};
	}
	/**
	* calculate colspan and rowspan
	* @param row
	* @param col
	* @param rowIndex
	* @param colIndex
	* @returns
	*/
	function mergeCellsWrapper(row, col, rowIndex, colIndex) {
		if (!col.mergeCells) return;
		const absRowIndex = virtualScroll.value.startIndex + rowIndex;
		const colKey = colKeyGen.value(col);
		let rowCache = wrapperCache.get(row);
		if (!rowCache) {
			rowCache = /* @__PURE__ */ new Map();
			wrapperCache.set(row, rowCache);
		}
		const hit = rowCache.get(colKey);
		if (hit && hit.absRowIndex === absRowIndex && hit.gen === wrapperCacheGen) return hit.result;
		const { colspan, rowspan } = mergeCellsCache.getMergeCellsResult(row, col, absRowIndex, colIndex);
		const result = colspan === 1 && rowspan === 1 ? void 0 : {
			colspan,
			rowspan: adjustRowspanForMergedRows(absRowIndex, rowspan)
		};
		rowCache.set(colKey, {
			absRowIndex,
			gen: wrapperCacheGen,
			result
		});
		return result;
	}
	/**
	* 渲染用 rowspan 修正：合并占位 tr 代表 N 个逻辑行，但在 DOM 中只算 1 行，
	* 跨越它们的 rowspan 必须相应减少计数，否则浏览器会让单元格多跨 tr，
	* 挤入后续未合并的行（上方区域表现为视口内错位，下方区域表现为吞掉 offsetBottom 占位）。
	*
	* - 上方合并段：位于锚点行之后、视口顶部之前。must-render 的 rowspan 必然延伸到视口，
	*   因此锚点之后的每个段都完整位于该 span 的行范围内，每段扣减 (count - 1)。
	* - 下方合并段：span 越过 viewportEndIndex 时，下方区域按跨界 rowspan 的结束行切分为
	*   多个占位段（belowPhSegments），coveredRows 个逻辑行折叠为 segIdx 个占位 tr，
	*   扣减 (coveredRows - segIdx)，使单元格恰好止于包含其逻辑结束行的段边界。
	*
	* hiddenCellMap 等逻辑仍使用未修正的逻辑 rowspan，仅渲染属性需要修正。
	*/
	function adjustRowspanForMergedRows(absRowIndex, rowspan) {
		if (rowspan <= 1) return rowspan;
		let adjusted = rowspan;
		const spanEnd = absRowIndex + rowspan - 1;
		const blocks = aboveEmptyBlocks.value;
		for (let i = 0; i < blocks.length; i++) {
			const block = blocks[i];
			if (block.start > absRowIndex && block.start <= spanEnd) adjusted -= block.count - 1;
		}
		const belowCount = belowViewportRowCount.value;
		const { viewportEndIndex } = virtualScroll.value;
		if (belowCount > 0 && spanEnd > viewportEndIndex) {
			const regionEnd = viewportEndIndex + belowCount;
			const coveredRows = Math.min(spanEnd, regionEnd) - viewportEndIndex;
			adjusted -= coveredRows - getBelowSegmentIndex(spanEnd);
		}
		return adjusted > 0 ? adjusted : 1;
	}
	/**
	* spanEnd 落在下方区域第几个占位段（1 基）。
	* 各段按跨界 rowspan 的去重结束行切分，单元格止于包含其逻辑结束行的段，
	* 不同结束行的单元格因此止于不同的 tr，底边位置跨滚动帧保持稳定。
	*/
	function getBelowSegmentIndex(spanEnd) {
		const { viewportEndIndex } = virtualScroll.value;
		const segments = belowPhSegments.value;
		let acc = viewportEndIndex;
		for (let i = 0; i < segments.length; i++) {
			acc += segments[i].count;
			if (spanEnd <= acc) return i + 1;
		}
		return segments.length || 1;
	}
	/**
	* For rows above the viewport (startIndex .. viewportStartIndex-1), compute a modified
	* column list where non-must-render cells are replaced with placeholder entries.
	*
	* A cell is "must-render" if its rowspan crosses into the viewport:
	*   absRowIndex + rowspan > viewportStartIndex
	*
	* This computed reuses the shared mergeCellsCache so mergeCells callbacks are not called
	* twice for the same cell.
	*/
	const aboveViewportColumnMap = computed(() => {
		const map = /* @__PURE__ */ new Map();
		if (!canMergeEmptyRows.value) return map;
		const data = virtual_dataSourcePart.value;
		const { startIndex, viewportStartIndex } = virtualScroll.value;
		const aboveCount = viewportStartIndex - startIndex;
		if (aboveCount <= 0 || !data.length) return map;
		/**
		* 与视口行使用完全相同的列列表（virtual-x 模式下为可视列子集 + 固定列 + spacer，
		* 非 virtual-x 时即 tableHeaderLast），保证视口上方行与视口行的列位置对齐。
		*/
		const columns = virtualX_columnPart.value;
		/** Coverage grid: rowOffset -> Set of leafColIdx covered by rowspan from earlier rows */
		const coverage = /* @__PURE__ */ new Map();
		for (let rowOffset = 0; rowOffset < aboveCount; rowOffset++) {
			const absRowIndex = startIndex + rowOffset;
			const row = data[rowOffset];
			if (!row) continue;
			const rowCols = [];
			let hasMustRender = false;
			for (let i = 0; i < columns.length; i++) {
				var _coverage$get;
				const col = columns[i];
				if (col.__VT_C_SP__) {
					rowCols.push(col);
					continue;
				}
				const leafIndex = col.__LF_S__ ?? i;
				if ((_coverage$get = coverage.get(rowOffset)) === null || _coverage$get === void 0 ? void 0 : _coverage$get.has(leafIndex)) continue;
				const { rowspan, colspan } = mergeCellsCache.getMergeCellsResult(row, col, absRowIndex, leafIndex);
				const mustRender = absRowIndex + rowspan > viewportStartIndex;
				/**
				* 仅当合并单元格自身真实渲染（跨入视口）时，才标记其对下方行的覆盖。
				* 未跨入视口的 rowspan 不会渲染（锚点行被占位/空行替代），被其覆盖的位置
				* 实际上没有单元格占用，下方行必须保留自己的占位，否则后续单元格会整体错位。
				*/
				if (mustRender && rowspan > 1) for (let r = 1; r < rowspan; r++) {
					const futureOffset = rowOffset + r;
					if (futureOffset >= aboveCount) break;
					if (!coverage.has(futureOffset)) coverage.set(futureOffset, /* @__PURE__ */ new Set());
					for (let c = 0; c < colspan; c++) coverage.get(futureOffset).add(leafIndex + c);
				}
				if (mustRender) {
					rowCols.push(col);
					hasMustRender = true;
				} else
 /**
				* 占位逐列单独生成（colspan=1），不把多列合并成一个占位 td：
				* 被占位的列状态并不相同——有的列是普通单元格，有的列是从上方 rowspan
				* 继承的覆盖位。合并占位会破坏与视口行一致的“每列一个单元格”结构，
				* 导致表格 auto layout 下列宽随滚动不断变化（抖动/闪烁）。
				*/
				for (let c = 0; c < colspan; c++) rowCols.push(ABOVE_VIEWPORT_PH);
				i += colspan - 1;
			}
			if (!hasMustRender) rowCols.length = 0;
			map.set(rowKeyGen(row), rowCols);
		}
		return map;
	});
	return [
		hiddenCellMap,
		mergeCellsWrapper,
		hoverMergedCells,
		activeMergedCells,
		aboveViewportColumnMap,
		aboveEmptyBlocks,
		belowPhSegments
	];
}
//#endregion
//#region src/StkTable/useRowExpand.ts
function useRowExpand(emits, dataSourceCopy, rowKeyGen, onDataSourceChange, runFlip = runFlipDirect) {
	const expandedKey = "__EXP__";
	function isExpanded(row, col) {
		return (row === null || row === void 0 ? void 0 : row[expandedKey]) === col ? !(row === null || row === void 0 ? void 0 : row[expandedKey]) : true;
	}
	/** click expended icon to toggle expand row */
	function toggleExpandRow(row, col) {
		setRowExpand(row, isExpanded(row, col), { col });
	}
	/**
	*
	* @param rowKeyOrRow rowKey or row
	* @param expand expand or collapse, if set null, toggle expand
	* @param data { col?: StkTableColumn<DT> }
	* @param data.silent if set true, not emit `toggle-row-expand`, default:false
	*/
	function setRowExpand(rowKeyOrRow, expand, data) {
		let rowKey;
		if (typeof rowKeyOrRow === "string" || typeof rowKeyOrRow === "number") rowKey = rowKeyOrRow;
		else rowKey = rowKeyGen(rowKeyOrRow);
		const tempData = dataSourceCopy.value.slice();
		const index = tempData.findIndex((it) => rowKeyGen(it) === rowKey);
		if (index === -1) {
			console.warn("expandRow failed.rowKey:", rowKey);
			return;
		}
		for (let i = index + 1; i < tempData.length; i++) {
			const rowKey = tempData[i].__R_K__;
			if (rowKey === null || rowKey === void 0 ? void 0 : rowKey.startsWith("expanded-")) {
				tempData.splice(i, 1);
				i--;
			} else break;
		}
		const row = tempData[index];
		const col = data === null || data === void 0 ? void 0 : data.col;
		if (expand == null) expand = isExpanded(row, col);
		runFlip("rowExpand", () => {
			if (expand) {
				const newExpandRow = {
					__R_K__: EXPANDED_ROW_KEY_PREFIX + rowKey,
					__EXP_R__: row,
					__EXP_C__: col
				};
				tempData.splice(index + 1, 0, newExpandRow);
			}
			if (row) row[expandedKey] = expand ? col : void 0;
			dataSourceCopy.value = tempData;
			onDataSourceChange();
			if (!(data === null || data === void 0 ? void 0 : data.silent)) emits("toggle-row-expand", {
				expanded: Boolean(expand),
				row,
				col
			});
		});
	}
	return [toggleExpandRow, setRowExpand];
}
//#endregion
//#region src/StkTable/useScrollbar.ts
/** Detect if the primary pointer is a touch device (mobile/tablet). */
function isTouchPrimaryDevice() {
	if (typeof window === "undefined") return false;
	return window.matchMedia("(hover: none) and (pointer: coarse)").matches;
}
/**
* 自定义滚动条hooks
* @param containerRef 滚动容器的ref
* @param options 滚动条配置选项
* @returns 滚动条相关状态和方法
*/
function useScrollbar(props, containerRef, virtualScroll, virtualScrollX, updateVirtualScrollY, scrollbarOptions, isExperimentalScrollY, updateVirtualScrollX) {
	const showScrollbar = ref({
		x: false,
		y: false
	});
	const scrollbar = ref({
		h: 0,
		w: 0,
		t: 0,
		l: 0
	});
	const nativeX = ref();
	const nativeY = ref();
	const nativeRange = ref({
		x: 0,
		y: 0,
		height: 0,
		verticalSize: 0,
		horizontalSize: 0
	});
	let nativeSize;
	const nativeOffsets = /* @__PURE__ */ new WeakMap();
	let nativeRefreshQueued = false;
	function measureNativeSize(container) {
		const probe = container.ownerDocument.createElement("div");
		probe.style.cssText = "position:absolute;visibility:hidden;box-sizing:content-box;width:100px;height:100px;overflow:scroll;";
		container.appendChild(probe);
		const size = {
			verticalSize: probe.offsetWidth - probe.clientWidth,
			horizontalSize: probe.offsetHeight - probe.clientHeight
		};
		probe.remove();
		return size;
	}
	function refreshNativeRange() {
		nativeRefreshQueued = false;
		const el = containerRef.value;
		if (!el || !scrollbarOptions.value.enabled || scrollbarOptions.value.mode !== "native-proxy") return;
		const { scrollWidth, clientWidth, clientHeight } = el;
		const scrollHeight = isExperimentalScrollY.value ? virtualScroll.value.scrollHeight : el.scrollHeight;
		const x = Math.max(0, scrollWidth - clientWidth);
		const y = Math.max(0, scrollHeight - clientHeight);
		const size = nativeSize ?? (nativeSize = measureNativeSize(el));
		const current = nativeRange.value;
		if (x !== current.x || y !== current.y || clientHeight !== current.height || size.verticalSize !== current.verticalSize || size.horizontalSize !== current.horizontalSize) nativeRange.value = {
			x,
			y,
			height: clientHeight,
			...size
		};
		else syncNativeScrollbars();
	}
	function syncNativeScrollbars() {
		const container = containerRef.value;
		if (!container) return;
		const x = nativeX.value;
		const y = nativeY.value;
		const top = isExperimentalScrollY.value ? virtualScroll.value.scrollTop : container.scrollTop;
		if (x && Math.abs(x.scrollLeft - container.scrollLeft) > .5) {
			x.scrollLeft = container.scrollLeft;
			nativeOffsets.set(x, x.scrollLeft);
		}
		if (y && Math.abs(y.scrollTop - top) > .5) {
			y.scrollTop = top;
			nativeOffsets.set(y, y.scrollTop);
		}
	}
	function onNativeScrollbarScroll(e, axis) {
		const proxy = e.currentTarget;
		const offset = axis === "x" ? proxy.scrollLeft : proxy.scrollTop;
		const lastSync = nativeOffsets.get(proxy);
		nativeOffsets.delete(proxy);
		if (offset === lastSync) return;
		const container = containerRef.value;
		if (axis === "x") {
			updateVirtualScrollX(offset);
			container.scrollLeft = offset;
		} else if (isExperimentalScrollY.value) rafUpdateVirtualScrollY(offset);
		else {
			updateVirtualScrollY(offset);
			container.scrollTop = offset;
		}
	}
	watch([
		nativeX,
		nativeY,
		nativeRange
	], syncNativeScrollbars, { flush: "post" });
	let isDraggingVertical = false;
	let isDraggingHorizontal = false;
	let dragStartY = 0;
	let dragStartX = 0;
	/**
	* 拖拽起始时拇指位置的浮点锚点。
	* thumb 以像素 1:1 跟随指针（锚点 + 指针位移），内容位置则按「拇指在轨道上的比例 × 实时总高」推导。
	* 这样 autoRowHeight 下拖拽期间总高变化时：拇指不漂移，且拖到轨道底部时比例恰为 1，
	* 一次拖拽即可到达内容底部（不会像冻结像素映射那样被起始总高卡住）。
	* 用浮点而非取整后的 scrollbar.t，避免比例换算把取整误差放大成内容偏移。
	*/
	let dragStartThumbT = 0;
	let dragStartThumbL = 0;
	/** 最近一次指针位置：松手时用它 + 最新几何再映射一次（touchend 的 touches 为空，不能依赖事件坐标） */
	let lastClientY = 0;
	let lastClientX = 0;
	let resizeObserver = null;
	let currentDragHandler;
	let isMobileDevice = false;
	const throttledUpdateScrollbar = throttle(() => {
		nativeSize = void 0;
		updateCustomScrollbar();
	}, 200);
	const rafUpdateVirtualScrollY = rafThrottle((scrollTop) => {
		updateVirtualScrollY(scrollTop);
		updateCustomScrollbar();
	});
	function observeScrollbarSize() {
		resizeObserver === null || resizeObserver === void 0 || resizeObserver.disconnect();
		if (scrollbarOptions.value.enabled && !isMobileDevice && containerRef.value) {
			resizeObserver ?? (resizeObserver = new ResizeObserver(throttledUpdateScrollbar));
			resizeObserver.observe(containerRef.value);
		}
		nextTick(updateCustomScrollbar);
	}
	onMounted(() => {
		isMobileDevice = isTouchPrimaryDevice();
		observeScrollbarSize();
	});
	watch(() => scrollbarOptions.value.enabled, observeScrollbarSize);
	watch(() => {
		const { enabled, mode } = scrollbarOptions.value;
		if (!enabled || mode !== "native-proxy") return mode;
		const { scrollHeight, containerHeight } = virtualScroll.value;
		const { scrollWidth, containerWidth } = virtualScrollX.value;
		return `${scrollHeight}:${containerHeight}:${scrollWidth}:${containerWidth}`;
	}, updateCustomScrollbar, { flush: "post" });
	onBeforeUnmount(() => {
		isDraggingVertical = false;
		isDraggingHorizontal = false;
		onDragEnd();
		resizeObserver === null || resizeObserver === void 0 || resizeObserver.disconnect();
		resizeObserver = null;
	});
	function updateCustomScrollbar() {
		if (!scrollbarOptions.value.enabled || isMobileDevice) return;
		if (scrollbarOptions.value.mode === "native-proxy") {
			if (nativeRefreshQueued) return;
			nativeRefreshQueued = true;
			nextTick(refreshNativeRange);
			return;
		}
		const { scrollHeight, scrollTop, containerHeight } = virtualScroll.value;
		const { scrollWidth, scrollLeft, containerWidth } = virtualScrollX.value;
		const needVertical = scrollHeight > containerHeight;
		const needHorizontal = scrollWidth > containerWidth;
		const currentShow = showScrollbar.value;
		if (currentShow.x !== needHorizontal || currentShow.y !== needVertical) showScrollbar.value = {
			x: needHorizontal,
			y: needVertical
		};
		if (needVertical) {
			const ratio = containerHeight / scrollHeight;
			scrollbar.value.h = Math.max(scrollbarOptions.value.minHeight, ratio * containerHeight);
			if (!isDraggingVertical) scrollbar.value.t = Math.round(scrollTop / (scrollHeight - containerHeight) * (containerHeight - scrollbar.value.h));
		}
		if (needHorizontal) {
			const ratio = containerWidth / scrollWidth;
			scrollbar.value.w = Math.max(scrollbarOptions.value.minWidth, ratio * containerWidth);
			if (!isDraggingHorizontal) scrollbar.value.l = Math.round(scrollLeft / (scrollWidth - containerWidth) * (containerWidth - scrollbar.value.w));
		}
	}
	function onVerticalScrollbarMouseDown(e) {
		if (e instanceof MouseEvent) e.preventDefault();
		isDraggingVertical = true;
		const { scrollTop, scrollHeight, containerHeight } = virtualScroll.value;
		dragStartY = e instanceof MouseEvent ? e.clientY : e.touches[0].clientY;
		const scrollRange = Math.max(0, scrollHeight - containerHeight);
		const trackRange = Math.max(1, containerHeight - scrollbar.value.h);
		dragStartThumbT = scrollRange > 0 ? scrollTop / scrollRange * trackRange : 0;
		addDragListeners(onVerticalDrag);
	}
	function onHorizontalScrollbarMouseDown(e) {
		if (e instanceof MouseEvent) e.preventDefault();
		isDraggingHorizontal = true;
		const { scrollLeft, scrollWidth, containerWidth } = virtualScrollX.value;
		dragStartX = e instanceof MouseEvent ? e.clientX : e.touches[0].clientX;
		const scrollRange = Math.max(0, scrollWidth - containerWidth);
		const trackRange = Math.max(1, containerWidth - scrollbar.value.w);
		dragStartThumbL = scrollRange > 0 ? scrollLeft / scrollRange * trackRange : 0;
		addDragListeners(onHorizontalDrag);
	}
	function addDragListeners(dragHandler) {
		removeCurrentDragHandlerListeners();
		currentDragHandler = dragHandler;
		document.addEventListener("mousemove", dragHandler);
		document.addEventListener("mouseup", onDragEnd);
		document.addEventListener("touchmove", dragHandler, { passive: false });
		document.addEventListener("touchend", onDragEnd);
	}
	function onVerticalDrag(e) {
		if (!isDraggingVertical) return;
		e.preventDefault();
		applyVerticalDrag(e instanceof MouseEvent ? e.clientY : e.touches[0].clientY);
	}
	/**
	* 应用纵向拖拽映射
	* @param clientY 指针 Y
	* @param sync 松手时同步更新实验模式的虚拟滚动（rAF 排队可能导致松手后 thumb 用旧位置重算）
	*/
	function applyVerticalDrag(clientY, sync = false) {
		lastClientY = clientY;
		const deltaY = clientY - dragStartY;
		const { scrollHeight, containerHeight } = virtualScroll.value;
		const scrollRange = Math.max(0, scrollHeight - containerHeight);
		const trackRange = Math.max(1, containerHeight - scrollbar.value.h);
		const thumbT = Math.min(trackRange, Math.max(0, dragStartThumbT + deltaY));
		scrollbar.value.t = Math.round(thumbT);
		const top = scrollRange > 0 ? Math.min(scrollRange, thumbT / trackRange * scrollRange) : 0;
		if (isExperimentalScrollY.value) if (sync) updateVirtualScrollY(top);
		else rafUpdateVirtualScrollY(top);
		else if (containerRef.value) containerRef.value.scrollTop = top;
	}
	function onHorizontalDrag(e) {
		if (!isDraggingHorizontal) return;
		e.preventDefault();
		applyHorizontalDrag(e instanceof MouseEvent ? e.clientX : e.touches[0].clientX);
	}
	function applyHorizontalDrag(clientX) {
		lastClientX = clientX;
		const deltaX = clientX - dragStartX;
		const { scrollWidth, containerWidth } = virtualScrollX.value;
		const scrollRange = Math.max(0, scrollWidth - containerWidth);
		const trackRange = Math.max(1, containerWidth - scrollbar.value.w);
		const thumbL = Math.min(trackRange, Math.max(0, dragStartThumbL + deltaX));
		scrollbar.value.l = Math.round(thumbL);
		const left = scrollRange > 0 ? Math.min(scrollRange, thumbL / trackRange * scrollRange) : 0;
		if (containerRef.value) containerRef.value.scrollLeft = left;
	}
	function onDragEnd() {
		const wasVertical = isDraggingVertical;
		const wasHorizontal = isDraggingHorizontal;
		isDraggingVertical = false;
		isDraggingHorizontal = false;
		removeCurrentDragHandlerListeners();
		document.removeEventListener("mouseup", onDragEnd);
		document.removeEventListener("touchend", onDragEnd);
		if (wasVertical) applyVerticalDrag(lastClientY, true);
		else if (wasHorizontal) applyHorizontalDrag(lastClientX);
		if (!isExperimentalScrollY.value && containerRef.value) {
			virtualScroll.value.scrollTop = containerRef.value.scrollTop;
			virtualScrollX.value.scrollLeft = containerRef.value.scrollLeft;
		}
		updateCustomScrollbar();
	}
	function removeCurrentDragHandlerListeners() {
		if (currentDragHandler) {
			document.removeEventListener("mousemove", currentDragHandler);
			document.removeEventListener("touchmove", currentDragHandler);
			currentDragHandler = void 0;
		}
	}
	return [
		scrollbar,
		showScrollbar,
		onVerticalScrollbarMouseDown,
		onHorizontalScrollbarMouseDown,
		updateCustomScrollbar,
		nativeX,
		nativeY,
		nativeRange,
		onNativeScrollbarScroll
	];
}
//#endregion
//#region src/StkTable/useScrollRowByRow.ts
function useScrollRowByRow(props, tableContainerRef, onDragStart, onDragEnd) {
	const isDragScroll = ref(false);
	let releaseTimer;
	const onlyDragScroll = computed(() => props.scrollRowByRow === "scrollbar");
	/** is ScrollRowByRow active */
	const isSRBRActive = computed(() => {
		if (onlyDragScroll.value) return isDragScroll.value;
		return props.scrollRowByRow;
	});
	watch(onlyDragScroll, (v) => {
		if (v) addEventListener();
		else removeEventListener();
	});
	onMounted(() => {
		addEventListener();
	});
	onUnmounted(() => {
		removeEventListener();
	});
	function addEventListener() {
		var _tableContainerRef$va;
		if (!onlyDragScroll.value) return;
		(_tableContainerRef$va = tableContainerRef.value) === null || _tableContainerRef$va === void 0 || _tableContainerRef$va.addEventListener("mousedown", handleMouseDown);
	}
	function removeEventListener() {
		var _tableContainerRef$va2;
		(_tableContainerRef$va2 = tableContainerRef.value) === null || _tableContainerRef$va2 === void 0 || _tableContainerRef$va2.removeEventListener("mousedown", handleMouseDown);
		window.removeEventListener("mouseup", handleMouseUp, true);
		window.clearTimeout(releaseTimer);
		isDragScroll.value = false;
	}
	function handleMouseDown(e) {
		const container = tableContainerRef.value;
		if (!container || e.target !== container || e.button !== 0) return;
		if (e.clientY >= container.getBoundingClientRect().top + container.clientTop + container.clientHeight) return;
		window.clearTimeout(releaseTimer);
		onDragStart(container);
		isDragScroll.value = true;
		window.addEventListener("mouseup", handleMouseUp, {
			capture: true,
			once: true
		});
	}
	function handleMouseUp() {
		releaseTimer = window.setTimeout(() => {
			const container = tableContainerRef.value;
			if (container) onDragEnd(container);
			isDragScroll.value = false;
		}, 300);
	}
	return [isSRBRActive];
}
//#endregion
//#region src/StkTable/useSorter.ts
/**
* 排序切换顺序
* 循环顺序：null → desc → asc → null → ...
*/
var SORT_SWITCH_ORDER = [
	null,
	"desc",
	"asc"
];
/**
* 排序 Hook
* 管理表格排序状态和相关操作
* @param props 表格 props
* @param colKeyGen 列 key 生成函数 
* @param tableHeaderLast 表头最后一行（叶子节点）
* @param dataSourceCopy 数据源副本 ref
* @param initDataSource 初始化数据源函数
* @param emits 事件发射函数
* @param onDataSourceChange 数据源变化后的刷新回调（重算虚拟滚动等，见 #80）
* @returns 排序相关状态和方法
*/
function useSorter(props, emits, colKeyGen, tableHeaderLast, dataSourceCopy, initDataSource, onDataSourceChange) {
	/** 多列排序状态数组 */
	const sortStates = ref([]);
	/** 是否启用多列排序 */
	const isMultiSort = computed(() => props.sortConfig.multiSort ?? false);
	/** 多列排序限制 */
	const multiSortLimit = computed(() => props.sortConfig.multiSortLimit ?? 3);
	/** 对外暴露：当前排序的列 key（只读计算属性） */
	const sortCol = computed(() => {
		var _sortStates$value$;
		return (_sortStates$value$ = sortStates.value[0]) === null || _sortStates$value$ === void 0 ? void 0 : _sortStates$value$.dataIndex;
	});
	/**
	* 获取列的排序状态
	*/
	function getColumnSortState(colKey) {
		return sortStates.value[getSortStateIndex(colKey)];
	}
	/**
	* 获取列的排序状态索引
	*/
	function getSortStateIndex(colKey) {
		return sortStates.value.findIndex((s) => s.key === colKey || s.dataIndex === colKey);
	}
	function getTableCol(state) {
		return tableHeaderLast.value.find((c) => state.key && colKeyGen.value(c) === state.key || c.dataIndex === state.dataIndex);
	}
	/**
	* 获取排序列信息
	*/
	function getSortColumns() {
		return sortStates.value.map((s) => ({
			key: s.key || s.dataIndex,
			order: s.order
		}));
	}
	/**
	* 添加或更新排序状态到 sortStates
	* @param newState 新的排序状态
	* @param mode '1' - 追加模式（多列排序），0 - 替换模式（单列排序）
	*/
	function addOrUpdateSortState(newState, mode) {
		const existingIndex = getSortStateIndex(newState.key || newState.dataIndex);
		if (existingIndex >= 0) sortStates.value.splice(existingIndex, 1);
		if (mode && isMultiSort.value) {
			if (sortStates.value.length >= multiSortLimit.value) sortStates.value.pop();
			sortStates.value.unshift(newState);
		} else sortStates.value = [newState];
	}
	/**
	* 更新排序状态（点击表头时调用）
	*/
	function updateSortState(col, sortConfig) {
		const colKey = colKeyGen.value(col);
		const existingIndex = getSortStateIndex(colKey);
		let newOrder;
		const defaultSort = sortConfig.defaultSort;
		if (existingIndex >= 0) {
			const currentOrder = sortStates.value[existingIndex].order;
			if (currentOrder && defaultSort && (defaultSort.key === colKey || defaultSort.dataIndex === col.dataIndex)) {
				const defaultSwitchOrder = SORT_SWITCH_ORDER.filter((order) => order !== null);
				newOrder = defaultSwitchOrder[(defaultSwitchOrder.indexOf(currentOrder) + 1) % defaultSwitchOrder.length];
			} else newOrder = SORT_SWITCH_ORDER[(SORT_SWITCH_ORDER.indexOf(currentOrder) + 1) % 3];
			if (newOrder) addOrUpdateSortState({
				...sortStates.value[existingIndex],
				order: newOrder
			}, 1);
			else {
				sortStates.value.splice(existingIndex, 1);
				if (defaultSort === null || defaultSort === void 0 ? void 0 : defaultSort.order) {
					const { key, sortField, sortType } = getTableCol(defaultSort) || {};
					addOrUpdateSortState({
						key,
						sortField,
						sortType,
						...defaultSort
					}, 1);
				}
			}
		} else {
			newOrder = SORT_SWITCH_ORDER[1];
			addOrUpdateSortState({
				key: colKey,
				dataIndex: col.dataIndex,
				sortField: col.sortField,
				sortType: col.sortType,
				order: newOrder
			}, 1);
		}
		return newOrder;
	}
	/**
	* 对数据源执行排序
	* tableSort 内部会根据 sortChildren 配置自动处理树形递归排序
	*/
	function sortData(dataSource) {
		if (!sortStates.value.length) return dataSource;
		const sortConfig = {
			...DEFAULT_SORT_CONFIG,
			...props.sortConfig
		};
		let result = dataSource.slice();
		for (let i = sortStates.value.length - 1; i >= 0; i--) {
			const state = sortStates.value[i];
			const col = getTableCol(state);
			if (col && state.order) {
				const colSortConfig = {
					...sortConfig,
					...col.sortConfig
				};
				result = tableSort(col, state.order, result, colSortConfig);
			}
		}
		return result;
	}
	/**
	* 表头点击排序
	*/
	function onColumnSort(col) {
		if (!col) {
			console.warn("onColumnSort: not found col:", col);
			return;
		}
		if (!col.sorter) return;
		const sortConfig = {
			...DEFAULT_SORT_CONFIG,
			...props.sortConfig,
			...col.sortConfig
		};
		const order = updateSortState(col, sortConfig);
		if (!props.sortRemote) {
			initDataSource();
			onDataSourceChange();
		}
		emits("sort-change", col, order, toRaw(dataSourceCopy.value), sortConfig);
	}
	/**
	* 设置表头排序状态
	*/
	function setSorter(colKey, order, option = {}) {
		var _dataSourceCopy$value;
		const newOption = {
			silent: true,
			sortOption: null,
			sort: true,
			append: false,
			...option
		};
		const colKeyGenValue = colKeyGen.value;
		let column;
		if (order) {
			column = newOption.sortOption || tableHeaderLast.value.find((it) => colKeyGenValue(it) === colKey);
			if (column) addOrUpdateSortState({
				key: colKey,
				dataIndex: column.dataIndex,
				sortField: column.sortField,
				sortType: column.sortType,
				order
			}, newOption.append && isMultiSort.value ? 1 : 0);
		} else sortStates.value = [];
		if (newOption.sort && ((_dataSourceCopy$value = dataSourceCopy.value) === null || _dataSourceCopy$value === void 0 ? void 0 : _dataSourceCopy$value.length)) {
			if (!props.sortRemote || newOption.force) {
				initDataSource(props.dataSource, { forceSort: newOption.force });
				onDataSourceChange();
			}
		}
		if (!newOption.silent) {
			if (!column) column = newOption.sortOption || tableHeaderLast.value.find((it) => colKeyGenValue(it) === colKey);
			if (column) emits("sort-change", column, order, toRaw(dataSourceCopy.value), props.sortConfig);
			else console.warn("Can not find column by key:", colKey);
		}
		return dataSourceCopy.value;
	}
	/**
	* 重置排序器
	*/
	function resetSorter() {
		sortStates.value = [];
		initDataSource();
		onDataSourceChange();
	}
	/**
	* 处理默认排序
	*/
	function dealDefaultSorter() {
		if (!props.sortConfig.defaultSort) return;
		const { key, dataIndex, order, silent } = {
			silent: true,
			...props.sortConfig.defaultSort
		};
		setSorter(key || dataIndex, order, {
			force: false,
			silent
		});
	}
	return [
		sortStates,
		sortCol,
		onColumnSort,
		setSorter,
		resetSorter,
		getSortColumns,
		dealDefaultSorter,
		getColumnSortState,
		sortData
	];
}
//#endregion
//#region src/StkTable/useTableColumns.ts
/**
* Table Columns Processing Hook
* Handles multi-level header processing and column flattening
*
* 核心职责：
* - 将用户传入的 `columns`（可能含 children 多级表头）摊平为「按层级划分」的二维数组 `tableHeaders`，
*   每层是同一行的 th 集合；同时生成 `tableHeadersForCalc`（复制 rowSpan 位置）用于固定列计算。
* - 为每个列补充私有元数据（@private 字段）：
*   - __P__    父列引用（双向链表）
*   - __LF_S__ / __LF_E__  该列在叶子列中的起止索引，用于多级表头横向虚拟滚动
*   - __W__    计算宽度（子列累加 / 叶子列取配置宽度）
*   - __R_SP__ / __C_SP__  th 的 rowSpan / colSpan
* - 在 relative 模式（isRelativeMode）下，固定列不再用 sticky，而是重排到左右两侧。
* - 叶子列宽度是 X 轴虚拟滚动的依据（getColWidth）。
*/
function useTableColumns(virtualX, isRelativeMode) {
	/**
	* 表头.内容是 props.columns 的引用集合
	* @eg
	* ```js
	* [
	*      [{dataIndex:'id',...}], // 第0行列配置
	*      [], // 第一行列配置
	*      //...
	* ]
	* ```
	*/
	const tableHeaders = shallowRef([]);
	/**
	* 用于计算多级表头的tableHeaders。模拟rowSpan 位置的辅助数组。用于计算固定列。
	*/
	const tableHeadersForCalc = shallowRef([]);
	/**
	* 处理多级表头
	* @param columns 原始列配置
	*/
	function dealColumns(columns) {
		const tableHeadersTemp = [];
		const tableHeadersForCalcTemp = [];
		let copyColumn = columns;
		if (isRelativeMode.value) {
			const leftCol = [];
			const centerCol = [];
			const rightCol = [];
			for (let i = 0, len = copyColumn.length; i < len; i++) {
				const col = copyColumn[i];
				if (col.fixed === "left") leftCol.push(col);
				else if (col.fixed === "right") rightCol.push(col);
				else centerCol.push(col);
			}
			copyColumn = leftCol.concat(centerCol).concat(rightCol);
		}
		const maxDeep = howDeepTheHeader(copyColumn);
		for (let i = 0; i <= maxDeep; i++) {
			tableHeadersTemp[i] = [];
			tableHeadersForCalcTemp[i] = [];
		}
		/** 叶子列索引计数器，用于标注每个列在 tableHeaderLast 中的叶子范围 */
		let leafIndex = 0;
		/**
		* flat columns
		* @param arr
		* @param depth 深度
		* @param parent 父节点引用，用于构建双向链表。
		*/
		function flat(arr, parent, depth = 0) {
			/** 所有子节点数量 */
			let allChildrenLen = 0;
			let allChildrenWidthSum = 0;
			for (let i = 0, len = arr.length; i < len; i++) {
				const col = arr[i];
				if (col.hidden) continue;
				col.__P__ = parent;
				col.__LF_S__ = leafIndex;
				/** 一列中的子节点数量 */
				let colChildrenLen = 1;
				/** 多级表头的父节点宽度，通过叶子节点宽度计算得到 */
				let colWidth = 0;
				if (col.children) {
					const [len, widthSum] = flat(col.children, col, depth + 1);
					colChildrenLen = len;
					colWidth = widthSum;
					tableHeadersForCalcTemp[depth].push(col);
				} else {
					colWidth = getColWidth(col);
					leafIndex++;
					for (let j = depth; j <= maxDeep; j++) tableHeadersForCalcTemp[j].push(col);
				}
				col.__LF_E__ = leafIndex;
				col.__W__ = colWidth;
				tableHeadersTemp[depth].push(col);
				const rowSpan = col.children ? 1 : maxDeep - depth + 1;
				const colSpan = colChildrenLen;
				if (rowSpan > 1) col.__R_SP__ = rowSpan;
				if (colSpan > 1) col.__C_SP__ = colSpan;
				allChildrenLen += colChildrenLen;
				allChildrenWidthSum += colWidth;
			}
			return [allChildrenLen, allChildrenWidthSum];
		}
		flat(copyColumn, null);
		tableHeaders.value = tableHeadersTemp;
		tableHeadersForCalc.value = tableHeadersForCalcTemp;
	}
	return [
		tableHeaders,
		tableHeadersForCalc,
		dealColumns
	];
}
//#endregion
//#region src/StkTable/utils/dragGhost.ts
var DRAG_GHOST_CLASS = "stk-drag-ghost";
/** 表格根节点盒子与视口的交集：未限高的表格盒子即全高，需再按视口裁剪 */
function getVisibleRect(root) {
	const view = root.getBoundingClientRect();
	return {
		top: Math.max(view.top, 0),
		bottom: Math.min(view.bottom, document.documentElement.clientHeight || view.bottom),
		left: Math.max(view.left, 0),
		right: Math.min(view.right, document.documentElement.clientWidth || view.right)
	};
}
function isRectVisible(rect, clip) {
	return rect.bottom > clip.top && rect.top < clip.bottom && rect.right > clip.left && rect.left < clip.right;
}
/**
* 以给定单元格的可见部分拼一个离屏拖拽影像，返回影像元素及其左上角与尺寸。
* 单元格没有单一元素可交给 setDragImage（行/列都不是一个盒子），故按实测位置拼装；
* 影像挂在表格根节点内，使单元格样式与主题变量在克隆体上生效，调用方需在拖动结束时移除。
*/
function createDragGhost(cells, root) {
	if (!cells.length) return;
	const measured = cells.map((el) => {
		const computed = getComputedStyle(el);
		return {
			el,
			rect: el.getBoundingClientRect(),
			backgroundColor: computed.backgroundColor,
			color: computed.color
		};
	});
	const left = Math.min(...measured.map((m) => m.rect.left));
	const top = Math.min(...measured.map((m) => m.rect.top));
	const width = Math.max(...measured.map((m) => m.rect.right)) - left;
	const height = Math.max(...measured.map((m) => m.rect.bottom)) - top;
	if (width <= 0 || height <= 0) return;
	const ghost = document.createElement("div");
	ghost.className = DRAG_GHOST_CLASS;
	ghost.style.cssText = `position:fixed;left:-10000px;top:0;width:${width}px;height:${height}px;pointer-events:none;`;
	for (const { el, rect, backgroundColor, color } of measured) {
		const clone = el.cloneNode(true);
		clone.style.position = "absolute";
		clone.style.left = `${rect.left - left}px`;
		clone.style.top = `${rect.top - top}px`;
		clone.style.width = `${rect.width}px`;
		clone.style.height = `${rect.height}px`;
		clone.style.margin = "0";
		clone.style.backgroundColor = backgroundColor;
		clone.style.color = color;
		ghost.appendChild(clone);
	}
	root.appendChild(ghost);
	return {
		ghost,
		left,
		top,
		width,
		height
	};
}
//#endregion
//#region src/StkTable/useThDrag.ts
var COL_DRAGGING_CLASS = "col-dragging";
var COL_DRAG_OVER_CLASS = "col-dragging-over";
/**
* 列顺序拖动
* @returns
*/
function useThDrag(props, emits, colKeyGen, runFlip = runFlipDirect) {
	const dragConfig = computed(() => {
		const headerDrag = props.headerDrag;
		return {
			draggable: headerDrag !== false,
			mode: "insert",
			disabled: () => false,
			...headerDrag
		};
	});
	/** 正在拖动的表头、落点表头及各自的整列单元格，用于在 dragend/drop 时还原 class */
	let draggedTh = null;
	let overTh = null;
	let draggedCells = [];
	let overCells = [];
	/** 整列拖拽影像，拖动结束即移除 */
	let dragGhost = null;
	/** 取某列表头及其已渲染的单元格 */
	function getColumnCells(th) {
		const table = th.closest("table");
		const colKey = th.dataset.colKey;
		if (!table || !colKey) return [th];
		const cells = [th];
		table.querySelectorAll("td[data-col-key]").forEach((td) => {
			if (td.dataset.colKey === colKey) cells.push(td);
		});
		return cells;
	}
	function clearDragClasses() {
		draggedCells.forEach((el) => el.classList.remove(COL_DRAGGING_CLASS));
		overCells.forEach((el) => el.classList.remove(COL_DRAG_OVER_CLASS));
		dragGhost === null || dragGhost === void 0 || dragGhost.remove();
		draggedTh = null;
		overTh = null;
		draggedCells = [];
		overCells = [];
		dragGhost = null;
	}
	/**
	* 以整列（表头 + 可视区内的单元格）为拖拽影像，让拖动时看起来抓起整列。
	*/
	function setColumnDragImage(dt, th, e) {
		const root = th.closest(".stk-table");
		const table = th.closest("table");
		const colKey = th.dataset.colKey;
		if (!root || !table || !colKey) return;
		const clip = getVisibleRect(root);
		const cells = [th];
		table.querySelectorAll("td[data-col-key]").forEach((td) => {
			if (td.dataset.colKey === colKey && isRectVisible(td.getBoundingClientRect(), clip)) cells.push(td);
		});
		const created = createDragGhost(cells, root);
		if (!created) return;
		dragGhost = created.ghost;
		dt.setDragImage(created.ghost, e.clientX - created.left, e.clientY - created.top);
	}
	/** 开始拖动记录th位置 */
	function onThDragStart(e) {
		const th = getClosestTh(e.target);
		if (!th) return;
		if (e.target !== th) return;
		if (th.getAttribute("draggable") !== "true") return;
		const dragStartKey = th.dataset.colKey || "";
		const dt = e.dataTransfer;
		if (dt) {
			dt.effectAllowed = "move";
			dt.setData("text/plain", dragStartKey);
		}
		clearDragClasses();
		draggedTh = th;
		draggedCells = getColumnCells(th);
		draggedCells.forEach((el) => el.classList.add(COL_DRAGGING_CLASS));
		if (dt) setColumnDragImage(dt, th, e);
		emits("th-drag-start", dragStartKey);
	}
	function onThDragOver(e) {
		const th = getClosestTh(e.target);
		if (!th) return;
		if (!(th.getAttribute("draggable") === "true")) {
			clearOverCells();
			return;
		}
		const dt = e.dataTransfer;
		if (dt) dt.dropEffect = "move";
		e.preventDefault();
		setOverTh(th);
	}
	/** 清除落点列高亮 */
	function clearOverCells() {
		overCells.forEach((el) => el.classList.remove(COL_DRAG_OVER_CLASS));
		overCells = [];
		overTh = null;
	}
	/** 指针离开表头区域（进入表体或移出表格）时清除落点高亮 */
	function onThDragLeave(e) {
		if (!draggedTh) return;
		const thead = e.currentTarget;
		const next = e.relatedTarget;
		if (thead && next && thead.contains(next)) return;
		clearOverCells();
	}
	/** 标记当前落点列（表头 + 已渲染单元格） */
	function setOverTh(th) {
		if (!draggedTh || th === draggedTh) {
			clearOverCells();
			return;
		}
		if (overTh === th) return;
		overCells.forEach((el) => el.classList.remove(COL_DRAG_OVER_CLASS));
		overTh = th;
		overCells = getColumnCells(th);
		overCells.forEach((el) => el.classList.add(COL_DRAG_OVER_CLASS));
	}
	/** 拖动结束（无论是否 drop）时还原列状态 */
	function onThDragEnd() {
		clearDragClasses();
	}
	/** th拖动释放时 */
	function onThDrop(e) {
		var _e$dataTransfer;
		const th = getClosestTh(e.target);
		if (!th) return;
		if (!draggedTh) return;
		const dragStartKey = (_e$dataTransfer = e.dataTransfer) === null || _e$dataTransfer === void 0 ? void 0 : _e$dataTransfer.getData("text");
		clearDragClasses();
		if (dragStartKey !== th.dataset.colKey) handleColOrderChange(dragStartKey, th.dataset.colKey);
		emits("th-drop", th.dataset.colKey);
	}
	/** 列拖动交换顺序 */
	function handleColOrderChange(dragStartKey, dragEndKey) {
		if (dragStartKey === void 0 || dragEndKey === void 0) return;
		if (dragConfig.value.mode !== "none") {
			const columns = props.columns.slice();
			const dragStartIndex = columns.findIndex((col) => colKeyGen.value(col) === dragStartKey);
			const dragEndIndex = columns.findIndex((col) => colKeyGen.value(col) === dragEndKey);
			if (dragStartIndex !== -1 && dragEndIndex !== -1) {
				const draggedColumn = columns[dragStartIndex];
				if (dragConfig.value.mode === "swap") {
					columns[dragStartIndex] = columns[dragEndIndex];
					columns[dragEndIndex] = draggedColumn;
				} else {
					columns.splice(dragStartIndex, 1);
					columns.splice(dragEndIndex, 0, draggedColumn);
				}
				runFlip("colOrderChange", () => emits("update:columns", columns), {
					key: dragStartKey,
					direction: dragStartIndex < dragEndIndex ? 1 : -1
				});
			}
		}
		emits("col-order-change", dragStartKey, dragEndKey);
	}
	/** 是否可拖拽 */
	function isHeaderDraggable(col) {
		return dragConfig.value.draggable && !dragConfig.value.disabled(col);
	}
	return [
		onThDragStart,
		onThDragOver,
		onThDrop,
		onThDragEnd,
		onThDragLeave,
		isHeaderDraggable
	];
}
//#endregion
//#region src/StkTable/useTrDrag.ts
var TR_DRAGGING_CLASS = "tr-dragging";
var TR_DRAG_OVER_CLASS = "tr-dragging-over";
var DATA_TRANSFER_FORMAT = "text/plain";
/**
* 拖拽行
* TODO: 不在虚拟滚动的情况下，从上面拖拽到下面，跨页的时候，滚动条会自适应位置。没有顶上去
*/
function useTrDrag(props, emits, dataSourceCopy, runFlip = runFlipDirect) {
	let draggedRow = null;
	/** 拖拽源行业务 key：滚动复用 tr 槽位后 dataset.rowKey 会变化，必须在 dragstart 时锁定 */
	let draggedRowKey;
	/** 整行拖拽影像，拖动结束即移除 */
	let dragGhost = null;
	const dragRowConfig = computed(() => {
		return {
			mode: "insert",
			...props.dragRowConfig
		};
	});
	/**
	* 以整行（可视区内的单元格）为拖拽影像。列数多时整行会很宽，故按可视区裁剪。
	*/
	function setRowDragImage(dt, tr, e) {
		const root = tr.closest(".stk-table");
		if (!root) return;
		const clip = getVisibleRect(root);
		const cells = [];
		tr.querySelectorAll("td").forEach((td) => {
			if (isRectVisible(td.getBoundingClientRect(), clip)) cells.push(td);
		});
		const created = createDragGhost(cells, root);
		if (!created) return;
		dragGhost = created.ghost;
		dt.setDragImage(created.ghost, e.clientX - created.left, created.height / 2);
	}
	function onTrDragStart(e) {
		const handle = e.target.closest("[data-stk-drag]");
		const tr = getClosestTr(e.target);
		const dt = e.dataTransfer;
		if (!handle || !tr || tr.parentElement !== e.currentTarget || !tr.contains(handle) || !dt || e.defaultPrevented) return;
		const rowIndex = Number(tr.dataset.rowI);
		if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= dataSourceCopy.value.length) return;
		onTrDragEnd();
		dt.effectAllowed = "move";
		dt.setData(DATA_TRANSFER_FORMAT, String(rowIndex));
		tr.classList.add(TR_DRAGGING_CLASS);
		draggedRow = tr;
		draggedRowKey = tr.dataset.rowKey;
		setRowDragImage(dt, tr, e);
	}
	function onTrDragOver(e) {
		if (!draggedRow) return;
		e.preventDefault();
		const dt = e.dataTransfer;
		if (dt) dt.dropEffect = "move";
	}
	let oldTr = null;
	function onTrDragEnter(e) {
		if (!draggedRow) return;
		e.preventDefault();
		const tr = getClosestTr(e.target);
		if ((tr === null || tr === void 0 ? void 0 : tr.closest("thead")) ?? null) {
			if (oldTr) {
				oldTr.classList.remove(TR_DRAG_OVER_CLASS);
				oldTr = null;
			}
			return;
		}
		if (oldTr && oldTr !== tr) oldTr.classList.remove(TR_DRAG_OVER_CLASS);
		if (tr) {
			oldTr = tr;
			tr.classList.add(TR_DRAG_OVER_CLASS);
		}
	}
	function onTrDragEnd() {
		draggedRow === null || draggedRow === void 0 || draggedRow.classList.remove(TR_DRAGGING_CLASS);
		oldTr === null || oldTr === void 0 || oldTr.classList.remove(TR_DRAG_OVER_CLASS);
		dragGhost === null || dragGhost === void 0 || dragGhost.remove();
		draggedRow = null;
		draggedRowKey = void 0;
		oldTr = null;
		dragGhost = null;
	}
	function onTrDrop(e, rowIndex) {
		var _e$dataTransfer;
		if (!draggedRow) return;
		const key = draggedRowKey;
		onTrDragEnd();
		const source = (_e$dataTransfer = e.dataTransfer) === null || _e$dataTransfer === void 0 ? void 0 : _e$dataTransfer.getData(DATA_TRANSFER_FORMAT);
		if (!source) return;
		const mode = dragRowConfig.value.mode;
		const sourceIndex = Number(source);
		const endIndex = rowIndex;
		if (sourceIndex === endIndex) return;
		const rowCount = dataSourceCopy.value.length;
		if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= rowCount) return;
		if (!Number.isInteger(endIndex) || endIndex < 0 || endIndex >= rowCount) return;
		if (mode !== "none") {
			const reorder = () => {
				const dataSourceTemp = dataSourceCopy.value.slice();
				const sourceRow = dataSourceTemp[sourceIndex];
				if (mode === "swap") {
					dataSourceTemp[sourceIndex] = dataSourceTemp[endIndex];
					dataSourceTemp[endIndex] = sourceRow;
				} else {
					dataSourceTemp.splice(sourceIndex, 1);
					dataSourceTemp.splice(endIndex, 0, sourceRow);
				}
				dataSourceCopy.value = dataSourceTemp;
			};
			runFlip("rowOrderChange", reorder, key === void 0 ? void 0 : {
				key,
				direction: sourceIndex < endIndex ? 1 : -1
			});
		}
		emits("row-order-change", sourceIndex, endIndex);
	}
	return [
		onTrDragStart,
		onTrDragEnter,
		onTrDragOver,
		onTrDrop,
		onTrDragEnd
	];
}
//#endregion
//#region src/StkTable/useTree.ts
/** 懒加载进行中的 Promise 缓存（以 WeakMap 按行对象维护，对外不可见） */
var loadingPromiseMap = /* @__PURE__ */ new WeakMap();
function useTree(props, dataSourceCopy, rowKeyGen, emits, onDataSourceChange, runFlip = runFlipDirect) {
	const { defaultExpandAll, defaultExpandKeys, defaultExpandLevel } = props.treeConfig;
	/** It used to check if it is first load. To execute defaultExpandXXX */
	let isFirstLoad = true;
	/** 懒加载开关：每次调用时读 props，避免非响应式变更失效 */
	function isLazy() {
		return Boolean((props.treeConfig || {}).lazy);
	}
	/**
	* 行是否可展开（唯一口径）：children 已存在，或懒加载下数据标记有子节点（hasChildField，默认 hasChildren）
	* en: Whether a row is expandable: children exist, or in lazy mode the data marks hasChildren
	*/
	function isExpandable(row) {
		if (row.children !== void 0) return true;
		if (!isLazy()) return false;
		const { hasChildField } = props.treeConfig;
		return Boolean(row[hasChildField || "hasChildren"]);
	}
	/**
	* 懒加载：确保行 children 已加载。
	* 命中“未加载分支”时置 __T_LOADING__ → await loadMethod → 成功写 row.children、__T_LOADED__；
	* 失败清 __T_LOADING__、不置 __T_LOADED__（可重试）、调用 onLoadError。
	* @returns 本次调用结束时子节点是否可用（已加载或本次加载成功）
	*/
	function ensureChildrenLoaded(row, col) {
		var _row$children;
		if (!row) return Promise.resolve(false);
		const pending = loadingPromiseMap.get(row);
		if (pending) return pending;
		if (!(isLazy() && !((_row$children = row.children) === null || _row$children === void 0 ? void 0 : _row$children.length) && isExpandable(row) && !row.__T_LOADED__)) return Promise.resolve(true);
		const { loadMethod, onLoadError } = props.treeConfig;
		if (!loadMethod) return Promise.resolve(false);
		row.__T_LOADING__ = true;
		const p = Promise.resolve().then(() => loadMethod(row, col)).then((children) => {
			row.children = children || [];
			row.__T_LOADED__ = true;
			return true;
		}, (error) => {
			onLoadError === null || onLoadError === void 0 || onLoadError(error, row, col);
			return false;
		}).finally(() => {
			row.__T_LOADING__ = false;
			loadingPromiseMap.delete(row);
		});
		loadingPromiseMap.set(row, p);
		return p;
	}
	/** 懒加载下同一行的展开意图串行队列，避免快速连点时异步展平与折叠互踩 */
	const toggleQueueMap = /* @__PURE__ */ new WeakMap();
	/** click expended icon to toggle expand row */
	function toggleTreeNode(row, col) {
		if (!row) return Promise.resolve();
		const wantExpand = !row.__T_EXP__;
		if (!isLazy() || !wantExpand || isChildrenReady(row)) {
			privateSetTreeExpand(row, {
				expand: wantExpand,
				col,
				isClick: true
			});
			return Promise.resolve();
		}
		const queue = (toggleQueueMap.get(row) || Promise.resolve()).then(() => runToggleIntent(row, col, wantExpand));
		toggleQueueMap.set(row, queue.finally(() => {
			toggleQueueMap.delete(row);
		}));
		return queue;
	}
	/** 队列 worker：执行单次展开意图（必要时先加载，重复点击时跳过已生效的意图） */
	async function runToggleIntent(row, col, wantExpand) {
		if (!wantExpand) {
			if (row.__T_EXP__) privateSetTreeExpand(row, {
				expand: false,
				col,
				isClick: true
			});
			return;
		}
		if (row.__T_EXP__) return;
		if (await ensureChildrenLoaded(row, col) && !row.__T_EXP__) privateSetTreeExpand(row, {
			expand: true,
			col,
			isClick: true
		});
	}
	/** 懒加载下子节点是否已就绪（无需再发请求即可展平） */
	function isChildrenReady(row) {
		var _row$children2;
		return !isLazy() || !isExpandable(row) || Boolean((_row$children2 = row.children) === null || _row$children2 === void 0 ? void 0 : _row$children2.length) || Boolean(row.__T_LOADED__);
	}
	/**
	*
	* @param row rowKey or row
	* @param option
	* @param option.expand expand or collapse
	* @param option.all expand all descendants
	* @param option.level expand to the nth level
	* @param option.parents expand/collapse all ancestors of the given row, the target row itself is also expanded if it has children
	* @param option.silent if set true, not emit `toggle-tree-expand`, default:false
	*/
	function privateSetTreeExpand(row, option) {
		const rowKeyOrRowArr = Array.isArray(row) ? row : [row];
		runFlip("rowExpand", () => {
			const tempData = dataSourceCopy.value.slice();
			for (let i = 0; i < rowKeyOrRowArr.length; i++) {
				const rowKeyOrRow = rowKeyOrRowArr[i];
				let rowKey;
				if (typeof rowKeyOrRow === "string" || typeof rowKeyOrRow === "number") rowKey = rowKeyOrRow;
				else rowKey = rowKeyGen(rowKeyOrRow);
				const index = tempData.findIndex((it) => rowKeyGen(it) === rowKey);
				if (index === -1) {
					console.warn("treeExpandRow failed.rowKey:", rowKey);
					return;
				}
				const row = tempData[index];
				const level = row.__T_LV__ || 0;
				const wasExpanded = Boolean(row.__T_EXP__);
				let expanded = option === null || option === void 0 ? void 0 : option.expand;
				if (expanded === void 0) expanded = !row.__T_EXP__;
				if (option.all || option.level !== void 0) {
					const targetLevel = option.all ? Infinity : option.level || 0;
					setDescendantsToLevel(row, level + 1, targetLevel, expanded);
				}
				if (expanded) if (wasExpanded) {
					const deleteCount = foldNode(index, tempData, level);
					const children = expandNode(row, level);
					tempData.splice(index + 1, deleteCount, ...children);
				} else {
					const children = expandNode(row, level);
					tempData.splice(index + 1, 0, ...children);
				}
				else {
					const deleteCount = foldNode(index, tempData, level);
					tempData.splice(index + 1, deleteCount);
				}
				setNodeExpanded(row, expanded, level);
				if (option.isClick) emits("toggle-tree-expand", {
					expanded: Boolean(expanded),
					row,
					col: option.col
				});
			}
			dataSourceCopy.value = tempData;
			onDataSourceChange();
		});
	}
	function setTreeExpand(row, option) {
		if (option === null || option === void 0 ? void 0 : option.parents) {
			var _target$children;
			if (isLazy()) return setTreeExpandParentsLazy(row, option);
			const rowKeyOrRow = Array.isArray(row) ? row[0] : row;
			const rowKey = typeof rowKeyOrRow === "string" || typeof rowKeyOrRow === "number" ? rowKeyOrRow : rowKeyGen(rowKeyOrRow);
			const path = findPath(props.dataSource || [], rowKey);
			if (!path) {
				console.warn("treeExpandRow failed.rowKey:", rowKey);
				return;
			}
			const expanded = (option === null || option === void 0 ? void 0 : option.expand) !== false;
			const target = path[path.length - 1];
			const keys = path.slice(0, -1).map((it) => rowKeyGen(it));
			if (expanded && ((_target$children = target.children) === null || _target$children === void 0 ? void 0 : _target$children.length)) keys.push(rowKeyGen(target));
			if (!keys.length) return;
			if (!expanded) keys.reverse();
			privateSetTreeExpand(keys, {
				expand: expanded,
				isClick: false
			});
			return;
		}
		privateSetTreeExpand(row, {
			...option,
			isClick: false
		});
	}
	/**
	* 懒加载下的 parents 模式：从根逐层 await ensureChildrenLoaded 补齐未加载祖先的 children 后定位下一层，
	* 任一祖先加载失败则在该处中断并告警。已加载部分保持展开（尽力展开）。
	* en: parents mode under lazy load: chain-load unloaded ancestors from root, abort and warn on failure.
	*/
	async function setTreeExpandParentsLazy(row, option) {
		const rowKeyOrRow = Array.isArray(row) ? row[0] : row;
		const targetKey = typeof rowKeyOrRow === "string" || typeof rowKeyOrRow === "number" ? rowKeyOrRow : rowKeyGen(rowKeyOrRow);
		const expanded = (option === null || option === void 0 ? void 0 : option.expand) !== false;
		const path = await resolveLazyPath(targetKey);
		if (!path) return;
		if (expanded) {
			for (let i = 0; i < path.length - 1; i++) privateSetTreeExpand(path[i], {
				expand: true,
				isClick: false
			});
			const target = path[path.length - 1];
			if (await ensureChildrenLoaded(target, null)) privateSetTreeExpand(target, {
				expand: true,
				isClick: false
			});
		} else {
			const keys = path.slice(0, -1).map((it) => rowKeyGen(it)).reverse();
			if (!keys.length) return;
			privateSetTreeExpand(keys, {
				expand: false,
				isClick: false
			});
		}
	}
	/**
	* 懒加载下从根逐层定位目标行，返回根 → 目标路径；某层加载失败或未找到时返回 null 并告警
	*/
	async function resolveLazyPath(targetKey) {
		const roots = dataSourceCopy.value.filter((it) => !it.__T_LV__);
		const rootRow = roots.find((it) => rowKeyGen(it) === targetKey);
		if (rootRow) return [rootRow];
		for (const root of roots) {
			const path = await walkLazyPath(root, [root], targetKey);
			if (path) return path;
		}
		console.warn("treeExpandRow failed.rowKey:", targetKey);
		return null;
	}
	/**
	* 在已加载/可加载的子树中逐层向下定位目标行，命中返回根 → 目标完整路径
	*/
	async function walkLazyPath(parent, path, targetKey) {
		if (!await ensureChildrenLoaded(parent, null)) {
			console.warn("tree lazy load failed on ancestor.rowKey:", rowKeyGen(parent));
			return null;
		}
		for (const child of parent.children || []) {
			if (!child) continue;
			if (rowKeyGen(child) === targetKey) return [...path, child];
		}
		for (const child of parent.children || []) {
			if (!child) continue;
			const res = await walkLazyPath(child, [...path, child], targetKey);
			if (res) return res;
		}
		return null;
	}
	/**
	* 在原始树形数据中查找目标节点，返回从根节点到目标节点的完整路径（含目标节点自身）
	* en: Find target node in raw tree data, return the full path from root to target node (target included)
	* @returns full path including target, or null if target not found
	*/
	function findPath(data, targetKey) {
		const path = [];
		function dfs(list) {
			for (const item of list) {
				if (!item) continue;
				if (rowKeyGen(item) === targetKey) {
					path.push(item);
					return true;
				}
				if (item.children) {
					path.push(item);
					if (dfs(item.children)) return true;
					path.pop();
				}
			}
			return false;
		}
		return dfs(data) ? path : null;
	}
	function setNodeExpanded(row, expanded, level, parent) {
		row.__T_EXP__ = expanded;
		if (level !== void 0) row.__T_LV__ = level;
	}
	/** 递归展平并写入共享结果数组：避免每层 concat 复制导致深/宽树 O(n²) */
	function recursionFlat(data, level, parent, result) {
		if (!data) return;
		for (let i = 0; i < data.length; i++) {
			const item = data[i];
			if (!item) continue;
			result.push(item);
			const isExpanded = Boolean(item.__T_EXP__);
			setNodeExpanded(item, isExpanded, level, parent);
			if (isFirstLoad && !isExpanded) if (defaultExpandAll) setNodeExpanded(item, true);
			else {
				if (defaultExpandLevel && level < defaultExpandLevel) setNodeExpanded(item, true);
				if (defaultExpandKeys === null || defaultExpandKeys === void 0 ? void 0 : defaultExpandKeys.includes(rowKeyGen(item))) setNodeExpanded(item, true);
			}
			if (item.__T_EXP__) recursionFlat(item.children, level + 1, item, result);
		}
	}
	/**
	* 根据保存的展开状态，深度遍历，展平树形数据。
	* en: flatten tree data by saved expand state.
	* @param data
	* @returns
	*/
	function flatTreeData(data) {
		const result = [];
		recursionFlat(data, 0, void 0, result);
		isFirstLoad = false;
		return result;
	}
	/**
	* 递归设置目标节点后代到指定层级的展开/折叠状态
	* en: Recursively set expand/collapse state for descendants up to the target level
	*/
	function setDescendantsToLevel(row, currentLevel, targetLevel, expanded) {
		if (!row.children || currentLevel > targetLevel) return;
		for (const child of row.children) {
			if (!child) continue;
			setNodeExpanded(child, expanded, currentLevel, row);
			setDescendantsToLevel(child, currentLevel + 1, targetLevel, expanded);
		}
	}
	/** 收集展开节点后代到共享结果数组：避免逐层 concat 造成 O(n²) 复制 */
	function collectExpandedChildren(row, level, result) {
		if (!row.children) return;
		const childLv = level + 1;
		for (let i = 0; i < row.children.length; i++) {
			const child = row.children[i];
			if (!child) continue;
			result.push(child);
			const expanded = Boolean(child.__T_EXP__ && child.children);
			setNodeExpanded(child, expanded, childLv, row);
			if (expanded) collectExpandedChildren(child, childLv, result);
		}
	}
	function expandNode(row, level) {
		const result = [];
		collectExpandedChildren(row, level, result);
		return result;
	}
	function foldNode(index, tempData, level) {
		let deleteCount = 0;
		for (let i = index + 1; i < tempData.length; i++) {
			const child = tempData[i];
			if (child.__T_LV__ && child.__T_LV__ > level) deleteCount++;
			else break;
		}
		return deleteCount;
	}
	/**
	* 懒加载：强制重新加载指定节点的子节点并替换其现有子树。
	* 展开中则折叠旧子树后重新插入新结果；折叠中仅更新数据不强制展开。
	* en: Force reload children of a node and replace its subtree.
	*/
	async function reloadTreeNode(rowKeyOrRow) {
		if (!rowKeyOrRow) return;
		const rowKey = typeof rowKeyOrRow === "string" || typeof rowKeyOrRow === "number" ? rowKeyOrRow : rowKeyGen(rowKeyOrRow);
		const row = dataSourceCopy.value.find((it) => rowKeyGen(it) === rowKey);
		if (!row) {
			console.warn("reloadTreeNode failed.rowKey:", rowKey);
			return;
		}
		row.__T_LOADED__ = false;
		row.__T_LOADING__ = false;
		loadingPromiseMap.delete(row);
		row.children = void 0;
		const index = dataSourceCopy.value.indexOf(row);
		const level = row.__T_LV__ || 0;
		const wasExpanded = Boolean(row.__T_EXP__);
		if (wasExpanded) {
			const tempData = dataSourceCopy.value.slice();
			const deleteCount = foldNode(index, tempData, level);
			tempData.splice(index + 1, deleteCount);
			dataSourceCopy.value = tempData;
			onDataSourceChange();
		}
		if (!await ensureChildrenLoaded(row, null)) return;
		if (wasExpanded) privateSetTreeExpand(row, {
			expand: true,
			isClick: false
		});
		else onDataSourceChange();
	}
	return [
		toggleTreeNode,
		setTreeExpand,
		flatTreeData,
		isExpandable,
		reloadTreeNode
	];
}
//#endregion
//#region \0@oxc-project+runtime@0.137.0/helpers/esm/typeof.js
function _typeof(o) {
	"@babel/helpers - typeof";
	return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
		return typeof o;
	} : function(o) {
		return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
	}, _typeof(o);
}
//#endregion
//#region \0@oxc-project+runtime@0.137.0/helpers/esm/toPrimitive.js
function toPrimitive(t, r) {
	if ("object" != _typeof(t) || !t) return t;
	var e = t[Symbol.toPrimitive];
	if (void 0 !== e) {
		var i = e.call(t, r || "default");
		if ("object" != _typeof(i)) return i;
		throw new TypeError("@@toPrimitive must return a primitive value.");
	}
	return ("string" === r ? String : Number)(t);
}
//#endregion
//#region \0@oxc-project+runtime@0.137.0/helpers/esm/toPropertyKey.js
function toPropertyKey(t) {
	var i = toPrimitive(t, "string");
	return "symbol" == _typeof(i) ? i : i + "";
}
//#endregion
//#region \0@oxc-project+runtime@0.137.0/helpers/esm/defineProperty.js
function _defineProperty(e, r, t) {
	return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
		value: t,
		enumerable: !0,
		configurable: !0,
		writable: !0
	}) : e[r] = t, e;
}
//#endregion
//#region src/StkTable/utils/rowHeightFenwickTree.ts
/**
* 行高 Fenwick 树（树状数组）：Float64Array 存储，维护各行高度的累计和。
* 用于变高（autoRowHeight / 展开列）模式下以 O(log n) 定位视口行范围与推导总高度，
* 替代原先每滚动帧 O(n) 的逐行累加。
* 支持：O(n) 建树、O(log n) 单点增量更新、O(log n) 前缀和查询、O(log n) 累计和下界查找（树上二分）。
*/
var RowHeightFenwickTree = class {
	constructor(size) {
		_defineProperty(
			this,
			/** 内部 1-based 索引，bit[0] 不使用 */
			"bit",
			void 0
		);
		_defineProperty(this, "size", void 0);
		_defineProperty(
			this,
			/** 全部行高之和，更新时增量维护 */
			"total",
			0
		);
		this.size = size;
		this.bit = new Float64Array(size + 1);
	}
	/** O(n) 顺序建树：heights[i] 为第 i 行（0-based）高度 */
	build(heights) {
		const n = this.size;
		const bit = this.bit;
		let total = 0;
		for (let i = 0; i < n; i++) {
			const h = heights[i];
			bit[i + 1] = h;
			total += h;
		}
		for (let i = 1; i <= n; i++) {
			const j = i + (i & -i);
			if (j <= n) bit[j] += bit[i];
		}
		this.total = total;
	}
	/** 单点增量更新：第 index 行（0-based）高度变化 delta，O(log n) */
	add(index, delta) {
		if (!delta || !Number.isInteger(index) || index < 0 || index >= this.size) return;
		this.total += delta;
		const n = this.size;
		for (let i = index + 1; i <= n; i += i & -i) this.bit[i] += delta;
	}
	/** 按树内记录的旧高度更新，避免动态预估值变化后增量失真 */
	set(index, height) {
		const previous = this.query(index + 1) - this.query(index);
		this.add(index, height - previous);
	}
	/** 前 count 行的累计高度（前缀和），O(log n)；只计完整行，越界时钳制到 [0, size] */
	query(count) {
		const c = Math.trunc(Math.min(count, this.size));
		let sum = 0;
		for (let i = c; i > 0; i -= i & -i) sum += this.bit[i];
		return sum;
	}
	/**
	* 累计和下界查找（树上二分，O(log n)）：
	* 返回首个「累计高度（含本行）≥ target」的行索引（0-based）；
	* 总高不足 target 时返回 size（不存在满足条件的行）。
	*/
	findFirstPrefixGE(target) {
		const n = this.size;
		if (n === 0 || target <= 0) return 0;
		let idx = 0;
		let acc = 0;
		let step = 1;
		while (step << 1 <= n) step <<= 1;
		for (; step > 0; step >>= 1) {
			const next = idx + step;
			if (next <= n && acc + this.bit[next] < target) {
				idx = next;
				acc += this.bit[next];
			}
		}
		return idx;
	}
};
//#endregion
//#region src/StkTable/useVirtualScroll.ts
/** 横向虚拟滚动列宽缓存，避免每次滚动都 O(n) 构建 */
function useColWidthCache(getColWidth) {
	let colWidthCache = {
		cols: null,
		nonFixedCols: [],
		leftFixedCols: []
	};
	function build(cols) {
		const nonFixedCols = [];
		const leftFixedCols = [];
		let cumWidth = 0;
		for (let i = 0; i < cols.length; i++) {
			const col = cols[i];
			const w = getColWidth(col);
			if (col.fixed === "left") {
				leftFixedCols.push({
					index: i,
					width: w
				});
				continue;
			}
			cumWidth += w;
			nonFixedCols.push({
				index: i,
				cumWidth
			});
		}
		colWidthCache = {
			cols,
			nonFixedCols,
			leftFixedCols
		};
		return colWidthCache;
	}
	function get(cols) {
		if (colWidthCache.cols === cols) return colWidthCache;
		return build(cols);
	}
	function clear() {
		colWidthCache.cols = null;
	}
	return [get, clear];
}
/** vue2 优化滚动回收延时 */
var VUE2_SCROLL_TIMEOUT_MS = 200;
/** 静默字段常量（模块级复用，避免每次滚动帧分配数组）；relative 模式不静默（见 assignVs 注释） */
var SILENT_Y_KEYS = ["scrollTop"];
var SILENT_X_KEYS = ["scrollLeft"];
/**
* 合并单元格可视范围修正的最大迭代次数。
* 合法（不重叠）的合并配置最多 2 轮即收敛（1 轮扩展 + 1 轮验证）；
* 此上限仅针对重叠合并区域等病态配置兜底，防止修正循环过长。
*/
var MAX_MERGE_RANGE_EXPAND_ITERATIONS = 8;
/**
* virtual scroll
* @returns
*/
function useVirtualScroll(props, tableContainerRef, trRef, dataSourceCopy, tableHeaderLast, tableHeaders, rowKeyGen, maxRowSpan, getMaxRowSpanValue, scrollbarOptions, isExperimentalScrollY, isRelativeMode, mergeCellsCache) {
	const tableHeaderHeight = computed(() => props.headerRowHeight * tableHeaders.value.length);
	const virtualScroll = shallowRef({
		containerHeight: 0,
		rowHeight: props.rowHeight,
		pageSize: 0,
		startIndex: 0,
		endIndex: 0,
		offsetTop: 0,
		scrollTop: 0,
		scrollHeight: 0,
		translateY: 0,
		viewportStartIndex: 0,
		viewportEndIndex: 0
	});
	const virtualScrollX = shallowRef({
		containerWidth: 0,
		scrollWidth: 0,
		startIndex: 0,
		endIndex: 0,
		offsetLeft: 0,
		scrollLeft: 0
	});
	const [getColWidthCache, clearColWidthCache] = useColWidthCache(getCalculatedColWidth);
	const hasExpandCol = computed(() => {
		return tableHeaderLast.value.some((col) => col.type === "expand");
	});
	/** 是否虚拟滚动标志 */
	const virtual_on = computed(() => {
		return props.virtual && dataSourceCopy.value.length > virtualScroll.value.pageSize;
	});
	const virtual_dataSourcePart = computed(() => {
		if (!virtual_on.value) return dataSourceCopy.value;
		const { startIndex, endIndex } = virtualScroll.value;
		return dataSourceCopy.value.slice(startIndex, endIndex + 1);
	});
	const virtual_offsetBottom = computed(() => {
		if (!virtual_on.value) return 0;
		const { startIndex, endIndex } = virtualScroll.value;
		const dataSourceCopyValue = dataSourceCopy.value;
		const rowHeight = getRowHeightFn.value();
		if (props.autoRowHeight) {
			const { tree } = getRowHeightTreeCache(dataSourceCopyValue);
			const offsetBottom = tree.total - tree.query(endIndex + 1);
			return offsetBottom > 0 ? offsetBottom : 0;
		}
		return (dataSourceCopyValue.length - startIndex - virtual_dataSourcePart.value.length) * rowHeight;
	});
	const virtualX_on = computed(() => {
		return props.virtualX && tableHeaderLast.value.reduce((sum, col) => sum += getCalculatedColWidth(col), 0) > virtualScrollX.value.containerWidth;
	});
	/** 是否多级表头 */
	const isMultiLevelHeader = computed(() => tableHeaders.value.length > 1);
	/**
	* 需要参与可视范围修正的合并列集合。仅依赖 tableHeaderLast（columns 变化），
	* 缓存后避免在数据更新、纵向滚动换窗等高频调用 buildColMergeRange 时重复收集。
	* 无需修正时返回 null。
	*/
	const virtualX_mergeColsInfo = computed(() => {
		const headers = tableHeaderLast.value;
		const headerLength = headers.length;
		let maxColIndex = headerLength;
		const mergeCols = [];
		for (let i = 0; i < headerLength; i++) {
			const col = headers[i];
			if (maxColIndex === headerLength && col.fixed === "right") maxColIndex = i;
			if (col.mergeCells && !col.fixed) mergeCols.push({
				col,
				index: i
			});
		}
		if (!mergeCols.length || !maxColIndex) return null;
		return {
			headerLength,
			maxColIndex,
			mergeCols
		};
	});
	/**
	* 收集行集合中的列合并（colspan）区间
	* @param rows 行数据
	* @param rowIndexBase mergeCells 入参 rowIndex 的起始值
	* @return { leftReach, rightEnd }  合并区间
	*/
	function buildColMergeRange(rows, rowIndexBase) {
		const mergeColsInfo = virtualX_mergeColsInfo.value;
		if (!mergeColsInfo) return null;
		const { headerLength, maxColIndex, mergeCols } = mergeColsInfo;
		const leftReach = new Int32Array(headerLength).fill(-1);
		const rightEnd = new Int32Array(headerLength);
		for (let r = 0; r < rows.length; r++) {
			const row = rows[r];
			for (let m = 0; m < mergeCols.length; m++) {
				const { col, index } = mergeCols[m];
				if (index >= maxColIndex) break;
				const { colspan } = mergeCellsCache.getMergeCellsResult(row, col, rowIndexBase + r, index);
				if (colspan > 1) {
					const end = Math.min(index + colspan, maxColIndex);
					for (let c = index; c < end; c++) {
						if (leftReach[c] === -1 || index < leftReach[c]) leftReach[c] = index;
						if (end > rightEnd[c]) rightEnd[c] = end;
					}
				}
			}
		}
		return {
			leftReach,
			rightEnd
		};
	}
	/**
	* 全量数据的列合并覆盖信息（懒计算）。
	* 仅在 Y 虚拟滚动未开启（可视行即全量数据）且被消费时才遍历全量数据；
	* 依赖 dataSourceCopy 与 columns，数据/列变化时自动重算。
	* virtual + virtualX 模式下消费方走可视行分支，本 computed 直接返回 null，
	* 避免 O(rows × mergeCols) 的全量 mergeCells 调用浪费。
	*/
	const virtualX_colMergeRangeFull = computed(() => {
		if (!virtualX_on.value || virtual_on.value) return null;
		return buildColMergeRange(dataSourceCopy.value, 0);
	});
	/**
	* virtual-x 列合并覆盖信息。
	* Y 虚拟滚动开启时仅计算可视行（rowIndex 传入绝对行索引，与渲染时 mergeCells 入参保持一致）；
	* 否则使用全量数据懒计算缓存（此时可视行即全量数据）。
	*/
	const virtualX_colMergeRange = computed(() => {
		if (!virtualX_on.value) return null;
		if (virtual_on.value) return buildColMergeRange(virtual_dataSourcePart.value, virtualScroll.value.startIndex);
		return virtualX_colMergeRangeFull.value;
	});
	/**
	* 经列合并修正后的可视列范围。
	* 合并单元格的锚点列可能已滚出可视区（但合并区域仍覆盖可视列），
	* 也可能合并区域超出可视区右边界，需要将范围扩展到能完整渲染合并单元格。
	*/
	const virtualX_colRange = computed(() => {
		let { startIndex, endIndex } = virtualScrollX.value;
		const mergeRange = virtualX_colMergeRange.value;
		if (mergeRange) {
			const { leftReach, rightEnd } = mergeRange;
			const len = leftReach.length;
			for (let k = 0; k < MAX_MERGE_RANGE_EXPAND_ITERATIONS; k++) {
				let newStart = startIndex;
				let newEnd = endIndex;
				const loopEnd = Math.min(endIndex, len);
				for (let i = Math.max(0, startIndex); i < loopEnd; i++) {
					const reach = leftReach[i];
					if (reach > -1 && reach < newStart) newStart = reach;
					if (rightEnd[i] > newEnd) newEnd = rightEnd[i];
				}
				if (newStart === startIndex && newEnd === endIndex) break;
				startIndex = newStart;
				endIndex = newEnd;
			}
		}
		return {
			startIndex,
			endIndex
		};
	});
	/**
	* 多级表头横向虚拟滚动参数：以顶层列组为单位计算开始/结束位置。
	* - 只有整个顶层组完全滚出视口时才移除（避免 colSpan 变化导致抖动）。
	* - 单级表头时退化为与 tbody 相同的参数。
	* - 范围基于列合并修正后的 virtualX_colRange，保证合并单元格完整渲染。
	*/
	const theadVirtualX = computed(() => {
		if (!virtualX_on.value) {
			const { startIndex, endIndex, offsetLeft } = virtualScrollX.value;
			return {
				startIndex,
				endIndex,
				offsetLeft
			};
		}
		const { startIndex, endIndex } = virtualX_colRange.value;
		if (!isMultiLevelHeader.value) {
			const { nonFixedCols } = getColWidthCache(tableHeaderLast.value);
			const found = binarySearch(nonFixedCols, (mid) => nonFixedCols[mid].index < startIndex ? -1 : 1);
			return {
				startIndex,
				endIndex,
				offsetLeft: found > 0 ? nonFixedCols[found - 1].cumWidth : 0
			};
		}
		const topLevelCols = tableHeaders.value[0];
		const totalLeafCount = tableHeaderLast.value.length;
		let theadStartIndex = totalLeafCount;
		let theadEndIndex = totalLeafCount;
		let theadOffsetLeft = 0;
		let cumLeft = 0;
		let foundStart = false;
		for (let i = 0, len = topLevelCols.length; i < len; i++) {
			const col = topLevelCols[i];
			if (col.fixed === "left" || col.fixed === "right") continue;
			const groupStart = col.__LF_S__ ?? 0;
			const groupEnd = col.__LF_E__ ?? groupStart + 1;
			const groupWidth = col.__W__ || getCalculatedColWidth(col);
			if (!foundStart && groupEnd > startIndex) {
				foundStart = true;
				theadStartIndex = groupStart;
				theadOffsetLeft = cumLeft;
			}
			if (foundStart) {
				if (groupStart >= endIndex) break;
				theadEndIndex = groupEnd;
			}
			cumLeft += groupWidth;
		}
		if (!foundStart) theadOffsetLeft = cumLeft;
		return {
			startIndex: theadStartIndex,
			endIndex: theadEndIndex,
			offsetLeft: theadOffsetLeft
		};
	});
	const virtualX_columnPart = computed(() => {
		const tableHeaderLastValue = tableHeaderLast.value;
		if (virtualX_on.value) {
			const { startIndex, endIndex } = virtualX_colRange.value;
			const maxIndex = tableHeaderLastValue.length;
			const validEndIndex = Math.min(endIndex, maxIndex);
			const validStartIndex = Math.min(startIndex, maxIndex);
			if (isMultiLevelHeader.value) {
				const leftFixedCols = [];
				const rightFixedCols = [];
				const visibleCols = [];
				for (let i = 0; i < tableHeaderLastValue.length; i++) {
					const col = tableHeaderLastValue[i];
					if (col.fixed === "right") rightFixedCols.push(col);
					else if (col.fixed === "left") leftFixedCols.push(col);
					else if (i >= validStartIndex && i < validEndIndex) visibleCols.push(col);
				}
				const result = [];
				result.push(...leftFixedCols);
				const theadStart = theadVirtualX.value.startIndex;
				const leftSpacerColspan = Math.max(0, startIndex - theadStart);
				if (leftSpacerColspan) result.push({ __VT_C_SP__: leftSpacerColspan });
				result.push(...visibleCols);
				const rightSpacerColspan = Math.max(0, theadVirtualX.value.endIndex - endIndex);
				if (rightSpacerColspan) result.push({ __VT_C_SP__: rightSpacerColspan });
				result.push(...rightFixedCols);
				return result;
			}
			const leftCols = [];
			const rightCols = [];
			for (let i = 0; i < validStartIndex; i++) {
				const col = tableHeaderLastValue[i];
				if ((col === null || col === void 0 ? void 0 : col.fixed) === "left") leftCols.push(col);
			}
			for (let i = validEndIndex; i < tableHeaderLastValue.length; i++) {
				const col = tableHeaderLastValue[i];
				if ((col === null || col === void 0 ? void 0 : col.fixed) === "right") rightCols.push(col);
			}
			const mainColumns = tableHeaderLastValue.slice(validStartIndex, validEndIndex);
			return leftCols.concat(mainColumns).concat(rightCols);
		}
		return tableHeaderLastValue;
	});
	/**
	* tbody 行渲染的列分段（超长 colspan 优化）。
	* 修正扩展出的区域都在原始可视视口之外，非锚点单元格无需真实渲染：
	* - leftExpand（原始视口左侧扩展区）：由调用方逐行处理——锚点/被覆盖单元格保留原行为，
	*   其余连续普通单元格合并为单个 colspan 占位 td（占位相同列槽位，保持对齐）；
	* - 右侧扩展区：同样保留锚点单元格（否则其 colspan 丢失），其余连续普通单元格合并为
	*   colspan 占位 td，补齐与表头一致的列槽位数（避免 auto layout 列宽暴涨）。
	* thead 仍保持完整修正范围（锚点 colspan 需要真实列槽位）。
	* 多级表头含 spacer/分组逻辑，暂不分段（返回 null 回退完整列列表）。
	*/
	const virtualX_expandColSegments = computed(() => {
		if (!virtualX_on.value || isMultiLevelHeader.value) return null;
		const { startIndex: xStart, endIndex: xEnd } = virtualScrollX.value;
		const { startIndex: cStart, endIndex: cEnd } = virtualX_colRange.value;
		if (cStart >= xStart && cEnd <= xEnd) return null;
		const headers = tableHeaderLast.value;
		const maxIndex = headers.length;
		const vs = Math.min(cStart, maxIndex);
		const ve = Math.min(cEnd, maxIndex);
		const prefix = [];
		const suffix = [];
		for (let i = 0; i < headers.length; i++) {
			const col = headers[i];
			if (i < vs && col.fixed === "left") prefix.push(col);
			else if (i >= ve && col.fixed === "right") suffix.push(col);
		}
		const rightExpandStart = Math.min(xEnd, ve);
		return {
			prefix,
			leftExpand: headers.slice(vs, Math.min(xStart, ve)),
			viewport: headers.slice(Math.min(xStart, ve), rightExpandStart),
			rightExpand: headers.slice(rightExpandStart, ve),
			suffix,
			/** leftExpand 起始的绝对叶子列索引（mergeCells 缓存键用） */
			leftExpandStart: vs,
			/** rightExpand 起始的绝对叶子列索引（mergeCells 缓存键用） */
			rightExpandStart
		};
	});
	/**
	* 表头横向虚拟滚动：
	* - 单级表头：最后一行使用 virtualX_columnPart，其他行原样返回。
	* - 多级表头：按顶层组粒度过滤（整个组滚出才移除），保持 colSpan 稳定。
	*/
	const virtualX_tableHeaders = computed(() => {
		if (!virtualX_on.value) return tableHeaders.value;
		if (isMultiLevelHeader.value) {
			const { startIndex, endIndex } = theadVirtualX.value;
			return tableHeaders.value.map((row) => {
				return row.filter((col) => {
					if (col.fixed === "left" || col.fixed === "right") return true;
					const leafStart = col.__LF_S__ ?? 0;
					return (col.__LF_E__ ?? leafStart + 1) > startIndex && leafStart < endIndex;
				});
			});
		}
		const headers = tableHeaders.value;
		return headers.map((row, i) => i === headers.length - 1 ? virtualX_columnPart.value : row);
	});
	/** 展开行 colspan：虚拟滚动时等于所有 td 元素数量（含 spacer）之和 */
	const expandRowColspan = computed(() => {
		if (!virtualX_on.value) return tableHeaderLast.value.length;
		const spacers = virtualX_columnPart.value.filter((c) => c.__VT_C_SP__);
		return 2 + virtualX_columnPart.value.length + spacers.reduce((sum, s) => sum + Math.max(0, (s.__VT_C_SP__ ?? 0) - 1), 0);
	});
	const virtualX_offsetRight = computed(() => {
		if (!virtualX_on.value) return 0;
		const endIndex = isMultiLevelHeader.value ? theadVirtualX.value.endIndex : virtualX_colRange.value.endIndex;
		let width = 0;
		const tableHeaderLastValue = tableHeaderLast.value;
		for (let i = endIndex; i < tableHeaderLastValue.length; i++) {
			const col = tableHeaderLastValue[i];
			if (col.fixed !== "right") width += getCalculatedColWidth(col);
		}
		return width;
	});
	const getRowHeightFn = computed(() => {
		const rowHeight = props.rowHeight || 28;
		let rowHeightFn = () => rowHeight;
		if (props.autoRowHeight) {
			const tempRowHeightFn = rowHeightFn;
			rowHeightFn = (row) => getAutoRowHeight(row) || tempRowHeightFn(row);
		}
		if (hasExpandCol.value) {
			var _props$expandConfig;
			const expandedRowHeight = (_props$expandConfig = props.expandConfig) === null || _props$expandConfig === void 0 ? void 0 : _props$expandConfig.height;
			const tempRowHeightFn = rowHeightFn;
			rowHeightFn = (row) => row && row.__EXP_R__ && expandedRowHeight || tempRowHeightFn(row);
		}
		return rowHeightFn;
	});
	/**
	* 初始化虚拟滚动参数
	* @param {number} [height] 虚拟滚动的高度
	*/
	function initVirtualScroll(height) {
		initVirtualScrollY(height);
		initVirtualScrollX();
	}
	/**
	* 浅合并 patch 到 shallowRef store，且仅当任一属性值实际变化时才 triggerRef。
	* shallowRef 内部属性变更不会触发响应式，必须手动 triggerRef；但无条件触发会让
	* 「值未变」的调用也强制整表重渲染（每帧滚动多付 1~5ms 渲染成本）。
	* 本函数恢复 Vue 深响应式 ref 的 hasChanged 语义，滚动重算回到 0.02ms 级。
	*
	* silentKeys：写入 store 但不参与 triggerRef 判定的字段。滚动位置（scrollTop/scrollLeft）
	* 每帧必变且模板不直接消费，静默写入使「滚动窗口（startIndex/endIndex）未变」的帧
	* 完全跳过组件重渲染（消费方均在滚动处理函数中即时读取 .value）。
	* relative 固定模式例外：useFixedStyle 的样式计算响应式依赖滚动位置，该模式下不静默。
	*/
	function assignVs(ref, patch, silentKeys) {
		const store = ref.value;
		let changed = false;
		for (const key in patch) {
			const k = key;
			if (store[k] !== patch[k]) {
				store[k] = patch[k];
				if (!(silentKeys === null || silentKeys === void 0 ? void 0 : silentKeys.includes(k))) changed = true;
			}
		}
		if (changed) triggerRef(ref);
	}
	/**
	* 初始化Y虚拟滚动参数
	* @param {number} [height] 虚拟滚动的高度
	*/
	function initVirtualScrollY(height) {
		var _tableContainerRef$va;
		if (height !== void 0 && typeof height !== "number") {
			console.warn("initVirtualScrollY: height must be a number");
			height = 0;
		}
		const { clientHeight, scrollHeight } = tableContainerRef.value || {};
		let scrollTop = isExperimentalScrollY.value ? virtualScroll.value.scrollTop : ((_tableContainerRef$va = tableContainerRef.value) === null || _tableContainerRef$va === void 0 ? void 0 : _tableContainerRef$va.scrollTop) || 0;
		const rowHeight = getRowHeightFn.value();
		const containerHeight = height || clientHeight || 100;
		const { headless } = props;
		let pageSize = Math.ceil(containerHeight / rowHeight);
		if (!headless) {
			/** 表头高度占几行表体高度数 */
			const headerToBodyRowHeightCount = Math.floor(tableHeaderHeight.value / rowHeight);
			pageSize -= headerToBodyRowHeightCount;
		}
		const totalRowsHeight = props.autoRowHeight || hasExpandCol.value ? getRowHeightTreeCache(dataSourceCopy.value).tree.total : dataSourceCopy.value.length * rowHeight;
		const maxScrollTop = Math.max(0, totalRowsHeight + tableHeaderHeight.value - containerHeight);
		if (scrollTop > maxScrollTop)
 /** fix： 滚动条不在顶部时，表格数据变少，导致滚动条位置有误 */
		scrollTop = maxScrollTop;
		assignVs(virtualScroll, {
			rowHeight,
			containerHeight,
			pageSize,
			scrollHeight
		});
		updateVirtualScrollY(scrollTop);
	}
	function initVirtualScrollX() {
		const { clientWidth, scrollLeft, scrollWidth } = tableContainerRef.value || {};
		assignVs(virtualScrollX, {
			containerWidth: clientWidth || 200,
			scrollWidth: scrollWidth || 200
		});
		updateVirtualScrollX(scrollLeft);
	}
	let vue2ScrollYTimeout = null;
	/** 实测和手动设置的行高，仅在数据源更换时回收已移除的行键。 */
	const autoRowHeightMap = /* @__PURE__ */ new Map();
	/** 行高 Fenwick 树缓存：以 dataSourceCopy 数组引用与行高函数为缓存键，任一变化时懒重建（仿 useColWidthCache 模式） */
	let rowHeightTreeCache = {
		data: null,
		tree: new RowHeightFenwickTree(0),
		keyIndex: null,
		heightFn: null
	};
	/** 懒构建 rowKey → index 映射（仅 setAutoHeight 按 rowKey 定位或测量兜底时使用） */
	function getRowHeightKeyIndex(cache) {
		if (cache.keyIndex) return cache.keyIndex;
		const map = /* @__PURE__ */ new Map();
		const data = cache.data;
		if (data) for (let i = 0; i < data.length; i++) map.set(String(rowKeyGen(data[i])), i);
		cache.keyIndex = map;
		return map;
	}
	/**
	* 获取行高 Fenwick 树缓存。dataSourceCopy 引用或行高函数变化（如 rowHeight / expectedHeight prop 变更）时 O(n) 重建：
	* 各行高度取 getRowHeightFn(row) 当前值（实测/setAutoHeight 值 → expectedHeight → 默认行高），
	* 并顺带修剪 autoRowHeightMap（删除不在新数据中的行键，防止内存无限残留）。
	* keyIndex 不再 eager 构建：避免 50K 行首次挂载/数据替换时的大量字符串键与 Map 开销。
	*/
	function getRowHeightTreeCache(data, refreshEstimates = false) {
		const heightFn = getRowHeightFn.value;
		const sameData = rowHeightTreeCache.data === data;
		if (sameData && rowHeightTreeCache.heightFn === heightFn && !refreshEstimates) return rowHeightTreeCache;
		const len = data.length;
		const heights = new Float64Array(len);
		const seenKeys = !sameData && rowHeightTreeCache.data && autoRowHeightMap.size ? /* @__PURE__ */ new Set() : null;
		for (let i = 0; i < len; i++) {
			const row = data[i];
			heights[i] = heightFn(row);
			if (seenKeys) {
				const key = String(rowKeyGen(row));
				if (autoRowHeightMap.has(key)) seenKeys.add(key);
			}
		}
		if (seenKeys) {
			for (const key of autoRowHeightMap.keys()) if (!seenKeys.has(key)) autoRowHeightMap.delete(key);
		}
		const tree = sameData ? rowHeightTreeCache.tree : new RowHeightFenwickTree(len);
		tree.build(heights);
		rowHeightTreeCache = {
			data,
			tree,
			keyIndex: sameData ? rowHeightTreeCache.keyIndex : null,
			heightFn
		};
		return rowHeightTreeCache;
	}
	/** 内部诊断：行高缓存状态（不暴露为组件实例方法，测试用） */
	function getRowHeightCacheInfo() {
		return {
			mapSize: autoRowHeightMap.size,
			mapKeys: [...autoRowHeightMap.keys()],
			cacheSize: rowHeightTreeCache.tree.size,
			total: rowHeightTreeCache.tree.total
		};
	}
	/** 如果行高度有变化，则要调用此方法清除保存的行高 */
	function setAutoHeight(rowKey, height) {
		const key = String(rowKey);
		if (!height) autoRowHeightMap.delete(key);
		else autoRowHeightMap.set(key, height);
		const cache = rowHeightTreeCache;
		if (cache.data !== dataSourceCopy.value || !cache.heightFn) return;
		const idx = getRowHeightKeyIndex(cache).get(key);
		if (idx !== void 0) cache.tree.set(idx, getRowHeightFn.value(cache.data[idx]));
	}
	function clearAllAutoHeight() {
		autoRowHeightMap.clear();
		rowHeightTreeCache.heightFn = null;
	}
	/** 函数预估可能读取非响应式行字段或外部变量，仅在显式定位前刷新一次，滚动帧仍复用行高树。 */
	function refreshRowHeightEstimates() {
		var _props$autoRowHeight;
		if (typeof ((_props$autoRowHeight = props.autoRowHeight) === null || _props$autoRowHeight === void 0 ? void 0 : _props$autoRowHeight.expectedHeight) === "function") getRowHeightTreeCache(dataSourceCopy.value, true);
	}
	/**
	* 前 count 行的累计高度（即第 count 行（0 起始）顶部的偏移量）。
	* 固定行高直接相乘；变高/展开行直接查 Fenwick 树前缀和 O(log n)（与逐行累加同源）。
	*/
	function getRowsHeight(count) {
		const data = dataSourceCopy.value;
		const end = Math.min(count, data.length);
		if (end <= 0) return 0;
		const heightFn = getRowHeightFn.value;
		if (!props.autoRowHeight && !hasExpandCol.value) return end * heightFn();
		return getRowHeightTreeCache(data).tree.query(end);
	}
	function getAutoRowHeight(row) {
		var _props$autoRowHeight2;
		if (!row) return;
		if (autoRowHeightMap.size) {
			const storedHeight = autoRowHeightMap.get(String(rowKeyGen(row)));
			if (storedHeight) return storedHeight;
		}
		const expectedHeight = (_props$autoRowHeight2 = props.autoRowHeight) === null || _props$autoRowHeight2 === void 0 ? void 0 : _props$autoRowHeight2.expectedHeight;
		if (expectedHeight) if (typeof expectedHeight === "function") return expectedHeight(row);
		else return expectedHeight;
	}
	/** 通过滚动条位置，计算虚拟滚动的参数 */
	function updateVirtualScrollY(sTop = 0) {
		const { pageSize, scrollTop, startIndex: oldStartIndex, endIndex: oldEndIndex, containerHeight } = virtualScroll.value;
		const dataSourceCopyTemp = dataSourceCopy.value;
		const dataLength = dataSourceCopyTemp.length;
		const rowHeight = getRowHeightFn.value();
		const vsValue = {};
		const treeCache = props.autoRowHeight || hasExpandCol.value ? getRowHeightTreeCache(dataSourceCopyTemp) : null;
		const scrollHeight = (treeCache ? treeCache.tree.total : dataLength * rowHeight) + tableHeaderHeight.value;
		const { enabled: scrollbarEnable } = scrollbarOptions.value;
		if (scrollbarEnable) {
			vsValue.scrollHeight = scrollHeight;
			if (isExperimentalScrollY.value) {
				let maxTop;
				sTop = sTop < 0 ? 0 : sTop < (maxTop = scrollHeight - containerHeight) ? sTop : maxTop;
				vsValue.translateY = props.scrollRowByRow ? 0 : -(sTop % rowHeight);
			}
		}
		vsValue.scrollTop = sTop;
		assignVs(virtualScroll, vsValue, isRelativeMode.value ? void 0 : SILENT_Y_KEYS);
		if (!virtual_on.value) {
			const lastIdx = Math.max(0, dataLength - 1);
			assignVs(virtualScroll, {
				startIndex: 0,
				endIndex: lastIdx,
				offsetTop: 0,
				viewportStartIndex: 0,
				viewportEndIndex: lastIdx
			});
			return;
		}
		const { autoRowHeight, stripe, optimizeVue2Scroll } = props;
		let startIndex = 0;
		let endIndex = dataLength;
		let beyondTotal = false;
		if (treeCache) {
			const { tree } = treeCache;
			if (autoRowHeight && trRef.value) {
				const trElements = trRef.value;
				const heightFn = getRowHeightFn.value;
				for (let i = 0, len = trElements.length; i < len; i++) {
					const tr = trElements[i];
					const rowKey = tr.dataset.rowKey;
					if (!rowKey || autoRowHeightMap.has(rowKey)) continue;
					let idx = Number(tr.dataset.rowI);
					const row = dataSourceCopyTemp[idx];
					if (!Number.isInteger(idx) || !row || String(rowKeyGen(row)) !== rowKey) {
						idx = getRowHeightKeyIndex(treeCache).get(rowKey) ?? -1;
						if (idx < 0) continue;
					}
					const measuredHeight = tr.offsetHeight;
					autoRowHeightMap.set(rowKey, measuredHeight);
					if (measuredHeight) tree.set(idx, heightFn(dataSourceCopyTemp[idx]));
				}
			}
			startIndex = tree.findFirstPrefixGE(sTop);
			beyondTotal = startIndex >= dataLength;
			if (beyondTotal) startIndex = 0;
			const found = tree.findFirstPrefixGE(tree.query(startIndex + 1) + containerHeight);
			endIndex = Math.max(found, Math.min(startIndex + 1, dataLength));
		} else {
			startIndex = Math.floor(sTop / rowHeight);
			endIndex = startIndex + pageSize;
			if (startIndex === oldStartIndex && endIndex === oldEndIndex) {
				const vs = virtualScroll.value;
				if (vs.viewportStartIndex !== startIndex || vs.viewportEndIndex !== endIndex) {
					vs.viewportStartIndex = startIndex;
					vs.viewportEndIndex = endIndex;
					triggerRef(virtualScroll);
				}
				return;
			}
		}
		const viewportStartIndex = startIndex;
		const viewportEndIndex = endIndex;
		if (maxRowSpan.size) {
			let correctedStartIndex = startIndex;
			let correctedEndIndex = endIndex;
			const scanFrom = Math.max(0, startIndex - getMaxRowSpanValue() + 1);
			for (let i = startIndex - 1; i >= scanFrom; i--) {
				const row = dataSourceCopyTemp[i];
				if (!row) continue;
				const spanEndIndex = i + (maxRowSpan.get(rowKeyGen(row)) || 1);
				if (spanEndIndex > startIndex) {
					correctedStartIndex = i;
					if (spanEndIndex > endIndex) correctedEndIndex = spanEndIndex - 1;
				}
			}
			for (let i = correctedStartIndex; i < endIndex; i++) {
				const row = dataSourceCopyTemp[i];
				if (!row) continue;
				const spanEndIndex = i + (maxRowSpan.get(rowKeyGen(row)) || 1);
				if (spanEndIndex > correctedEndIndex) correctedEndIndex = Math.max(spanEndIndex - 1, correctedEndIndex);
			}
			startIndex = correctedStartIndex;
			endIndex = correctedEndIndex;
		}
		if (stripe && !isExperimentalScrollY.value && startIndex > 0 && startIndex % 2) startIndex -= 1;
		startIndex = Math.max(0, startIndex);
		endIndex = Math.min(endIndex, dataLength);
		if (startIndex >= endIndex) startIndex = Math.max(0, endIndex - pageSize);
		if (vue2ScrollYTimeout) window.clearTimeout(vue2ScrollYTimeout);
		const offsetTop = treeCache ? beyondTotal ? treeCache.tree.total : treeCache.tree.query(startIndex) : startIndex * rowHeight;
		/**
		* en:  If scroll faster than one page, roll back
		*/
		if (!optimizeVue2Scroll || sTop <= scrollTop || Math.abs(oldStartIndex - startIndex) >= pageSize) assignVs(virtualScroll, {
			startIndex,
			endIndex,
			offsetTop,
			viewportStartIndex,
			viewportEndIndex
		});
		else {
			assignVs(virtualScroll, {
				endIndex,
				viewportStartIndex,
				viewportEndIndex
			});
			vue2ScrollYTimeout = window.setTimeout(() => {
				assignVs(virtualScroll, {
					startIndex,
					offsetTop,
					viewportStartIndex,
					viewportEndIndex
				});
			}, VUE2_SCROLL_TIMEOUT_MS);
		}
	}
	let vue2ScrollXTimeout = null;
	/**
	* Calculate virtual scroll parameters based on horizontal scroll bar position
	*/
	function updateVirtualScrollX(sLeft = 0) {
		if (!props.virtualX) return;
		const tableHeaderLastValue = tableHeaderLast.value;
		const headerLength = tableHeaderLastValue === null || tableHeaderLastValue === void 0 ? void 0 : tableHeaderLastValue.length;
		if (!headerLength) return;
		const { scrollLeft, containerWidth } = virtualScrollX.value;
		let startIndex = 0;
		let offsetLeft = 0;
		/** 横向滚动时，第一列的剩余宽度 */
		let leftFirstColRestWidth = 0;
		const { nonFixedCols, leftFixedCols } = getColWidthCache(tableHeaderLastValue);
		if (nonFixedCols.length > 0 && sLeft > 0) {
			const found = binarySearch(nonFixedCols, (mid) => {
				return nonFixedCols[mid].cumWidth <= sLeft ? -1 : 1;
			});
			const idx = Math.min(found, nonFixedCols.length - 1);
			startIndex = nonFixedCols[idx].index;
			offsetLeft = idx > 0 ? nonFixedCols[idx - 1].cumWidth : 0;
			leftFirstColRestWidth = nonFixedCols[idx].cumWidth - sLeft;
		} else if (nonFixedCols.length > 0) startIndex = nonFixedCols[0].index;
		let actualLeftColWidthSum = 0;
		for (const leftCol of leftFixedCols) {
			if (leftCol.index >= startIndex) break;
			actualLeftColWidthSum += leftCol.width;
		}
		const containerW = containerWidth - actualLeftColWidthSum;
		let endIndex = headerLength;
		let endColWidthSum = leftFirstColRestWidth;
		/**
		* 这里根据 leftFirstColRestWidth 如果为0 说明开始位置恰好在单元格边界，则计算endIndex 需要从当前单元格开始。
		* 如果有值，则说明开始位置的单元格已经切了一半，需要从下一个单元格开始计算 因此startIndex + 1。
		*/
		for (let colIndex = leftFirstColRestWidth ? startIndex + 1 : startIndex; colIndex < headerLength; colIndex++) {
			const col = tableHeaderLastValue[colIndex];
			endColWidthSum += getCalculatedColWidth(col);
			if (endColWidthSum >= containerW) {
				endIndex = colIndex + 1;
				break;
			}
		}
		endIndex = Math.min(endIndex, headerLength);
		if (vue2ScrollXTimeout) window.clearTimeout(vue2ScrollXTimeout);
		const silentXKeys = isRelativeMode.value ? void 0 : SILENT_X_KEYS;
		if (!props.optimizeVue2Scroll || sLeft <= scrollLeft) assignVs(virtualScrollX, {
			startIndex,
			endIndex,
			offsetLeft,
			scrollLeft: sLeft
		}, silentXKeys);
		else {
			assignVs(virtualScrollX, {
				endIndex,
				scrollLeft: sLeft
			}, silentXKeys);
			vue2ScrollXTimeout = window.setTimeout(() => {
				assignVs(virtualScrollX, {
					startIndex,
					offsetLeft
				});
			}, VUE2_SCROLL_TIMEOUT_MS);
		}
	}
	return [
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
		getRowHeightCacheInfo
	];
}
//#endregion
//#region src/StkTable/useWheeling.ts
function useWheeling(resetDelay = 500) {
	let valueRef = false;
	let timerRef = 0;
	const get = () => valueRef;
	const set = (newValue) => {
		valueRef = newValue;
		if (newValue) {
			if (timerRef) self.clearTimeout(timerRef);
			timerRef = self.setTimeout(() => {
				valueRef = false;
				timerRef = 0;
			}, resetDelay);
		}
	};
	return [get, set];
}
//#endregion
//#region src/StkTable/StkTable.vue?vue&type=script&setup=true&lang.ts
var _hoisted_1 = ["tabindex"];
var _hoisted_2 = { key: 0 };
var _hoisted_3 = ["onClick", "onKeydown"];
var _hoisted_4 = ["onMousedown"];
var _hoisted_5 = { class: "table-header-title" };
var _hoisted_6 = ["onMousedown"];
var _hoisted_7 = ["colspan"];
var _hoisted_8 = ["title"];
var _hoisted_9 = { key: 0 };
var _hoisted_10 = ["colspan"];
var _hoisted_11 = ["colspan"];
var _hoisted_12 = {
	class: "table-cell-wrapper",
	tabindex: "-1"
};
var _hoisted_13 = ["colspan"];
var _hoisted_14 = ["colspan"];
var _hoisted_15 = ["title"];
var _hoisted_16 = {
	key: 2,
	class: "table-cell-wrapper",
	tabindex: "-1"
};
var _hoisted_17 = ["title"];
var _hoisted_18 = { key: 2 };
var _hoisted_19 = ["data-above-count"];
var _hoisted_20 = ["data-below-count"];
//#endregion
//#region src/StkTable/StkTable.vue
var StkTable_default = /* @__PURE__ */ defineComponent({
	name: "StkTable",
	directives: { cellText: vCellText },
	props: {
		width: { default: "" },
		minWidth: { default: "" },
		maxWidth: { default: "" },
		stripe: {
			type: Boolean,
			default: false
		},
		fixedMode: {
			type: Boolean,
			default: false
		},
		headless: {
			type: Boolean,
			default: false
		},
		theme: { default: "light" },
		rowHeight: { default: 28 },
		autoRowHeight: {
			type: [Boolean, Object],
			default: () => false
		},
		rowHover: {
			type: Boolean,
			default: true
		},
		rowActive: {
			type: [Boolean, Object],
			default: () => DEFAULT_ROW_ACTIVE_CONFIG
		},
		rowCurrentRevokable: {
			type: Boolean,
			default: true
		},
		headerRowHeight: { default: 28 },
		footerRowHeight: { default: 28 },
		virtual: {
			type: Boolean,
			default: false
		},
		virtualX: {
			type: Boolean,
			default: false
		},
		columns: { default: () => [] },
		dataSource: { default: () => [] },
		rowKey: {
			type: [
				String,
				Number,
				Function
			],
			default: ""
		},
		colKey: {
			type: [
				String,
				Number,
				Function
			],
			default: void 0
		},
		emptyCellText: {
			type: [String, Function],
			default: "--"
		},
		noDataFull: {
			type: Boolean,
			default: false
		},
		showNoData: {
			type: Boolean,
			default: true
		},
		sortRemote: {
			type: Boolean,
			default: false
		},
		showHeaderOverflow: {
			type: Boolean,
			default: false
		},
		showOverflow: {
			type: Boolean,
			default: false
		},
		showTrHoverClass: {
			type: Boolean,
			default: false
		},
		cellHover: {
			type: Boolean,
			default: false
		},
		cellActive: {
			type: Boolean,
			default: false
		},
		selectedCellRevokable: {
			type: Boolean,
			default: true
		},
		areaSelection: {
			type: [Boolean, Object],
			default: false
		},
		headerDrag: {
			type: [Boolean, Object],
			default: () => false
		},
		rowClassName: {
			type: Function,
			default: () => ""
		},
		colResizable: {
			type: [Boolean, Object],
			default: () => false
		},
		colMinWidth: { default: 10 },
		bordered: {
			type: [Boolean, String],
			default: true
		},
		autoResize: {
			type: [Boolean, Function],
			default: true
		},
		fixedColShadow: {
			type: Boolean,
			default: false
		},
		optimizeVue2Scroll: {
			type: Boolean,
			default: false
		},
		sortConfig: { default: () => DEFAULT_SORT_CONFIG },
		hideHeaderTitle: {
			type: [Boolean, Array],
			default: false
		},
		highlightConfig: { default: () => ({}) },
		seqConfig: { default: () => ({}) },
		expandConfig: { default: () => ({}) },
		dragRowConfig: { default: () => ({}) },
		treeConfig: { default: () => ({}) },
		viewTransition: {
			type: [Boolean, Object],
			default: true
		},
		cellFixedMode: { default: "sticky" },
		smoothScroll: {
			type: Boolean,
			default: DEFAULT_SMOOTH_SCROLL
		},
		scrollRowByRow: {
			type: [Boolean, String],
			default: false
		},
		scrollbar: {
			type: [Boolean, Object],
			default: false
		},
		experimental: { default: () => ({}) },
		flash: {
			type: Boolean,
			default: false
		},
		footerData: { default: () => [] },
		footerConfig: { default: () => ({ position: "bottom" }) }
	},
	emits: [
		"sort-change",
		"row-click",
		"current-change",
		"cell-selected",
		"row-dblclick",
		"header-row-menu",
		"row-menu",
		"cell-click",
		"cell-mouseenter",
		"cell-mouseleave",
		"cell-mouseover",
		"cell-mousedown",
		"header-cell-click",
		"scroll",
		"scroll-x",
		"col-order-change",
		"th-drag-start",
		"th-drop",
		"row-order-change",
		"col-resize",
		"toggle-row-expand",
		"toggle-tree-expand",
		"area-selection-change",
		"filter-change",
		"update:columns"
	],
	setup(__props, { expose: __expose, emit: __emit }) {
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
		const stkTableId = createStkTableId();
		/**
		* props cannot be placed in a separate file. It will cause compilation errors with vue 2.7 compiler.
		*/
		const props = __props;
		const emits = __emit;
		const tableContainerRef = ref();
		const tableScrollContainerRef = ref();
		const colResizeIndicatorRef = ref();
		const trRef = ref();
		/** FLIP 位移动画：列/行交换与展开收起的真实位移过渡（不依赖 View Transitions） */
		const runFlip = useFlip(props, tableContainerRef);
		provide("stkTheme", computed(() => props.theme));
		provide(STK_TABLE_INSTANCE_KEY, getCurrentInstance());
		/** 是否使用 relative 固定头和列 */
		const isRelativeMode = ref(IS_LEGACY_MODE ? true : props.cellFixedMode === "relative");
		/** 表格底部是否吸附在顶部 */
		const isFooterTop = computed(() => {
			var _props$footerConfig;
			return ((_props$footerConfig = props.footerConfig) === null || _props$footerConfig === void 0 ? void 0 : _props$footerConfig.position) === "top";
		});
		/** 表格底部标签名：顶部吸附用 tbody，底部吸附用 tfoot */
		const footerTagName = computed(() => isFooterTop.value ? "tbody" : "tfoot");
		/**
		* 当前选中的一行
		* - shallowRef： 使 currentRow.value === row 地址相同。防止rowKeyGen 的WeakMap key不一致。
		*/
		const currentRow = shallowRef();
		/**
		* 保存当前选中行的key<br>
		* 原因：vue3 不用ref包dataSource时，row为原始对象，与currentItem（Ref）相比会不相等。
		*/
		const currentRowKey = ref();
		/** 当前选中的单元格key  */
		const currentSelectedCellKey = ref();
		/** 当前hover行 */
		let currentHoverRow = null;
		/** 当前hover的行的key */
		const currentHoverRowKey = ref(null);
		const hoverTitleTarget = shallowRef(null);
		/** 当前hover的列的key */
		const [tableHeaders, tableHeadersForCalc, dealColumns] = useTableColumns(props.virtualX, isRelativeMode);
		const filterStatus = ref({});
		/** 最后一行的tableHeaders.内容是 props.columns 的引用集合  */
		const tableHeaderLast = computed(() => tableHeadersForCalc.value.slice(-1)[0] || []);
		const isTreeData = computed(() => {
			return props.columns.some((col) => col.type === "tree-node");
		});
		const rowActiveProp = computed(() => {
			const { rowActive } = props;
			if (typeof rowActive === "boolean") return {
				...DEFAULT_ROW_ACTIVE_CONFIG,
				enabled: rowActive ?? true,
				revokable: Boolean(props.rowCurrentRevokable)
			};
			else return {
				...DEFAULT_ROW_ACTIVE_CONFIG,
				...rowActive
			};
		});
		const dataSourceCopy = shallowRef([]);
		/** 空数据态：computed 等值短路，dataSource 替换但非空时不触发整表重渲染（DOM tbody 自行增量更新） */
		const noDataVisible = computed(() => !dataSourceCopy.value || !dataSourceCopy.value.length);
		const rowKeyGenComputed = computed(() => {
			const { rowKey } = props;
			if (typeof rowKey === "function") return (row) => rowKey(row);
			else return (row) => row[rowKey];
		});
		const colKeyGen = computed(() => {
			const { colKey } = props;
			if (colKey === void 0) return (col) => col.key || col.dataIndex;
			else if (typeof colKey === "function") return (col) => colKey(col);
			else return (col) => col[colKey];
		});
		const getEmptyCellText = computed(() => {
			const { emptyCellText } = props;
			if (typeof emptyCellText === "string") return () => emptyCellText;
			else return (col, row) => emptyCellText({
				row,
				col
			});
		});
		/**
		* 普通单元格显示文本：在渲染阶段完成序列化，让对象值的嵌套属性也进入响应式依赖追踪，
		* 指令只负责复用 Text 节点写入最终字符串。
		*/
		function getCellText(row, col) {
			return stringifyCellText(row && row[col.dataIndex] != null ? row[col.dataIndex] : getEmptyCellText.value(col, row));
		}
		/** scroll-row-by-row total-height */
		const SRBRTotalHeight = computed(() => {
			if (!isSRBRActive.value || !props.virtual) return 0;
			const bodyHeight = dataSourceCopy.value.length * virtualScroll.value.rowHeight;
			if (!isNativeRowDrag.value) return bodyHeight + tableHeaderHeight.value;
			return bodyHeight + (props.headless ? 0 : tableHeaderHeight.value) + props.footerData.length * Number(props.footerRowHeight);
		});
		const SRBRBottomHeight = computed(() => {
			if (!isSRBRActive.value || !props.virtual || isNativeRowDrag.value) return 0;
			const { containerHeight, rowHeight } = virtualScroll.value;
			return (containerHeight - tableHeaderHeight.value) % rowHeight;
		});
		const scrollbarOptions = computed(() => {
			const options = typeof props.scrollbar === "object" ? props.scrollbar : void 0;
			const mode = options ? options.enabled === false ? "native" : options.mode ?? "dom" : props.scrollbar === true ? "dom" : "native";
			return {
				minHeight: 20,
				minWidth: 20,
				width: 8,
				height: 8,
				...options,
				mode,
				enabled: mode !== "native"
			};
		});
		const isExperimentalScrollY = computed(() => {
			var _scrollbarOptions$val, _props$experimental;
			if (((_scrollbarOptions$val = scrollbarOptions.value) === null || _scrollbarOptions$val === void 0 ? void 0 : _scrollbarOptions$val.enabled) && props.scrollRowByRow) return true;
			return (_props$experimental = props.experimental) === null || _props$experimental === void 0 ? void 0 : _props$experimental.scrollY;
		});
		const rowKeyGenCache = /* @__PURE__ */ new WeakMap();
		const [sortStates, sortCol, onColumnSort, setSorter, resetSorter, getSortColumns, dealDefaultSorter, getColumnSortState, sortData] = useSorter(props, emits, colKeyGen, tableHeaderLast, dataSourceCopy, initDataSource, onDataSourceChange);
		let nativeRowDragStart = 0;
		const nativeRowDragScrollTop = ref(0);
		const [isSRBRActive] = useScrollRowByRow(props, tableContainerRef, startNativeRowDrag, endNativeRowDrag);
		const canPreserveNativeRowDragOffset = computed(() => props.scrollRowByRow === "scrollbar" && virtual_on.value && !isExperimentalScrollY.value && !isRelativeMode.value && !props.autoRowHeight && !tableHeaderLast.value.some((col) => col.type === "expand"));
		const isNativeRowDrag = computed(() => isSRBRActive.value && canPreserveNativeRowDragOffset.value);
		const nativeRowDragStyle = computed(() => {
			if (!isNativeRowDrag.value) return;
			return { top: `${virtualScroll.value.offsetTop - nativeRowDragScrollTop.value}px` };
		});
		function startNativeRowDrag(container) {
			if (!canPreserveNativeRowDragOffset.value) return;
			nativeRowDragStart = container.scrollTop;
			nativeRowDragScrollTop.value = nativeRowDragStart;
			updateVirtualScrollY(nativeRowDragStart);
		}
		function updateNativeRowDrag(container, scrollTop) {
			const { rowHeight } = virtualScroll.value;
			const atEdge = scrollTop <= 0 || scrollTop >= container.scrollHeight - container.clientHeight;
			const rowDelta = Math.trunc((scrollTop - nativeRowDragStart) / rowHeight);
			nativeRowDragScrollTop.value = atEdge ? scrollTop : nativeRowDragStart + rowDelta * rowHeight;
			updateVirtualScrollY(nativeRowDragScrollTop.value);
		}
		function endNativeRowDrag(container) {
			if (!isNativeRowDrag.value || !tableScrollContainerRef.value) return;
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
		const [virtualScroll, virtualScrollX, virtual_on, virtual_dataSourcePart, virtual_offsetBottom, virtualX_on, virtualX_offsetRight, tableHeaderHeight, initVirtualScroll, initVirtualScrollY, initVirtualScrollX, updateVirtualScrollY, updateVirtualScrollX, setAutoHeight, clearAllAutoHeight, getRowsHeight, refreshRowHeightEstimates, clearColWidthCache, virtualX_tableHeaders, expandRowColspan, theadVirtualX, virtualX_columnPart, virtualX_expandColSegments, getRowHeightCacheInfo] = useVirtualScroll(props, tableContainerRef, trRef, dataSourceCopy, tableHeaderLast, tableHeaders, rowKeyGen, maxRowSpan, getMaxRowSpanValue, scrollbarOptions, isExperimentalScrollY, isRelativeMode, mergeCellsCache);
		/** requestAnimationFrame throttled version of updateVirtualScrollY for smoother wheel scrolling */
		const rafUpdateVirtualScrollYForWheel = rafThrottle(updateVirtualScrollY);
		const [scrollbar, showScrollbar, onVerticalScrollbarMouseDown, onHorizontalScrollbarMouseDown, updateCustomScrollbar, nativeX, nativeY, nativeRange, onNativeScrollbarScroll] = useScrollbar(props, tableContainerRef, virtualScroll, virtualScrollX, updateVirtualScrollY, scrollbarOptions, isExperimentalScrollY, updateVirtualScrollX);
		/** 接收 NativeScrollbarLayer 内部代理滚动区的 DOM 引用，交给 useScrollbar 同步滚动位置 */
		function onNativeScrollbarRefs(refs) {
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
			const viewportCount = Math.min(part.length, Math.max(0, viewportEndIndex - startIndex + 1));
			const count = part.length - viewportCount;
			if (count <= 0) return 0;
			for (let i = viewportCount; i < part.length; i++) {
				var _part$i;
				if ((_part$i = part[i]) === null || _part$i === void 0 ? void 0 : _part$i.__EXP_R__) return 0;
			}
			return count;
		});
		const [hiddenCellMap, mergeCellsWrapper, hoverMergedCells, activeMergedCells, aboveViewportColumnMap, aboveEmptyBlocks, belowPhSegments] = useMergeCells(computed(() => props.rowHover ? currentHoverRowKey.value : null), computed(() => rowActiveProp.value.enabled ? currentRowKey.value : void 0), tableHeaderLast, rowKeyGen, colKeyGen, virtual_dataSourcePart, virtualScroll, virtualX_columnPart, dataSourceCopy, mergeCellsCache, canMergeEmptyRows, belowViewportRowCount);
		const getFixedColPosition = useGetFixedColPosition(tableHeadersForCalc, colKeyGen);
		const getFixedStyle = useFixedStyle(props, isRelativeMode, getFixedColPosition, virtualScroll, virtualScrollX, virtualX_on, virtualX_offsetRight);
		const [highlightSteps, setHighlightDimRow, setHighlightDimCell] = useHighlight(props, stkTableId, tableContainerRef);
		function getRowIndex(row) {
			const targetKey = rowKeyGen(row);
			return dataSourceCopy.value.findIndex((item) => rowKeyGen(item) === targetKey);
		}
		function getColumnIndex(column) {
			const targetKey = colKeyGen.value(column);
			return tableHeaderLast.value.findIndex((item) => colKeyGen.value(item) === targetKey);
		}
		const { config: areaSelectionConfig, isSelecting: isAreaSelecting, onMD: onSelectionMouseDown, get: getSelectedArea, set: setAreaSelection, clear: clearSelectedArea, copy: copySelectedArea } = ON_DEMAND_FEATURE[useAreaSelectionName](props, emits, tableContainerRef, dataSourceCopy, tableHeaderLast, colKeyGen, cellKeyGen, scrollTo, virtualScroll, virtualScrollX, getRowIndex, getColumnIndex);
		/** 键盘箭头滚动 */
		useKeyboardArrowScroll(tableContainerRef, props, scrollTo, virtualScroll, virtualScrollX, tableHeaders, virtual_on, areaSelectionConfig);
		/** 固定列处理 */
		const [fixedCols, fixedColClassMap, updateFixedShadow] = useFixedCol(props, colKeyGen, getFixedColPosition, tableHeaders, tableHeadersForCalc, tableContainerRef);
		if (props.autoResize) useAutoResize(tableContainerRef, () => {
			initVirtualScroll();
			updateFixedShadow();
			updateCustomScrollbar();
		}, props, 200);
		const [colResizeOn, isColResizing, onThResizeMouseDown] = useColResize(props, emits, tableContainerRef, tableHeaderLast, colResizeIndicatorRef, colKeyGen, fixedCols, clearColWidthCache, runFlip);
		const [toggleExpandRow, setRowExpand] = useRowExpand(emits, dataSourceCopy, rowKeyGen, onDataSourceChange, runFlip);
		const [toggleTreeNode, setTreeExpand, flatTreeData, isTreeExpandable, reloadTreeNode] = useTree(props, dataSourceCopy, rowKeyGen, emits, onDataSourceChange, runFlip);
		/** style cache */
		const paddingTopStyle = computed(() => `height:${virtualScroll.value.offsetTop}px`);
		const offsetBottomStyle = computed(() => `height:${virtual_offsetBottom.value}px`);
		const SRBRBottomStyle = computed(() => `height:${SRBRBottomHeight.value}px`);
		/** SSR 下指令钩子不执行，保留模板插值作为服务端渲染输出 */
		const isServer = typeof window === "undefined";
		/** tbody 渲染项：数据行 | 视口上方合并占位段 | 视口下方合并占位段 */
		const rowDomKeyMap = /* @__PURE__ */ new Map();
		const freeRowDomKeys = [];
		let nextRowDomKey = 1;
		function assignRowDomKeys(items) {
			const rowKeys = /* @__PURE__ */ new Set();
			for (let i = 0; i < items.length; i++) {
				const item = items[i];
				if (item.type === "row") rowKeys.add(item.key);
			}
			if (rowDomKeyMap.size) {
				for (const [key, domKey] of rowDomKeyMap) if (!rowKeys.has(key)) {
					freeRowDomKeys.push(domKey);
					rowDomKeyMap.delete(key);
				}
			}
			for (let i = 0; i < items.length; i++) {
				const item = items[i];
				if (item.type !== "row") continue;
				let domKey = rowDomKeyMap.get(item.key);
				if (domKey === void 0) {
					domKey = freeRowDomKeys.length ? freeRowDomKeys.shift() : nextRowDomKey++;
					rowDomKeyMap.set(item.key, domKey);
				}
				item.domKey = domKey;
			}
		}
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
		const aboveRenderParts = computed(() => {
			const aboveCount = aboveViewportRowCount.value;
			if (aboveCount <= 0) return [];
			const part = virtual_dataSourcePart.value;
			const blocks = aboveEmptyBlocks.value;
			const { startIndex } = virtualScroll.value;
			const items = [];
			let i = 0;
			let blockIdx = 0;
			while (i < aboveCount) {
				const block = blocks[blockIdx];
				if (block && block.start === startIndex + i) {
					items.push({
						type: "above-ph",
						count: block.count,
						key: `vt-above-ph-${i}`
					});
					i += block.count;
					blockIdx++;
				} else {
					const row = part[i];
					items.push({
						type: "row",
						row,
						rowIndex: i,
						key: rowKeyGen(row)
					});
					i++;
				}
			}
			return items;
		});
		/**
		* tbody 渲染列表（异构）：视口上方段 + 视口行 + 视口下方占位段。
		* 不允许合并时退化为全量数据行列表。
		*/
		const bodyRenderItems = computed(() => {
			const part = virtual_dataSourcePart.value;
			const items = aboveRenderParts.value.slice();
			const rowEnd = part.length - belowViewportRowCount.value;
			for (let i = aboveViewportRowCount.value; i < rowEnd; i++) {
				const row = part[i];
				items.push({
					type: "row",
					row,
					rowIndex: i,
					key: rowKeyGen(row)
				});
			}
			const belowSegs = belowPhSegments.value;
			for (let i = 0; i < belowSegs.length; i++) items.push({
				type: "below-ph",
				count: belowSegs[i].count,
				key: `vt-below-ph-${i}`
			});
			assignRowDomKeys(items);
			return items;
		});
		/** 行高 CSS 变量：仅在 DOM tbody 路径使用 computed 等值短路，避免 virtualScroll triggerRef 在窗口变化时触发整表重渲染 */
		const rowHeightCss = computed(() => props.autoRowHeight ? void 0 : virtualScroll.value.rowHeight + "px");
		watch(() => props.columns, () => {
			handleDealColumns();
			updateMaxRowSpan();
			nextTick(() => {
				initVirtualScrollX();
				updateFixedShadow();
				updateCustomScrollbar();
			});
		});
		watch(() => props.virtual, () => {
			nextTick(initVirtualScrollY);
		});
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
		watch(() => {
			var _props$expandConfig;
			return `${props.rowHeight}|${props.headerRowHeight}|${props.footerRowHeight}|${(_props$expandConfig = props.expandConfig) === null || _props$expandConfig === void 0 ? void 0 : _props$expandConfig.height}`;
		}, () => nextTick(initVirtualScrollY));
		watch(() => props.virtualX, () => {
			handleDealColumns();
			nextTick(() => {
				initVirtualScrollX();
				updateFixedShadow();
			});
		});
		watch(() => props.dataSource, (val) => {
			updateDataSource(val);
		});
		watch(() => props.fixedColShadow, () => updateFixedShadow());
		handleDealColumns();
		initDataSource();
		updateMaxRowSpan();
		onMounted(() => {
			initVirtualScroll();
			updateFixedShadow();
			dealDefaultSorter();
		});
		async function onDataSourceChange() {
			updateMaxRowSpan();
			await nextTick();
			initVirtualScrollY();
			updateCustomScrollbar();
		}
		function initDataSource(v = props.dataSource, option) {
			let dataSourceTemp = v.slice();
			if (!props.sortRemote || (option === null || option === void 0 ? void 0 : option.forceSort)) dataSourceTemp = sortData(dataSourceTemp);
			if (isTreeData.value) dataSourceTemp = flatTreeData(dataSourceTemp);
			dataSourceTemp = filterDataSource(dataSourceTemp);
			dataSourceCopy.value = dataSourceTemp;
		}
		function setFilter(status, option) {
			status = status || {};
			filterStatus.value = status;
			if (!(option === null || option === void 0 ? void 0 : option.remote)) {
				initDataSource();
				onDataSourceChange();
			}
			if (!(option === null || option === void 0 ? void 0 : option.silent)) emits("filter-change", status);
		}
		function filterDataSource(dataSource) {
			const filterKeys = Object.keys(filterStatus.value);
			if (!(filterKeys === null || filterKeys === void 0 ? void 0 : filterKeys.length)) return dataSource;
			let result = dataSource;
			for (const key of filterKeys) {
				const { value, filter } = filterStatus.value[key];
				if (!(value === null || value === void 0 ? void 0 : value.length)) continue;
				result = result.filter((row) => {
					const cellValue = row[key];
					if (filter) return filter({
						row,
						cellValue,
						filterValues: value
					});
					return value.some((v) => filterValueEqual(cellValue, v));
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
		function updateDataSource(val) {
			if (!Array.isArray(val)) {
				console.warn("invalid dataSource");
				return;
			}
			let needInitVirtualScrollY = false;
			if (dataSourceCopy.value.length !== val.length) needInitVirtualScrollY = true;
			initDataSource(val);
			updateMaxRowSpan();
			if (!val.length) clearSelectedArea();
			if (needInitVirtualScrollY) nextTick(() => initVirtualScrollY());
			nextTick(updateCustomScrollbar);
		}
		/** tr key */
		function rowKeyGen(row) {
			if (!row) return row;
			let key = rowKeyGenCache.get(row);
			if (key !== void 0) return key;
			const cachedRowKey = row.__R_K__;
			if (cachedRowKey !== void 0) {
				rowKeyGenCache.set(row, cachedRowKey);
				return cachedRowKey;
			}
			key = rowKeyGenComputed.value(row);
			if (key === void 0) key = Math.random().toString(36).slice(2);
			rowKeyGenCache.set(row, key);
			return key;
		}
		/** td key */
		function cellKeyGen(row, col) {
			return rowKeyGen(row) + "--" + colKeyGen.value(col);
		}
		const cellStyleMap = computed(() => {
			const thMap = /* @__PURE__ */ new Map();
			const tdMap = /* @__PURE__ */ new Map();
			const tfMap = /* @__PURE__ */ new Map();
			const { virtualX } = props;
			const headers = tableHeaders.value;
			const colKeyGenValue = colKeyGen.value;
			for (let depth = 0, depthLen = headers.length; depth < depthLen; depth++) {
				const cols = headers[depth];
				for (let i = 0, colsLen = cols.length; i < colsLen; i++) {
					const col = cols[i];
					const width = virtualX ? getCalculatedColWidth(col) + "px" : transformWidthToStr(col.width);
					const minWidthStr = transformWidthToStr(col.minWidth);
					const maxWidthStr = transformWidthToStr(col.maxWidth);
					let styleStr = "";
					if (width) styleStr += `--cw:${width}`;
					if (minWidthStr) styleStr += `;min-width:${minWidthStr}`;
					if (maxWidthStr) styleStr += `;max-width:${maxWidthStr}`;
					const colKey = colKeyGenValue(col);
					thMap.set(colKey, styleStr + ";" + getFixedStyle(TagType.TH, col, depth));
					tdMap.set(colKey, styleStr + ";" + getFixedStyle(TagType.TD, col, depth));
					tfMap.set(colKey, "position:sticky;" + styleStr + ";" + getFixedStyle(TagType.TF, col, depth));
				}
			}
			return {
				[TagType.TH]: thMap,
				[TagType.TD]: tdMap,
				[TagType.TF]: tfMap
			};
		});
		/** 普通定高虚拟行共用列样式，行组件独立追踪单元格值。 */
		const plainBodyCells = computed(() => {
			if (!virtual_on.value || props.virtualX || props.autoRowHeight || props.cellActive) return;
			const columns = tableHeaderLast.value;
			if (columns.some((col) => col.type || col.mergeCells || col.customCell)) return;
			const styles = cellStyleMap.value[TagType.TD];
			const fixedClasses = fixedColClassMap.value;
			return columns.map((col) => {
				const key = colKeyGen.value(col);
				return {
					col,
					key,
					className: getTDBaseClass(col, fixedClasses.get(key)),
					style: styles.get(key)
				};
			});
		});
		/** 可选 DOM tbody 渲染 feature：未注册或 flash=false 时返回 disabled，模板路径完全不变 */
		const virtualX_offsetLeft = computed(() => theadVirtualX.value.offsetLeft);
		const { enabled: flashEnabled, tbodyRef: flashTbodyRef } = ON_DEMAND_FEATURE[useFlashName]({
			props,
			trRef,
			tableHeaderLast,
			dataSourceCopy,
			bodyRenderItems,
			virtual_on,
			virtualX_on,
			virtualX_offsetLeft,
			virtualX_offsetRight,
			isExperimentalScrollY,
			isSRBRActive,
			paddingTopStyle,
			offsetBottomStyle,
			SRBRBottomHeight,
			SRBRBottomStyle,
			maxRowSpan,
			colKeyGen,
			cellStyleMap,
			fixedColClassMap,
			currentSelectedCellKey,
			getTRProps,
			getTDProps,
			getBodyColumns,
			shouldHideCell,
			getEmptyCellText,
			getAbsoluteRowIndex,
			isTreeExpandable
		});
		const flashVirtualY = computed(() => flashEnabled.value && virtual_on.value && !props.virtualX && !props.autoRowHeight && !props.scrollRowByRow && !props.optimizeVue2Scroll && !isExperimentalScrollY.value && !isRelativeMode.value && scrollbarOptions.value.mode === "native" && !tableHeaderLast.value.some((col) => col.mergeCells));
		/**
		* Flash 行级 flex 布局：把 table 行拆成独立 flex 容器，避免每次单元格文本更新触发整张 table 重新布局。
		* 仅用于横向虚拟滚动的简单定高表格（显式列宽、单级表头、无合并单元格/表尾），
		* 行左右占位 td 宽度由 Flash 渲染器与表头同步写入；其余场景保持原生 table 布局。
		*/
		const flashFlexRowLayout = computed(() => flashEnabled.value && virtualX_on.value && !isRelativeMode.value && !props.autoRowHeight && !props.width && !props.minWidth && !props.maxWidth && tableHeaders.value.length <= 1 && !props.footerData.length && !tableHeaderLast.value.some((col) => col.mergeCells || (col.__R_SP__ ?? 1) > 1 || (col.__C_SP__ ?? 1) > 1));
		/**
		* fixed 模式下 colgroup 中单个 col 的样式。
		* 仅取叶子列的 width（与 cellStyleMap 中 --cw 保持一致）；未设置 width 的列不声明宽度，
		* 由 table-layout:fixed 将剩余空间平分，符合“一列固定、其余列平分”的预期。
		*/
		function getColGroupColStyle(col) {
			const width = transformWidthToStr(col.width);
			return width ? `width:${width}` : null;
		}
		function getAbsoluteRowIndex(rowIndex) {
			return rowIndex + virtualScroll.value.startIndex;
		}
		function shouldHideCell(row, col) {
			var _hiddenCellMap$value$;
			if (!hiddenCellMap.value || !row) return;
			return (_hiddenCellMap$value$ = hiddenCellMap.value[rowKeyGen(row)]) === null || _hiddenCellMap$value$ === void 0 ? void 0 : _hiddenCellMap$value$.has(colKeyGen.value(col));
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
		function getBodyColumns(row, rowIndex) {
			if (!row) return virtualX_columnPart.value;
			if (canMergeEmptyRows.value) {
				const { startIndex, viewportStartIndex, viewportEndIndex } = virtualScroll.value;
				const aboveCount = viewportStartIndex - startIndex;
				if (aboveCount > 0 && rowIndex < aboveCount) return aboveViewportColumnMap.value.get(rowKeyGen(row)) || virtualX_columnPart.value;
				if (startIndex + rowIndex > viewportEndIndex) return [];
			}
			const segments = virtualX_expandColSegments.value;
			if (!segments) return virtualX_columnPart.value;
			return buildExpandColumns(row, rowIndex, segments);
		}
		/**
		* 行内是否存在实际渲染的单元格（含 spacer/占位 td）。
		* 全空行（如视口上方保留行）不能再渲染 vt-x-left/vt-x-right 占位 td：
		* table auto layout 会把它们放进前两列，右占位宽度落入普通列导致列宽暴涨、表格内容被挤出视口。
		*/
		function hasRenderableBodyCells(row, rowIndex) {
			const cols = getBodyColumns(row, rowIndex);
			for (let i = 0; i < cols.length; i++) {
				const col = cols[i];
				if (col.__VT_C_SP__ || col.__VT_PH__) return true;
				if (!shouldHideCell(row, col)) return true;
			}
			return false;
		}
		/**
		* 超长 colspan 优化：收缩修正扩展区域（virtualX_expandColSegments）内的行渲染列列表。
		* 左右扩展区均保留合并锚点，跳过被覆盖的单元格，连续普通列用 colspan 占位，保持与表头对齐。
		*/
		function buildExpandColumns(row, rowIndex, segments) {
			var _hiddenCellMap$value;
			const { prefix, leftExpand, viewport, rightExpand, suffix, leftExpandStart, rightExpandStart } = segments;
			const result = prefix.slice();
			const hiddenSet = (_hiddenCellMap$value = hiddenCellMap.value) === null || _hiddenCellMap$value === void 0 ? void 0 : _hiddenCellMap$value[rowKeyGen(row)];
			const colKeyGenValue = colKeyGen.value;
			const absRowIndex = (virtual_on.value ? virtualScroll.value.startIndex : 0) + rowIndex;
			function appendExpandColumns(columns, start) {
				let run = 0;
				for (let i = 0; i < columns.length; i++) {
					const col = columns[i];
					if (hiddenSet && hiddenSet.has(colKeyGenValue(col))) continue;
					if (col.mergeCells) {
						const { colspan, rowspan } = mergeCellsCache.getMergeCellsResult(row, col, absRowIndex, col.__LF_S__ ?? start + i);
						if (colspan > 1 || rowspan > 1) {
							if (run > 0) {
								result.push({ __VT_PH__: run });
								run = 0;
							}
							result.push(col);
							continue;
						}
					}
					run++;
				}
				if (run > 0) result.push({ __VT_PH__: run });
			}
			appendExpandColumns(leftExpand, leftExpandStart);
			result.push(...viewport);
			appendExpandColumns(rightExpand, rightExpandStart);
			result.push(...suffix);
			return result;
		}
		/** th title */
		function getHeaderTitle(col) {
			const colKey = colKeyGen.value(col);
			if (props.hideHeaderTitle === true || Array.isArray(props.hideHeaderTitle) && props.hideHeaderTitle.includes(colKey)) return "";
			return col.title || "";
		}
		function getTRProps(row, index) {
			var _props$expandConfig2;
			const rowIndex = getAbsoluteRowIndex(index);
			const rowKey = rowKeyGen(row);
			let cls = props.rowClassName(row, rowIndex) || "";
			if (row === null || row === void 0 ? void 0 : row.__EXP__) cls += (cls && " ") + "expanded";
			if (row === null || row === void 0 ? void 0 : row.__EXP_R__) cls += (cls && " ") + "expanded-row";
			if (row === null || row === void 0 ? void 0 : row.__T_LOADING__) cls += (cls && " ") + "is-tree-loading";
			if (currentRowKey.value === rowKey || row === currentRow.value) cls += (cls && " ") + "active";
			if (props.showTrHoverClass && (rowKey === currentHoverRowKey.value || row === currentHoverRow)) cls += (cls && " ") + "hover";
			const result = {
				id: stkTableId + "-" + rowKey,
				"data-row-key": rowKey,
				"data-row-i": rowIndex,
				class: cls,
				style: null
			};
			if ((row === null || row === void 0 ? void 0 : row.__EXP_R__) && props.virtual && ((_props$expandConfig2 = props.expandConfig) === null || _props$expandConfig2 === void 0 ? void 0 : _props$expandConfig2.height)) {
				var _props$expandConfig3;
				result.style = `--row-height: ${(_props$expandConfig3 = props.expandConfig) === null || _props$expandConfig3 === void 0 ? void 0 : _props$expandConfig3.height}px`;
			}
			return result;
		}
		function getTHProps(col) {
			const colKey = colKeyGen.value(col);
			const sortState = getColumnSortState(colKey);
			const isSorted = !!sortState && sortState.order !== null;
			return {
				"data-col-key": colKey,
				draggable: Boolean(isHeaderDraggable(col)),
				rowspan: col.__R_SP__,
				colspan: col.__C_SP__,
				style: cellStyleMap.value[TagType.TH].get(colKey),
				title: getHeaderTitle(col),
				tabindex: col.sorter ? 0 : void 0,
				class: (() => {
					let c = col.sorter ? "sortable" : "";
					if (isSorted) c += (c && " ") + ("sorter-" + (sortState === null || sortState === void 0 ? void 0 : sortState.order));
					if (col.headerClassName) c += (c && " ") + col.headerClassName;
					const fixedCls = fixedColClassMap.value.get(colKey);
					if (fixedCls) c += (c && " ") + fixedCls;
					if (col.headerAlign === "left") c += (c && " ") + "text-l";
					else if (col.headerAlign === "right") c += (c && " ") + "text-r";
					else if (col.headerAlign === "center") c += (c && " ") + "text-c";
					return c;
				})()
			};
		}
		function getTFProps(col) {
			const colKey = colKeyGen.value(col);
			let cls = col.className || "";
			const fixedCls = fixedColClassMap.value.get(colKey);
			if (fixedCls) cls += (cls && " ") + fixedCls;
			if (col.type === "seq") cls += (cls && " ") + "seq-column";
			if (col.align === "center") cls += (cls && " ") + "text-c";
			else if (col.align === "right") cls += (cls && " ") + "text-r";
			return {
				"data-col-key": colKey,
				style: cellStyleMap.value[TagType.TF].get(colKey),
				class: cls
			};
		}
		function getTDBaseClass(col, fixedCls) {
			let cls = col.className || "";
			if (fixedCls) cls += (cls && " ") + fixedCls;
			if (col.align === "center") cls += (cls && " ") + "text-c";
			else if (col.align === "right") cls += (cls && " ") + "text-r";
			return cls;
		}
		function getTDProps(row, col, rowIndex, colIndex) {
			const colKey = colKeyGen.value(col);
			if (!row) return { style: cellStyleMap.value[TagType.TD].get(colKey) };
			const style = cellStyleMap.value[TagType.TD].get(colKey);
			const fixedCls = fixedColClassMap.value.get(colKey);
			if (!col.align && !col.mergeCells && !col.type && !props.cellActive) return {
				"data-col-key": colKey,
				style,
				class: col.className && fixedCls ? col.className + " " + fixedCls : col.className || fixedCls || ""
			};
			let cls = getTDBaseClass(col, fixedCls);
			if (col.mergeCells || props.cellActive) {
				const cellKey = cellKeyGen(row, col);
				if (col.mergeCells) {
					if (hoverMergedCells.value.has(cellKey)) cls += (cls && " ") + "cell-hover";
					if (activeMergedCells.value.has(cellKey)) cls += (cls && " ") + "cell-active";
				}
				if (props.cellActive && currentSelectedCellKey.value === cellKey) cls += (cls && " ") + "active";
			}
			if (col.type === "seq") cls += (cls && " ") + "seq-column";
			else if (col.type === "expand" && (row.__EXP__ ? colKeyGen.value(row.__EXP__) === colKey : false)) cls += (cls && " ") + "expanded";
			else if (col.type === "tree-node") {
				if (row.__T_EXP__) cls += (cls && " ") + "tree-expanded";
			} else if (col.type === "dragRow") cls += (cls && " ") + "drag-row-cell";
			return {
				"data-col-key": colKey,
				style,
				class: cls,
				...mergeCellsWrapper(row, col, rowIndex, col.__LF_S__ ?? 0)
			};
		}
		function onRowClick(e) {
			var _rowActiveProp$value$, _rowActiveProp$value;
			const rowIndex = getClosestTrIndex(e.target);
			const row = dataSourceCopy.value[rowIndex];
			if (!row) return;
			emits("row-click", e, row, { rowIndex });
			if ((_rowActiveProp$value$ = (_rowActiveProp$value = rowActiveProp.value).disabled) === null || _rowActiveProp$value$ === void 0 ? void 0 : _rowActiveProp$value$.call(_rowActiveProp$value, row)) return;
			const isCurrentRow = props.rowKey ? currentRowKey.value === rowKeyGen(row) : currentRow.value === row;
			if (isCurrentRow) {
				if (!rowActiveProp.value.revokable) return;
				setCurrentRow(void 0, { silent: true });
			} else setCurrentRow(row, { silent: true });
			emits("current-change", e, row, { select: !isCurrentRow });
		}
		function onRowDblclick(e) {
			const rowIndex = getClosestTrIndex(e.target);
			const row = dataSourceCopy.value[rowIndex];
			if (!row) return;
			emits("row-dblclick", e, row, { rowIndex });
		}
		function onHeaderMenu(e) {
			emits("header-row-menu", e);
		}
		function onRowMenu(e) {
			const rowIndex = getClosestTrIndex(e.target);
			const row = dataSourceCopy.value[rowIndex];
			if (!row) return;
			emits("row-menu", e, row, { rowIndex });
		}
		function triangleClick(e, row, col) {
			if (col.type === "expand") toggleExpandRow(row, col);
			else if (col.type === "tree-node") toggleTreeNode(row, col);
		}
		function onCellClick(e) {
			var _e$target;
			const rowIndex = getClosestTrIndex(e.target);
			const row = dataSourceCopy.value[rowIndex];
			if (!row) return;
			const colKey = getClosestColKey(e.target);
			const col = tableHeaderLast.value.find((item) => colKeyGen.value(item) === colKey);
			if (!col) return;
			if ((_e$target = e.target) === null || _e$target === void 0 ? void 0 : _e$target.closest("[data-stk-fold], .stk-fold-icon")) {
				triangleClick(e, row, col);
				return;
			}
			if (props.cellActive) {
				const cellKey = cellKeyGen(row, col);
				const result = {
					row,
					col,
					select: false,
					rowIndex
				};
				if (props.selectedCellRevokable && currentSelectedCellKey.value === cellKey) currentSelectedCellKey.value = void 0;
				else {
					currentSelectedCellKey.value = cellKey;
					result.select = true;
				}
				emits("cell-selected", e, result);
			}
			emits("cell-click", e, row, col, { rowIndex });
		}
		function getCellEventData(e) {
			const rowIndex = getClosestTrIndex(e.target) || 0;
			const row = dataSourceCopy.value[rowIndex];
			const colKey = getClosestColKey(e.target);
			return {
				row,
				col: tableHeaderLast.value.find((item) => colKeyGen.value(item) === colKey),
				rowIndex
			};
		}
		/** th click */
		function onHeaderCellClick(e, col) {
			onColumnSort(col);
			emits("header-cell-click", e, col);
		}
		/**
		* th 键盘触发排序（Enter / Space）。
		* 与点击行为对齐但不发 header-cell-click 事件：该事件语义是鼠标点击，
		* 混入键盘事件会改变已有监听方的接收类型契约。
		*/
		function onHeaderCellKeydown(e, col) {
			if (!col.sorter) return;
			onColumnSort(col);
		}
		watchEffect(() => {
			const target = hoverTitleTarget.value;
			if (!target) return;
			dataSourceCopy.value;
			bodyRenderItems.value;
			const { row, col, wrapper, rowKey, colKey } = target;
			const td = wrapper.closest("td");
			const tr = td === null || td === void 0 ? void 0 : td.closest("tr");
			if (!td || !tr || td.dataset.colKey !== colKey || tr.dataset.rowKey !== rowKey) {
				if (wrapper.hasAttribute("title")) wrapper.removeAttribute("title");
				return;
			}
			const title = String(row[col.dataIndex] || "");
			if (wrapper.title !== title) wrapper.title = title;
		});
		/**
		* Delegated mouseover on tbody: emits cell-mouseover, and simulates cell-mouseenter
		* by checking if relatedTarget is outside the current td.
		*/
		function onCellMouseOver(e) {
			const td = getClosestTd(e.target);
			if (!td) return;
			const { row, col } = getCellEventData(e);
			const isPlainBodyRow = !flashEnabled.value && plainBodyCells.value && isReactive(row) && !row.__EXP_R__;
			if (virtual_on.value && row && col && !col.customCell && !col.type && !isPlainBodyRow) {
				const wrapper = td.firstElementChild;
				if (wrapper && wrapper.classList.contains("table-cell-wrapper")) {
					var _getClosestTr;
					const title = String(row[col.dataIndex] || "");
					if (wrapper.title !== title) wrapper.title = title;
					hoverTitleTarget.value = {
						row,
						col,
						wrapper,
						rowKey: (_getClosestTr = getClosestTr(td)) === null || _getClosestTr === void 0 ? void 0 : _getClosestTr.dataset.rowKey,
						colKey: td.dataset.colKey
					};
				}
			}
			emits("cell-mouseover", e, row, col);
			const related = e.relatedTarget;
			if (!related || !td.contains(related)) emits("cell-mouseenter", e, row, col);
		}
		/**
		* Delegated mouseout on tbody: handles both cell-mouseleave and tr-mouseleave.
		* - cell-mouseleave: relatedTarget is outside the current td.
		* - tr-mouseleave: relatedTarget is outside the current tr (simulates the old onTrMouseLeave).
		*/
		function onTbodyMouseOut(e) {
			const target = e.target;
			const related = e.relatedTarget;
			const td = getClosestTd(target);
			if (td && (!related || !td.contains(related))) {
				const hovered = hoverTitleTarget.value;
				if (hovered && td.contains(hovered.wrapper)) {
					hovered.wrapper.removeAttribute("title");
					hoverTitleTarget.value = null;
				}
				const { row, col } = getCellEventData(e);
				emits("cell-mouseleave", e, row, col);
			}
			const tr = getClosestTr(target);
			if (tr && (!related || !tr.contains(related))) {
				currentHoverRow = null;
				currentHoverRowKey.value = null;
			}
		}
		/** data-row-i 已经是绝对索引，放手时直接使用。 */
		function onBodyDrop(e) {
			onTrDrop(e, getClosestTrIndex(e.target));
		}
		/** 行拖拽落到表头：视为插入到首行之前。 */
		function onHeadDrop(e) {
			onTrDrop(e, 0);
		}
		function onCellMouseDown(e) {
			const { row, col, rowIndex } = getCellEventData(e);
			emits("cell-mousedown", e, row, col, { rowIndex });
			if (areaSelectionConfig.value.enabled) onSelectionMouseDown(e);
		}
		const [isWheeling, setIsWheeling] = useWheeling();
		/**
		* proxy scroll, prevent white screen
		* @param e
		*/
		function onTableWheel(e) {
			if (props.smoothScroll) return;
			if (isColResizing.value) {
				e.stopPropagation();
				return;
			}
			const dom = tableContainerRef.value;
			const { deltaY, deltaX, shiftKey } = e;
			if (virtual_on.value && deltaY && !shiftKey) {
				const { containerHeight, scrollTop, scrollHeight } = virtualScroll.value;
				const canScrollDown = scrollTop < scrollHeight - containerHeight - 1;
				if (deltaY > 0 && canScrollDown || deltaY < 0 && scrollTop > 1) {
					setIsWheeling(true);
					e.preventDefault();
				} else if (isWheeling()) e.preventDefault();
				if (isExperimentalScrollY.value) {
					rafUpdateVirtualScrollYForWheel(scrollTop + deltaY);
					updateCustomScrollbar();
				} else dom.scrollTop += deltaY;
			}
			if (virtualX_on.value) {
				const { containerWidth, scrollLeft, scrollWidth } = virtualScrollX.value;
				let distance = deltaX;
				if (shiftKey && deltaY) distance = deltaY;
				const canScrollRight = scrollLeft < scrollWidth - containerWidth - 1;
				if (distance > 0 && canScrollRight || distance < 0 && scrollLeft > 1) {
					setIsWheeling(true);
					e.preventDefault();
				} else if (isWheeling()) e.preventDefault();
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
		function onTableScroll(e) {
			if (!(e === null || e === void 0 ? void 0 : e.target)) return;
			const container = e.target;
			if (flashVirtualY.value) {
				const top = container.scrollTop;
				const { startIndex, endIndex, rowHeight, containerHeight, scrollTop } = virtualScroll.value;
				const headerHeight = props.headless ? 0 : tableHeaderHeight.value;
				const visibleBottom = Math.min(top + containerHeight - headerHeight, dataSourceCopy.value.length * rowHeight);
				if (top >= 0 && top !== scrollTop && (top < startIndex * rowHeight || visibleBottom > (endIndex + 1) * rowHeight)) updateVirtualScrollY(top);
			}
			if (scrollRAFScheduled) return;
			scrollRAFScheduled = true;
			requestAnimationFrame(() => {
				scrollRAFScheduled = false;
				const { scrollTop, scrollLeft } = container;
				const isYScroll = isExperimentalScrollY.value ? false : scrollTop !== lastScrollTop;
				const isXScroll = scrollLeft !== lastScrollLeft;
				if (isYScroll) {
					if (isNativeRowDrag.value) updateNativeRowDrag(container, scrollTop);
					else if (!flashVirtualY.value || scrollTop !== virtualScroll.value.scrollTop) updateVirtualScrollY(scrollTop);
				}
				if (isXScroll) {
					if (virtualX_on.value) updateVirtualScrollX(scrollLeft);
					else virtualScrollX.value.scrollLeft = scrollLeft;
					updateFixedShadow(virtualScrollX);
				}
				if (isYScroll) {
					const { startIndex, endIndex } = virtualScroll.value;
					emits("scroll", e, {
						startIndex,
						endIndex
					});
				}
				if (isXScroll) emits("scroll-x", e);
				if (isYScroll) lastScrollTop = scrollTop;
				if (isXScroll) lastScrollLeft = scrollLeft;
				updateCustomScrollbar();
			});
		}
		/** tr hover */
		function onTrMouseOver(e) {
			const tr = getClosestTr(e.target);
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
		function setCurrentRow(rowKeyOrRow, option = {
			silent: false,
			deep: false
		}) {
			const select = rowKeyOrRow !== void 0;
			const currentRowTemp = currentRow.value;
			if (!select) {
				currentRow.value = void 0;
				currentRowKey.value = void 0;
			} else if (typeof rowKeyOrRow === "string") {
				const findRowByKey = (data, key) => {
					for (let i = 0; i < data.length; i++) {
						var _item$children;
						const item = data[i];
						if (rowKeyGen(item) === key) return item;
						if (option.deep && ((_item$children = item.children) === null || _item$children === void 0 ? void 0 : _item$children.length)) {
							const found = findRowByKey(item.children, key);
							if (found) return found;
						}
					}
					return null;
				};
				currentRowKey.value = rowKeyOrRow;
				const row = findRowByKey(dataSourceCopy.value || [], rowKeyOrRow);
				if (!row) {
					console.warn("setCurrentRow failed.rowKey:", rowKeyOrRow);
					return;
				}
				currentRow.value = row;
			} else {
				currentRow.value = rowKeyOrRow;
				currentRowKey.value = rowKeyGen(rowKeyOrRow);
			}
			if (!option.silent) emits(
				"current-change",
				/** no Event */
				null,
				select ? currentRow.value : currentRowTemp,
				{ select }
			);
		}
		/**
		* set highlight active cell (props.cellActive=true)
		* @param row row if undefined, clear highlight
		* @param col column
		* @param option.silent if emit current-change. default:false(not emit `current-change`)
		*/
		function setSelectedCell(row, col, option = { silent: false }) {
			if (!dataSourceCopy.value.length) return;
			const select = row !== void 0 && col !== void 0;
			currentSelectedCellKey.value = select ? cellKeyGen(row, col) : void 0;
			if (!option.silent) emits(
				"cell-selected",
				/** no Event */
				null,
				{
					row,
					col,
					select
				}
			);
		}
		/** smooth 滚动动画时长（ms） */
		const SMOOTH_SCROLL_DURATION = 300;
		let smoothScrollRafId = 0;
		/** 动画代际序号，取消后旧动画的 rAF 回调不再生效 */
		let smoothScrollSeq = 0;
		/** 当前动画的手势监听清理函数（监听直接挂 cancelSmoothScroll，无额外包装） */
		let removeGestureListeners = null;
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
		function resolveScrollAxis(target, resolveByIndex, resolveByKey) {
			if (target === void 0) return null;
			if (typeof target === "number") return target;
			let base;
			if (target.index !== void 0) {
				if (!Number.isInteger(target.index)) return null;
				base = resolveByIndex(target.index);
			} else if (target.key !== void 0) base = resolveByKey(target.key);
			else base = 0;
			if (base === null) return null;
			return base + (target.px ?? 0);
		}
		/** top 轴基准偏移：目标行之前所有行的累计高度 */
		function resolveTopByIndex(index) {
			if (index < 0 || index >= dataSourceCopy.value.length) return null;
			return getRowsHeight(index);
		}
		function resolveTopByKey(key) {
			const index = dataSourceCopy.value.findIndex((row) => rowKeyGen(row) === key);
			return index === -1 ? null : getRowsHeight(index);
		}
		/** left 轴基准偏移：目标列之前所有列的宽度之和（与区域选择内部 getColPosition 同算法） */
		function getColLeft(colIndex) {
			const cols = tableHeaderLast.value;
			let left = 0;
			for (let i = 0; i < colIndex; i++) left += getCalculatedColWidth(cols[i]);
			return left;
		}
		/** top 轴最大可滚动距离：基于理论内容高度（所有行高之和），不依赖 DOM 测量 */
		function getMaxScrollTop() {
			return Math.max(0, getRowsHeight(dataSourceCopy.value.length) - virtualScroll.value.containerHeight);
		}
		function resolveLeftByIndex(index) {
			if (index < 0 || index >= tableHeaderLast.value.length) return null;
			return getColLeft(index);
		}
		function resolveLeftByKey(key) {
			const index = tableHeaderLast.value.findIndex((col) => col.dataIndex === key);
			return index === -1 ? null : getColLeft(index);
		}
		/** 执行滚动（数字重载与 options 重载共用） */
		function applyScrollPosition(top, left) {
			if (top !== null) if (isExperimentalScrollY.value) {
				updateVirtualScrollY(top);
				updateCustomScrollbar();
			} else tableContainerRef.value.scrollTop = top;
			if (left !== null) tableContainerRef.value.scrollLeft = left;
		}
		/** 平滑滚动到目标位置（rAF 动画，ease-out）；每帧走与用户滚动相同的路径 */
		function smoothScrollTo(top, left) {
			const container = tableContainerRef.value;
			if (!container || top === null && left === null) return;
			const startTop = isExperimentalScrollY.value ? virtualScroll.value.scrollTop : container.scrollTop;
			const startLeft = container.scrollLeft;
			const deltaTop = top === null ? 0 : top - startTop;
			const deltaLeft = left === null ? 0 : left - startLeft;
			if (!deltaTop && !deltaLeft) return;
			const startTime = Date.now();
			const ease = (t) => 1 - Math.pow(1 - t, 3);
			container.addEventListener("wheel", cancelSmoothScroll, { passive: true });
			container.addEventListener("touchstart", cancelSmoothScroll, { passive: true });
			removeGestureListeners = () => {
				container.removeEventListener("wheel", cancelSmoothScroll);
				container.removeEventListener("touchstart", cancelSmoothScroll);
			};
			const seq = smoothScrollSeq;
			const step = () => {
				if (seq !== smoothScrollSeq) return;
				const t = Math.min(1, (Date.now() - startTime) / SMOOTH_SCROLL_DURATION);
				const eased = ease(t);
				applyScrollPosition(top === null ? null : startTop + deltaTop * eased, left === null ? null : startLeft + deltaLeft * eased);
				if (t < 1) smoothScrollRafId = requestAnimationFrame(step);
				else {
					smoothScrollRafId = 0;
					removeGestureListeners();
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
		function scrollTo(options, leftArg) {
			if (!tableContainerRef.value) return;
			cancelSmoothScroll();
			if (options === void 0 || options === null || typeof options === "number") {
				applyScrollPosition(options === void 0 ? 0 : options, leftArg === void 0 ? 0 : leftArg);
				return;
			}
			if (options.top !== void 0) refreshRowHeightEstimates();
			let top = resolveScrollAxis(options.top, resolveTopByIndex, resolveTopByKey);
			let left = resolveScrollAxis(options.left, resolveLeftByIndex, resolveLeftByKey);
			if (top === null && left === null) return;
			if (top !== null) top = Math.min(Math.max(top, 0), getMaxScrollTop());
			if (left !== null) left = Math.min(Math.max(left, 0), Math.max(0, getColLeft(tableHeaderLast.value.length) - virtualScrollX.value.containerWidth));
			if (options.behavior === "smooth") smoothScrollTo(top, left);
			else applyScrollPosition(top, left);
		}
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
			mergeCellsCache.clear();
			initDataSource();
			updateMaxRowSpan();
		}
		__expose({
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
			setFilter
		});
		return (_ctx, _cache) => {
			return openBlock(), createElementBlock("div", {
				ref_key: "tableContainerRef",
				ref: tableContainerRef,
				class: normalizeClass(["stk-table", {
					virtual: __props.virtual,
					"virtual-x": __props.virtualX,
					"vt-on": unref(virtual_on),
					"flash-virtual-y": flashVirtualY.value,
					"flash-flex-row": flashFlexRowLayout.value,
					light: props.theme === "light",
					dark: props.theme === "dark",
					headless: __props.headless,
					"is-col-resizing": unref(isColResizing),
					"col-resizable": props.colResizable,
					bordered: props.bordered,
					[`bordered-${props.bordered}`]: typeof props.bordered === "string",
					stripe: props.stripe,
					"cell-hover": props.cellHover,
					"cell-active": props.cellActive,
					"row-hover": props.rowHover,
					"row-active": rowActiveProp.value.enabled,
					"text-overflow": props.showOverflow,
					"header-text-overflow": props.showHeaderOverflow,
					"fixed-relative-mode": isRelativeMode.value,
					"auto-row-height": props.autoRowHeight,
					"scroll-row-by-row": unref(isSRBRActive),
					"native-row-drag": canPreserveNativeRowDragOffset.value,
					"scrollbar-on": scrollbarOptions.value.enabled,
					"scrollbar-native-proxy": scrollbarOptions.value.enabled && scrollbarOptions.value.mode === "native-proxy",
					"area-selection": unref(areaSelectionConfig).enabled,
					"is-area-selecting": unref(isAreaSelecting),
					"exp-scroll-y": isExperimentalScrollY.value
				}]),
				tabindex: unref(areaSelectionConfig).enabled || unref(virtual_on) ? 0 : void 0,
				style: normalizeStyle({
					"--row-height": unref(flashEnabled) ? rowHeightCss.value : props.autoRowHeight ? void 0 : unref(virtualScroll).rowHeight + "px",
					"--header-row-height": props.headerRowHeight + "px",
					"--footer-row-height": props.footerRowHeight + "px",
					"--highlight-duration": props.highlightConfig.duration && props.highlightConfig.duration + "s",
					"--highlight-timing-function": unref(highlightSteps) ? `steps(${unref(highlightSteps)})` : void 0,
					"--sb-width": `${scrollbarOptions.value.width}px`,
					"--sb-height": `${scrollbarOptions.value.height}px`,
					"--stk-theme-duration": unref(isThemeTransitionOn)(props.viewTransition) ? void 0 : "0s"
				}),
				onScroll: onTableScroll,
				onWheel: onTableWheel
			}, [
				scrollbarOptions.value.enabled && scrollbarOptions.value.mode === "native-proxy" ? (openBlock(), createBlock(NativeScrollbarLayer_default, {
					key: 0,
					range: unref(nativeRange),
					onScroll: unref(onNativeScrollbarScroll),
					onNativeRefs: onNativeScrollbarRefs
				}, null, 8, ["range", "onScroll"])) : createCommentVNode("", true),
				!isExperimentalScrollY.value && SRBRTotalHeight.value ? (openBlock(), createElementBlock("div", {
					key: 1,
					class: "row-by-row-table-height",
					style: normalizeStyle(`height: ${SRBRTotalHeight.value}px`)
				}, null, 4)) : createCommentVNode("", true),
				__props.colResizable ? (openBlock(), createElementBlock("div", {
					key: 2,
					ref_key: "colResizeIndicatorRef",
					ref: colResizeIndicatorRef,
					class: "column-resize-indicator"
				}, null, 512)) : createCommentVNode("", true),
				createElementVNode("div", {
					ref_key: "tableScrollContainerRef",
					ref: tableScrollContainerRef,
					class: "stk-table-scroll-container",
					style: normalizeStyle(nativeRowDragStyle.value)
				}, [createElementVNode("table", {
					class: normalizeClass(["stk-table-main", { "fixed-mode": props.fixedMode }]),
					style: normalizeStyle({
						width: __props.width,
						minWidth: __props.minWidth,
						maxWidth: __props.maxWidth
					}),
					onDragover: _cache[9] || (_cache[9] = (...args) => unref(onTrDragOver) && unref(onTrDragOver)(...args)),
					onDragenter: _cache[10] || (_cache[10] = (...args) => unref(onTrDragEnter) && unref(onTrDragEnter)(...args)),
					onDragend: _cache[11] || (_cache[11] = (...args) => unref(onTrDragEnd) && unref(onTrDragEnd)(...args)),
					onClick: onRowClick,
					onDblclick: onRowDblclick,
					onContextmenu: onRowMenu,
					onMouseover: onTrMouseOver
				}, [
					props.fixedMode && !unref(virtualX_on) ? (openBlock(), createElementBlock("colgroup", _hoisted_2, [(openBlock(true), createElementBlock(Fragment, null, renderList(tableHeaderLast.value, (col) => {
						return openBlock(), createElementBlock("col", {
							key: colKeyGen.value(col),
							style: normalizeStyle(getColGroupColStyle(col))
						}, null, 4);
					}), 128))])) : createCommentVNode("", true),
					!__props.headless ? (openBlock(), createElementBlock("thead", {
						key: 1,
						onDragleave: _cache[5] || (_cache[5] = (...args) => unref(onThDragLeave) && unref(onThDragLeave)(...args)),
						onDragover: _cache[6] || (_cache[6] = (...args) => unref(onTrDragOver) && unref(onTrDragOver)(...args)),
						onDragenter: _cache[7] || (_cache[7] = (...args) => unref(onTrDragEnter) && unref(onTrDragEnter)(...args)),
						onDrop: onHeadDrop
					}, [(openBlock(true), createElementBlock(Fragment, null, renderList(unref(virtualX_on) ? unref(virtualX_tableHeaders) : unref(tableHeaders), (row, rowIndex) => {
						return openBlock(), createElementBlock("tr", {
							key: rowIndex,
							onContextmenu: _cache[4] || (_cache[4] = ($event) => onHeaderMenu($event))
						}, [
							unref(virtualX_on) ? (openBlock(), createElementBlock("th", {
								key: 0,
								class: "vt-x-left",
								style: normalizeStyle(`min-width:${unref(theadVirtualX).offsetLeft}px;width:${unref(theadVirtualX).offsetLeft}px`)
							}, null, 4)) : createCommentVNode("", true),
							(openBlock(true), createElementBlock(Fragment, null, renderList(row, (col, colIndex) => {
								return openBlock(), createElementBlock("th", mergeProps({ key: colKeyGen.value(col) }, { ref_for: true }, getTHProps(col), {
									onClick: (e) => onHeaderCellClick(e, col),
									onKeydown: [withKeys(withModifiers((e) => onHeaderCellKeydown(e, col), ["prevent"]), ["enter"]), withKeys(withModifiers((e) => onHeaderCellKeydown(e, col), ["prevent"]), ["space"])],
									onDragstart: _cache[0] || (_cache[0] = (...args) => unref(onThDragStart) && unref(onThDragStart)(...args)),
									onDrop: _cache[1] || (_cache[1] = (...args) => unref(onThDrop) && unref(onThDrop)(...args)),
									onDragover: _cache[2] || (_cache[2] = (...args) => unref(onThDragOver) && unref(onThDragOver)(...args)),
									onDragend: _cache[3] || (_cache[3] = (...args) => unref(onThDragEnd) && unref(onThDragEnd)(...args))
								}), [
									unref(colResizeOn)(col) && colIndex > 0 ? (openBlock(), createElementBlock("div", {
										key: 0,
										class: "table-header-resizer left",
										onMousedown: ($event) => unref(onThResizeMouseDown)($event, col, true)
									}, null, 40, _hoisted_4)) : createCommentVNode("", true),
									createElementVNode("div", {
										class: "table-header-cell-wrapper",
										style: normalizeStyle(col.__R_SP__ ? `--row-span:${col.__R_SP__}` : null)
									}, [col.customHeaderCell ? (openBlock(), createBlock(resolveDynamicComponent(col.customHeaderCell), {
										key: 0,
										col,
										colIndex,
										rowIndex
									}, null, 8, [
										"col",
										"colIndex",
										"rowIndex"
									])) : renderSlot(_ctx.$slots, "tableHeader", { col }, () => [createElementVNode("span", _hoisted_5, toDisplayString(col.title), 1)], void 0, 1), col.sorter ? (openBlock(), createBlock(SortIcon_default, {
										key: 2,
										class: "table-header-sorter"
									})) : createCommentVNode("", true)], 4),
									unref(colResizeOn)(col) ? (openBlock(), createElementBlock("div", {
										key: 1,
										class: "table-header-resizer right",
										onMousedown: ($event) => unref(onThResizeMouseDown)($event, col)
									}, null, 40, _hoisted_6)) : createCommentVNode("", true)
								], 16, _hoisted_3);
							}), 128)),
							unref(virtualX_on) ? (openBlock(), createElementBlock("th", {
								key: 1,
								class: "vt-x-right",
								style: normalizeStyle(`min-width:${unref(virtualX_offsetRight)}px;width:${unref(virtualX_offsetRight)}px`)
							}, null, 4)) : createCommentVNode("", true)
						], 32);
					}), 128))], 32)) : createCommentVNode("", true),
					__props.footerData && __props.footerData.length > 0 ? (openBlock(), createBlock(resolveDynamicComponent(footerTagName.value), {
						key: 2,
						class: "stk-footer",
						style: normalizeStyle(isFooterTop.value ? `top:${unref(tableHeaderHeight)}px` : "")
					}, {
						default: withCtx(() => [(openBlock(true), createElementBlock(Fragment, null, renderList(__props.footerData, (footRow, footRowIndex) => {
							return openBlock(), createElementBlock("tr", { key: footRowIndex }, [
								unref(virtualX_on) ? (openBlock(), createElementBlock("td", {
									key: 0,
									class: "vt-x-left",
									style: normalizeStyle(`min-width:${unref(theadVirtualX).offsetLeft}px;width:${unref(theadVirtualX).offsetLeft}px`)
								}, null, 4)) : createCommentVNode("", true),
								(openBlock(true), createElementBlock(Fragment, null, renderList(unref(virtualX_columnPart), (col, _colIdx) => {
									return openBlock(), createElementBlock(Fragment, { key: col.__VT_C_SP__ ? `spacer-${_colIdx}` : colKeyGen.value(col) }, [col.__VT_C_SP__ ? (openBlock(), createElementBlock("td", {
										key: 0,
										class: "vt-x-spacer",
										colspan: col.__VT_C_SP__
									}, null, 8, _hoisted_7)) : (openBlock(), createElementBlock("td", mergeProps({
										key: 1,
										ref_for: true
									}, getTFProps(col)), [col.customFooterCell ? (openBlock(), createBlock(resolveDynamicComponent(col.customFooterCell), {
										key: 0,
										class: "table-cell-wrapper",
										tabindex: "-1",
										col,
										row: footRow,
										rowIndex: footRowIndex,
										cellValue: footRow[col.dataIndex]
									}, null, 8, [
										"col",
										"row",
										"rowIndex",
										"cellValue"
									])) : createCommentVNode("", true), createElementVNode("div", {
										class: "table-cell-wrapper",
										tabindex: "-1",
										title: footRow[col.dataIndex] || ""
									}, [footRow[col.dataIndex] != null ? (openBlock(), createElementBlock("span", _hoisted_9, toDisplayString(footRow[col.dataIndex]), 1)) : createCommentVNode("", true)], 8, _hoisted_8)], 16))], 64);
								}), 128)),
								unref(virtualX_on) ? (openBlock(), createElementBlock("td", {
									key: 1,
									class: "vt-x-right",
									style: normalizeStyle(`min-width:${unref(virtualX_offsetRight)}px;width:${unref(virtualX_offsetRight)}px`)
								}, null, 4)) : createCommentVNode("", true)
							]);
						}), 128))]),
						_: 1
					}, 8, ["style"])) : createCommentVNode("", true),
					unref(flashEnabled) ? (openBlock(), createElementBlock("tbody", {
						key: 3,
						ref_key: "flashTbodyRef",
						ref: flashTbodyRef,
						class: "stk-tbody-main",
						style: normalizeStyle(isExperimentalScrollY.value ? `transform:translateY(${unref(virtualScroll).translateY}px)` : ""),
						onClick: onCellClick,
						onMousedown: onCellMouseDown,
						onMouseover: onCellMouseOver,
						onMouseout: onTbodyMouseOut,
						onDrop: onBodyDrop
					}, null, 36)) : (openBlock(), createElementBlock("tbody", {
						key: 4,
						class: "stk-tbody-main",
						style: normalizeStyle(isExperimentalScrollY.value ? `transform:translateY(${unref(virtualScroll).translateY}px)` : ""),
						onClick: onCellClick,
						onMousedown: onCellMouseDown,
						onMouseover: onCellMouseOver,
						onMouseout: onTbodyMouseOut,
						onDragstart: _cache[8] || (_cache[8] = (...args) => unref(onTrDragStart) && unref(onTrDragStart)(...args)),
						onDrop: onBodyDrop
					}, [
						!isExperimentalScrollY.value && unref(virtual_on) && !unref(isSRBRActive) ? (openBlock(), createElementBlock("tr", {
							key: 0,
							style: normalizeStyle(paddingTopStyle.value),
							class: "padding-top-tr"
						}, [__props.fixedMode && __props.headless ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [
							unref(virtualX_on) ? (openBlock(), createElementBlock("td", {
								key: 0,
								class: "vt-x-left",
								style: normalizeStyle(`min-width:${unref(theadVirtualX).offsetLeft}px;width:${unref(theadVirtualX).offsetLeft}px`)
							}, null, 4)) : createCommentVNode("", true),
							(openBlock(true), createElementBlock(Fragment, null, renderList(unref(virtualX_columnPart), (col, _colIdx) => {
								return openBlock(), createElementBlock(Fragment, { key: col.__VT_C_SP__ ? `spacer-${_colIdx}` : colKeyGen.value(col) }, [col.__VT_C_SP__ ? (openBlock(), createElementBlock("td", {
									key: 0,
									class: "vt-x-spacer",
									colspan: col.__VT_C_SP__
								}, null, 8, _hoisted_10)) : (openBlock(), createElementBlock("td", {
									key: 1,
									style: normalizeStyle(cellStyleMap.value[unref(TagType).TD].get(colKeyGen.value(col)))
								}, null, 4))], 64);
							}), 128)),
							unref(virtualX_on) ? (openBlock(), createElementBlock("td", {
								key: 1,
								class: "vt-x-right",
								style: normalizeStyle(`min-width:${unref(virtualX_offsetRight)}px;width:${unref(virtualX_offsetRight)}px`)
							}, null, 4)) : createCommentVNode("", true)
						], 64)) : createCommentVNode("", true)], 4)) : createCommentVNode("", true),
						(openBlock(true), createElementBlock(Fragment, null, renderList(bodyRenderItems.value, (item) => {
							return openBlock(), createElementBlock(Fragment, { key: item.domKey ?? item.key }, [item.type === "row" && plainBodyCells.value && isReactive(item.row) && !item.row.__EXP_R__ ? (openBlock(), createBlock(PlainBodyRow_default, mergeProps({
								key: 0,
								ref_for: true
							}, getTRProps(item.row, item.rowIndex), {
								row: item.row,
								cells: plainBodyCells.value,
								"get-empty-cell-text": getEmptyCellText.value,
								"data-source-version": dataSourceCopy.value
							}), null, 16, [
								"row",
								"cells",
								"get-empty-cell-text",
								"data-source-version"
							])) : item.type === "row" ? (openBlock(), createElementBlock("tr", mergeProps({
								key: 1,
								ref_for: true,
								ref_key: "trRef",
								ref: trRef
							}, { ref_for: true }, getTRProps(item.row, item.rowIndex)), [item.row && item.row.__EXP_R__ ? (openBlock(), createElementBlock("td", {
								key: 0,
								colspan: unref(expandRowColspan)
							}, [createElementVNode("div", _hoisted_12, [renderSlot(_ctx.$slots, "expand", {
								row: item.row.__EXP_R__,
								col: item.row.__EXP_C__
							}, () => [createTextVNode(toDisplayString(item.row.__EXP_R__ && item.row.__EXP_C__ && item.row.__EXP_R__[item.row.__EXP_C__.dataIndex] || ""), 1)])])], 8, _hoisted_11)) : hasRenderableBodyCells(item.row, item.rowIndex) ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [
								unref(virtualX_on) ? (openBlock(), createElementBlock("td", {
									key: 0,
									class: "vt-x-left",
									style: normalizeStyle(`min-width:${unref(theadVirtualX).offsetLeft}px;width:${unref(theadVirtualX).offsetLeft}px`)
								}, null, 4)) : createCommentVNode("", true),
								(openBlock(true), createElementBlock(Fragment, null, renderList(getBodyColumns(item.row, item.rowIndex), (col, _colIdx) => {
									var _props$treeConfig, _props$treeConfig2;
									return openBlock(), createElementBlock(Fragment, { key: col.__VT_C_SP__ ? `spacer-${_colIdx}` : col.__VT_PH__ ? `ph-${_colIdx}` : colKeyGen.value(col) }, [col.__VT_C_SP__ ? (openBlock(), createElementBlock("td", {
										key: 0,
										class: "vt-x-spacer",
										colspan: col.__VT_C_SP__
									}, null, 8, _hoisted_13)) : col.__VT_PH__ ? (openBlock(), createElementBlock("td", {
										key: 1,
										class: "vt-above-viewport-ph",
										colspan: col.__VT_PH__
									}, null, 8, _hoisted_14)) : !shouldHideCell(item.row, col) ? (openBlock(), createElementBlock("td", mergeProps({
										key: 2,
										ref_for: true
									}, getTDProps(item.row, col, item.rowIndex, col.__LF_S__ ?? 0)), [col.customCell ? (openBlock(), createBlock(resolveDynamicComponent(unref(reusableComponent)(col.customCell) || col.customCell), {
										key: unref(reusableComponent)(col.customCell) ? 0 : item.key + "-" + colKeyGen.value(col),
										class: "table-cell-wrapper",
										tabindex: "-1",
										col,
										row: item.row,
										rowIndex: getAbsoluteRowIndex(item.rowIndex),
										colIndex: col.__LF_S__ ?? 0,
										cellValue: item.row && item.row[col.dataIndex],
										expanded: item.row && item.row.__EXP__,
										"tree-expanded": item.row && item.row.__T_EXP__,
										level: item.row.__T_LV__ || 0,
										expandable: unref(isTreeExpandable)(item.row),
										"tree-loading": Boolean(item.row.__T_LOADING__),
										"show-guide": col.type === "tree-node" ? (_props$treeConfig = props.treeConfig) === null || _props$treeConfig === void 0 ? void 0 : _props$treeConfig.showGuide : void 0
									}, null, 8, [
										"col",
										"row",
										"rowIndex",
										"colIndex",
										"cellValue",
										"expanded",
										"tree-expanded",
										"level",
										"expandable",
										"tree-loading",
										"show-guide"
									])) : !col.type ? withDirectives((openBlock(), createElementBlock("div", {
										key: 1,
										class: "table-cell-wrapper",
										tabindex: "-1",
										title: unref(virtual_on) ? void 0 : item.row[col.dataIndex] || ""
									}, [isServer ? (openBlock(), createElementBlock(Fragment, { key: 0 }, [createTextVNode(toDisplayString(getCellText(item.row, col)), 1)], 64)) : createCommentVNode("", true)], 8, _hoisted_15)), [[unref(vCellText), getCellText(item.row, col)]]) : col.type === "seq" ? (openBlock(), createElementBlock("div", _hoisted_16, toDisplayString((props.seqConfig.startIndex || 0) + getAbsoluteRowIndex(item.rowIndex) + 1), 1)) : col.type === "tree-node" ? (openBlock(), createBlock(TreeNodeCell_default, {
										key: 3,
										class: "table-cell-wrapper",
										tabindex: "-1",
										col,
										row: item.row,
										"cell-value": item.row[col.dataIndex],
										"row-index": getAbsoluteRowIndex(item.rowIndex),
										"col-index": col.__LF_S__ ?? 0,
										"tree-expanded": Boolean(item.row.__T_EXP__),
										"tree-loading": Boolean(item.row.__T_LOADING__),
										level: item.row.__T_LV__ || 0,
										expandable: unref(isTreeExpandable)(item.row),
										"show-guide": (_props$treeConfig2 = props.treeConfig) === null || _props$treeConfig2 === void 0 ? void 0 : _props$treeConfig2.showGuide
									}, null, 8, [
										"col",
										"row",
										"cell-value",
										"row-index",
										"col-index",
										"tree-expanded",
										"tree-loading",
										"level",
										"expandable",
										"show-guide"
									])) : (openBlock(), createElementBlock("div", {
										key: 4,
										class: "table-cell-wrapper",
										tabindex: "-1",
										title: item.row[col.dataIndex] || ""
									}, [col.type === "dragRow" ? (openBlock(), createBlock(DragHandle_default, { key: 0 })) : col.type === "expand" ? (openBlock(), createBlock(TreeFoldIcon_default, {
										key: 1,
										expandable: true,
										expanded: Boolean(item.row.__EXP__ && colKeyGen.value(item.row.__EXP__) === colKeyGen.value(col))
									}, null, 8, ["expanded"])) : createCommentVNode("", true), item.row[col.dataIndex] != null ? (openBlock(), createElementBlock("span", _hoisted_18, toDisplayString(item.row[col.dataIndex]), 1)) : createCommentVNode("", true)], 8, _hoisted_17))], 16)) : createCommentVNode("", true)], 64);
								}), 128)),
								unref(virtualX_on) ? (openBlock(), createElementBlock("td", {
									key: 1,
									class: "vt-x-right",
									style: normalizeStyle(`min-width:${unref(virtualX_offsetRight)}px;width:${unref(virtualX_offsetRight)}px`)
								}, null, 4)) : createCommentVNode("", true)
							], 64)) : createCommentVNode("", true)], 16)) : item.type === "above-ph" ? (openBlock(), createElementBlock("tr", {
								key: 2,
								class: "vt-above-viewport-ph-row",
								"data-above-count": item.count,
								style: normalizeStyle(`height: calc(var(--row-height) * ${item.count})`)
							}, null, 12, _hoisted_19)) : (openBlock(), createElementBlock("tr", {
								key: 3,
								class: "vt-below-viewport-ph",
								"data-below-count": item.count,
								style: normalizeStyle(`height: calc(var(--row-height) * ${item.count})`)
							}, null, 12, _hoisted_20))], 64);
						}), 128)),
						!isExperimentalScrollY.value ? (openBlock(), createElementBlock(Fragment, { key: 1 }, [unref(virtual_on) && !unref(isSRBRActive) ? (openBlock(), createElementBlock("tr", {
							key: 0,
							style: normalizeStyle(offsetBottomStyle.value)
						}, null, 4)) : createCommentVNode("", true), SRBRBottomHeight.value ? (openBlock(), createElementBlock("tr", {
							key: 1,
							style: normalizeStyle(SRBRBottomStyle.value)
						}, null, 4)) : createCommentVNode("", true)], 64)) : createCommentVNode("", true)
					], 36))
				], 38), scrollbarOptions.value.enabled && scrollbarOptions.value.mode === "dom" && unref(showScrollbar).y ? (openBlock(), createBlock(ScrollbarThumb_default, {
					key: 0,
					direction: "vertical",
					state: unref(scrollbar),
					onDragStart: unref(onVerticalScrollbarMouseDown)
				}, null, 8, ["state", "onDragStart"])) : createCommentVNode("", true)], 4),
				noDataVisible.value && __props.showNoData ? (openBlock(), createElementBlock("div", {
					key: 3,
					class: normalizeClass(["stk-table-no-data", { "no-data-full": __props.noDataFull }])
				}, [renderSlot(_ctx.$slots, "empty", {}, () => [_cache[12] || (_cache[12] = createTextVNode("暂无数据", -1))])], 2)) : createCommentVNode("", true),
				renderSlot(_ctx.$slots, "customBottom"),
				scrollbarOptions.value.enabled && scrollbarOptions.value.mode === "dom" && unref(showScrollbar).x ? (openBlock(), createBlock(ScrollbarThumb_default, {
					key: 4,
					direction: "horizontal",
					state: unref(scrollbar),
					onDragStart: unref(onHorizontalScrollbarMouseDown)
				}, null, 8, ["state", "onDragStart"])) : createCommentVNode("", true)
			], 46, _hoisted_1);
		};
	}
});
//#endregion
export { DragHandle_default as a, reuseCustomCell as c, binarySearch as d, insertToOrderedArray as f, TreeFoldIcon_default as i, STK_TABLE_INSTANCE_KEY as l, tableSort as m, TreeNodeCell_default as n, registerFeature as o, strCompare as p, TreeIndent_default as r, useFlash as s, StkTable_default as t, useAreaSelection as u };
