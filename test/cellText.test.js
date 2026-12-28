/**
 * @vitest-environment happy-dom
 *
 * 默认模板路径普通单元格文本指令回归用例。
 */
import { mount } from '@vue/test-utils';
import { nextTick, reactive } from 'vue';
import { StkTable } from '@/StkTable';
import { describe, expect, test } from 'vitest';

describe('cellText', () => {
    test('响应式对象单元格的嵌套字段变化会刷新显示文本', async () => {
        const data = reactive([{ id: 1, meta: { city: 'A' } }]);
        const wrapper = mount(StkTable, {
            props: {
                rowKey: 'id',
                columns: [{ title: 'meta', dataIndex: 'meta', width: 120 }],
                dataSource: data,
            },
        });

        const getText = () => wrapper.find('tbody tr[data-row-key="1"] td[data-col-key="meta"] .table-cell-wrapper').text();
        expect(getText()).toContain('A');

        data[0].meta.city = 'B';
        await nextTick();
        expect(getText()).toContain('B');

        wrapper.unmount();
    });
});
