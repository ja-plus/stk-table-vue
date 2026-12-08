/**
 * Web Component 类型声明的类型测试（openspec spec/web-component「类型声明」要求）。
 * 由 `pnpm test:types` 经 type-tests 工程编译校验，只要求类型通过，不运行。
 */
import type { StkTableElement, StkTableElementLike, StkTableEventDetails } from '../lib-wc/stk-table-wc';
import type { StkTableColumn } from '../src/StkTable/types/index';

type User = { id: number; name: string; age: number };

// 1) HTMLElementTagNameMap 增强：标签名字符串即可得到 StkTableElement
const el = document.createElement('stk-table');
const el2 = document.querySelector('stk-table');

// 2) props 与 Vue 版同名，复杂值走 property
el.columns = [{ title: 'Name', dataIndex: 'name', width: 120 }] satisfies StkTableColumn<User>[];
el.dataSource = [{ id: 1, name: 'a', age: 1 }];
el.virtual = true;
el.rowHeight = 28;
el.theme = 'dark';
// @ts-expect-error theme 只接受 'light' | 'dark'
el.theme = 'blue';
// @ts-expect-error rowHeight 为 number，字符串需走 attribute
el.rowHeight = '28';

// 3) defineExpose 代理：方法可直接调用，ref 已解包为值
el.initVirtualScroll();
el.scrollTo(100, 0);
el.scrollTo({ top: { index: 5 } });
const rows: Record<string, any>[] = el.getTableData();
const sortKey: string | number | symbol | undefined = el.sortCol;
el.setHighlightDimRow([1, '2'], { duration: 800 });
const area = el.getSelectedArea();
const areaRows: unknown[] = area.rows;

// 4) 事件 detail 为参数数组，按下标取与 Vue emit 一致的参数
el.addEventListener('sort-change', e => {
    const [col, order, data] = e.detail;
    const colKey: string | number | symbol | undefined = col?.dataIndex;
    void order;
    void data;
    void colKey;
});
el.addEventListener('row-click', e => {
    const [ev, row, data] = e.detail;
    const idx: number = data.rowIndex;
    void ev;
    void row;
    void idx;
});
// 与原生事件重名的滚动事件已改名为 stk-scroll
el.addEventListener('stk-scroll', e => {
    const [, range] = e.detail;
    const start: number = range.startIndex;
    void start;
});
el.addEventListener('toggle-tree-expand', e => {
    const [{ expanded, row }] = e.detail;
    void expanded;
    void row;
});
// @ts-expect-error 未在事件表中的名字不会被推导为元组 detail
el.addEventListener('no-such-event', e => void e.detail[0]);

// 5) detail 元组类型表可被单独引用
type SortChangeDetail = StkTableEventDetails<User>['sort-change'];
const detail0: SortChangeDetail[0] = null;

// 6) 泛型形态：需要精确行类型时断言为 StkTableElementLike<T>
const typed = el as unknown as StkTableElementLike<User>;
typed.dataSource = [{ id: 1, name: 'a', age: 2 }];
typed.setRowExpand(1, true);
// @ts-expect-error 行类型上没有 score 字段
typed.dataSource = [{ id: 1, name: 'a', age: 2, score: 1 }];

void el2;
void rows;
void sortKey;
void areaRows;
void detail0;
