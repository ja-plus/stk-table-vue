import { defineComponent, h } from 'vue';
import { reuseCustomCell, type StkTableColumn } from '@/StkTable';

type Row = { id: number; name: string };
const Cell = defineComponent({ props: ['row'], render: () => h('span') });
const columns: StkTableColumn<Row>[] = [
    { dataIndex: 'name', customCell: reuseCustomCell(Cell) },
    {
        dataIndex: 'id',
        customCell: reuseCustomCell(({ row }) => {
            // @ts-expect-error 行类型应由列配置推断
            row.unknown;
            return h('span', row.id.toFixed());
        }),
    },
];
