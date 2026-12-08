/**
 * React 18 直连 `<stk-table>` Web Component 的验收 harness（task 8.3，不引入任何桥接库）。
 *
 * 关键点（全部是 WC DOM API 实测语义）：
 * - 数组/对象 props 不能用 JSX 属性传（React 会 setAttribute 成字符串），必须 ref + effect 赋 property；
 * - `rowKey` 要早于 `dataSource`，否则行键退化为随机串；
 * - 自定义事件不冒泡且 React 的 `onXxx` 走合成事件，所以用 addEventListener；载荷在 `e.detail`（参数数组）；
 * - 宿主级 `--stk-*` 变量通过 style 传（React 支持 CSS 自定义属性）。
 */
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../lib-wc/stk-table-wc.js';

type Row = { id: number; name: string; age: number };

const COLS = [
    { title: 'Name', dataIndex: 'name', width: 240, sorter: true },
    { title: 'Age', dataIndex: 'age', width: 140, sorter: true },
    { title: 'Addr', dataIndex: 'addr', width: 260 },
];
const DATA: (Row & { addr: string })[] = Array.from({ length: 10000 }, (_, i) => ({
    id: i,
    name: `name-${i}`,
    age: i % 99,
    addr: `addr-${i}`,
}));

function StkTable(props: { height: number; onSort?: (detail: unknown) => void; theme?: 'light' | 'dark' }) {
    const ref = useRef<HTMLElement>(null);

    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        // 顺序：标量 → rowKey → columns → dataSource
        (el as any).virtual = true;
        (el as any).rowHeight = 28;
        (el as any).rowKey = 'id';
        (el as any).columns = COLS;
        (el as any).dataSource = DATA;
    }, []);

    useEffect(() => {
        const el = ref.current;
        if (!el || !props.onSort) return;
        const handler = (e: Event) => props.onSort((e as CustomEvent).detail);
        el.addEventListener('sort-change', handler);
        return () => el.removeEventListener('sort-change', handler);
    }, [props.onSort]);

    useEffect(() => {
        const el = ref.current;
        if (el) (el as any).theme = props.theme || 'light';
    }, [props.theme]);

    return <stk-table ref={ref as any} style={{ height: props.height, ['--stk-th-bgc' as any]: '#e8f0fe' }} data-testid="stk" />;
}

function App() {
    const [lastSort, setLastSort] = useState<string>('none');
    const [height, setHeight] = useState(420);
    return (
        <div>
            <StkTable height={height} theme="light" onSort={detail => setLastSort(JSON.stringify((detail as unknown[]).map(x => (x && typeof x === 'object' ? 'obj' : x))))} />
            <button id="btn-resize" onClick={() => setHeight(h => h + 60)}>resize</button>
            <button id="btn-scroll" onClick={() => (document.querySelector('stk-table') as any).scrollTo(2800, 0)}>scrollTo</button>
            <div id="log">sort-detail: {lastSort}</div>
        </div>
    );
}

createRoot(document.getElementById('root')!).render(<App />);
(window as any).__ready = true;
