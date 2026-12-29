import { ShallowRef } from 'vue';
import { PrivateStkTableColumn, RowKeyGen, UniqKey } from './types';

export function useMaxRowSpan(
    props: any,
    tableHeaderLast: ShallowRef<PrivateStkTableColumn<any>[]>,
    rowKeyGen: RowKeyGen,
    dataSourceCopy: ShallowRef<any[]>,
) {
    /** max rowspan of each row */
    const maxRowSpan = new Map<UniqKey, number>();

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

        // 收集带 mergeCells 的列及其真实列索引（保证 colIndex 入参与其他调用处一致）
        const columnsWithMerge: { col: PrivateStkTableColumn<any>; index: number }[] = [];
        for (let i = 0; i < columns.length; i++) {
            if (columns[i].mergeCells) columnsWithMerge.push({ col: columns[i], index: i });
        }
        if (!columnsWithMerge.length) return;

        const dataLength = data.length;
        const mergeColumnsLength = columnsWithMerge.length;

        for (let rowIndex = 0; rowIndex < dataLength; rowIndex++) {
            const row = data[rowIndex];
            let rowMax = 1;

            for (let colIndex = 0; colIndex < mergeColumnsLength; colIndex++) {
                const { col, index } = columnsWithMerge[colIndex];
                const { rowspan = 1 } = col.mergeCells!({ row, col, rowIndex, colIndex: index }) || {};
                if (rowspan > rowMax) rowMax = rowspan;
            }

            // 仅对有跨行合并的行计算 rowKey 并写入 Map，普通行跳过 rowKeyGen/Map 操作
            if (rowMax > 1) {
                const rowKey = rowKeyGen(row);
                // 保持旧语义：重复 rowKey 时保留最大 rowspan
                if (rowMax > (maxRowSpan.get(rowKey) || 0)) maxRowSpan.set(rowKey, rowMax);
                if (rowMax > maxRowSpanValue) maxRowSpanValue = rowMax;
            }
        }
    }
    return [maxRowSpan, updateMaxRowSpan, () => maxRowSpanValue] as const;
}
