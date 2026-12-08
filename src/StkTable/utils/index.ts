import { CELL_KEY_SEPARATE, DEFAULT_SORT_CONFIG } from '../const';
import { Order, SortConfig, SortOption, SortState, StkTableColumn, UniqKey } from '../types';

/** 是否空值 */
export function isEmptyValue(val: any, isNumber?: boolean) {
    let isEmpty = val === null || val === void 0;
    if (isNumber) {
        isEmpty = isEmpty || typeof val === 'boolean' || Number.isNaN(+val);
    }
    return isEmpty;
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
export function insertToOrderedArray<T extends object>(
    sortState: SortState<T>,
    newItem: T,
    targetArray: T[],
    sortConfig: SortConfig<T> & { customCompare?: (a: T, b: T) => number } = {},
) {
    const { dataIndex, sortField, order } = sortState;
    let { sortType } = sortState;
    const field = sortField || dataIndex;
    if (!sortType) sortType = typeof newItem[field] as 'number' | 'string';
    const isNumber = sortType === 'number';
    const data = targetArray.slice();

    if (!order || !data.length) {
        // 没有排序的情况，插入在最上方
        data.unshift(newItem);
        return data;
    }

    const { emptyToBottom, customCompare, stringLocaleCompare } = { emptyToBottom: false, ...sortConfig };

    const targetVal: any = newItem[field];
    if (emptyToBottom && isEmptyValue(targetVal, isNumber)) {
        // 空值排在最下方
        data.push(newItem);
    } else {
        const isAsc = order === 'asc';

        const customCompareFn =
            customCompare ||
            ((a, b) => {
                const midVal: any = a[field];
                const compareRes = strCompare(midVal, targetVal, isNumber, stringLocaleCompare);
                return isAsc ? compareRes : -compareRes;
            });
        // 二分插入
        const sIndex = binarySearch(data, midIndex => customCompareFn(data[midIndex], newItem));
        data.splice(sIndex, 0, newItem);
    }

    return data;
}

/**
 * 二分查找
 *  @param searchArray 查找数组
 *  @param compareCallback 比较函数，返回 -1|0|1
 */
export function binarySearch(searchArray: any[], compareCallback: (midIndex: number) => number) {
    let sIndex = 0;
    let eIndex = searchArray.length - 1;
    while (sIndex <= eIndex) {
        const midIndex = Math.floor((sIndex + eIndex) / 2);
        const compareRes = compareCallback(midIndex);
        if (compareRes === 0) {
            //midVal == targetVal
            sIndex = midIndex;
            break;
        } else if (compareRes < 0) {
            // midVal < targetVal
            sIndex = midIndex + 1;
        } else {
            //midVal > targetVal
            eIndex = midIndex - 1;
        }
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
export function strCompare(a: string, b: string, isNumber: boolean, localeCompare = false): number {
    let _a: number | string = a;
    let _b: number | string = b;
    if (isNumber) {
        // 是数字就转数字
        _a = +a;
        _b = +b;
    } else if (localeCompare) {
        // 字符串才可以localeCompare
        return String(a).localeCompare(b);
    }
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
function separatedData<T extends Record<string, any>>(sortOption: SortOption<T>, targetDataSource: T[], isNumber?: boolean) {
    const emptyArr: T[] = [];
    const valueArr: T[] = [];
    const sortField = sortOption.sortField || sortOption.dataIndex;

    for (let i = 0, len = targetDataSource.length; i < len; i++) {
        const row = targetDataSource[i];
        const isEmpty = isEmptyValue(row?.[sortField], isNumber); // deal row is null
        if (isEmpty) {
            emptyArr.push(row);
        } else {
            valueArr.push(row);
        }
    }
    return [valueArr, emptyArr] as const;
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
export function tableSort<T extends Record<string, any>>(
    sortOption: SortOption<T>,
    order: Order,
    dataSource: T[],
    sortConfig: SortConfig<T> = {},
): T[] {
    if (!dataSource?.length || !sortOption) return dataSource || [];

    sortConfig = { ...DEFAULT_SORT_CONFIG, ...sortConfig };
    let targetDataSource = dataSource.slice();
    let sortField = sortOption.sortField || sortOption.dataIndex;
    const { defaultSort, stringLocaleCompare, emptyToBottom, sortChildren } = sortConfig;

    if (!order && defaultSort) {
        // 默认排序
        order = defaultSort.order;
        sortField = defaultSort.dataIndex;
    }

    if (typeof sortOption.sorter === 'function') {
        const customSorterData = sortOption.sorter(targetDataSource, { order, column: sortOption });
        if (customSorterData) targetDataSource = customSorterData;

        // 如果开启了子节点排序且使用了自定义排序器，递归排序children
        if (sortChildren) {
            targetDataSource.forEach(item => {
                if (!item.children?.length) return;
                (item as any).children = tableSort(sortOption, order, item.children, sortConfig);
            });
        }
    } else if (order) {
        let { sortType } = sortOption;
        if (!sortType) sortType = typeof dataSource[0][sortField] as 'number' | 'string';

        const isNumber = sortType === 'number';
        const [valueArr, emptyArr] = separatedData(sortOption, targetDataSource, isNumber);

        if (order === 'asc') {
            valueArr.sort((a, b) => strCompare(a[sortField], b[sortField], isNumber, stringLocaleCompare));
        } else {
            valueArr.sort((a, b) => strCompare(b[sortField], a[sortField], isNumber, stringLocaleCompare));
        }

        targetDataSource = order === 'desc' || emptyToBottom ? valueArr.concat(emptyArr) : emptyArr.concat(valueArr);

        // 递归排序子节点
        if (sortChildren) {
            targetDataSource.forEach(item => {
                if (!item.children?.length) return;
                (item as any).children = tableSort(sortOption, order, item.children, sortConfig);
            });
        }
    }
    return targetDataSource;
}

/** 多级表头深度 从0开始为一级*/
export function howDeepTheHeader(arr: StkTableColumn<any>[], level = 0) {
    const levels = [level];
    arr.forEach(item => {
        if (item.children?.length) {
            levels.push(howDeepTheHeader(item.children, level + 1));
        }
    });
    return Math.max(...levels);
}

/** number width +px */
export function transformWidthToStr(width?: string | number) {
    if (width === void 0) return;
    const numberWidth = Number(width);
    return width + (!Number.isNaN(numberWidth) ? 'px' : '');
}

export function getBrowsersVersion(browserName: string) {
    try {
        const reg = new RegExp(`${browserName}/\\d+`, 'i');
        const userAgent = navigator.userAgent.match(reg);
        if (userAgent) {
            return +userAgent[0].split('/')[1];
        }
    } catch (e) {
        console.error('Cannot get version', e);
    }
    return 100;
}

export function pureCellKeyGen(rowKey: UniqKey, colKey: UniqKey) {
    return rowKey + CELL_KEY_SEPARATE + colKey;
}

export function getClosestTr(target: HTMLElement) {
    return target?.closest('tr');
}

export function getClosestTh(target: HTMLElement) {
    return target?.closest('th');
}

export function getClosestTd(target: HTMLElement) {
    return target?.closest('td');
}

export function getClosestTrIndex(target: HTMLElement) {
    const tr = getClosestTr(target);
    if (!tr) return -1;
    return Number(tr.dataset.rowI);
}

export function getClosestColKey(target: HTMLElement) {
    return getClosestTd(target as HTMLElement)?.dataset.colKey;
}

/**
 * 改进的节流函数，确保最后一个调用不会被丢弃
 * @param fn 要执行的函数
 * @param delay 延迟时间（毫秒）
 * @returns 节流处理后的函数
 */
export function throttle<T extends (...args: any[]) => any>(fn: T, delay: number): (...args: Parameters<T>) => void {
    let timer: number;
    let lastArgs: Parameters<T> | null = null;

    const callFn = () => {
        if (lastArgs) {
            fn(...lastArgs);
            lastArgs = null;
        }
    };

    return function (...args: Parameters<T>) {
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
export function rafThrottle<T extends (...args: any[]) => any>(fn: T): (...args: Parameters<T>) => void {
    let rafId: number | null = null;
    let lastArgs: Parameters<T> | null = null;

    const callFn = () => {
        if (lastArgs) {
            fn(...lastArgs);
            lastArgs = null;
        }
    };

    return function (...args: Parameters<T>) {
        lastArgs = args;
        if (rafId === null) {
            rafId = requestAnimationFrame(() => {
                callFn();
                rafId = null;
            });
        }
    };
}
export function debounce<T extends (...args: any[]) => any>(fn: T, delay: number): (...args: Parameters<T>) => void {
    let timer: ReturnType<typeof setTimeout> | null = null;
    return function (...args: Parameters<T>) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
            fn(...args);
            timer = null;
        }, delay);
    };
}

/**
 * 取当前聚焦元素，兼容 Shadow DOM。
 *
 * WHY: 元素在 shadow root 内聚焦时，`document.activeElement` 只会返回宿主元素（事件/焦点在边界被 retarget），
 * 以 `container.contains(document.activeElement)` 判定归属的写法会恒为 false。
 * 改为从元素所在的具体根（Document | ShadowRoot）读取：light DOM 下 `getRootNode()` 即 document，与原写法等价。
 */
export function getActiveElement(from?: Element | null): Element | null {
    if (from) {
        const active = (from.getRootNode() as Document | ShadowRoot).activeElement;
        if (active) return active;
    }
    return document.activeElement;
}

/**
 * 取事件的真实来源元素，兼容 Shadow DOM。
 *
 * WHY: 绑定在 document/window 上的监听收到的事件跨 shadow 边界后 `e.target` 被重定向为宿主元素，
 * 无法再 `closest()` 到表格内部的 td/tr。`composedPath()[0]` 始终是原始目标；
 * light DOM 下它与 `e.target` 相同，故不改变既有行为。
 */
export function getEventTarget(e: Event): HTMLElement | null {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : null;
    const t = path && path.length ? path[0] : e.target;
    return t instanceof HTMLElement ? t : null;
}

/**
 * 在元素所属的具体根内按 id 查找，兼容 Shadow DOM。
 *
 * WHY: 行 id 写在 shadow root 内部的 `<tr>` 上，`document.getElementById` 看不见 shadow 内节点。
 */
export function getElementByIdIn<T extends Element = HTMLElement>(from: Element | null | undefined, id: string): T | null {
    const root = from?.getRootNode() as Document | ShadowRoot | undefined;
    const found = root?.getElementById?.(id);
    return (found ?? document.getElementById(id)) as T | null;
}

/**
 * 取坐标处、且属于 container 子树的最深层元素，兼容 Shadow DOM。
 *
 * WHY: `document.elementFromPoint` 命中 shadow 边界时返回宿主而非内部单元格，
 * 需要逐层下钻 shadowRoot；下钻后用 `contains` 收敛，避免拿到页面上其他组件的元素。
 */
export function elementFromPointIn<T extends Element = HTMLElement>(container: Element | null | undefined, x: number, y: number): T | null {
    if (!container) return null;
    let el = document.elementFromPoint(x, y);
    while (el && (el as HTMLElement).shadowRoot) {
        const inner = (el as HTMLElement).shadowRoot!.elementFromPoint(x, y);
        if (!inner || inner === el) break;
        el = inner;
    }
    return el && container.contains(el) ? (el as T) : null;
}
