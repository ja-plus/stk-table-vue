/**
 * @vitest-environment happy-dom
 *
 * 默认模板路径普通单元格文本指令回归用例。
 */
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick, reactive, shallowRef } from 'vue';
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

    test('虚拟滚动模板路径：悬浮单元格内容更新后 title 同步刷新', async () => {
        const rows = Array.from({ length: 100 }, (_, i) => ({ id: i, name: `old-${i}` }));
        const rowsRef = shallowRef(rows);
        const Host = defineComponent({
            setup() {
                return () =>
                    h(StkTable, {
                        rowKey: 'id',
                        virtual: true,
                        columns: [{ title: 'name', dataIndex: 'name', width: 120 }],
                        dataSource: rowsRef.value,
                        rowHeight: 28,
                    });
            },
        });
        const wrapper = mount(Host);
        const table = wrapper.findComponent(StkTable);
        Object.defineProperty(table.element, 'clientHeight', { configurable: true, value: 300 });
        table.vm.initVirtualScrollY();
        await nextTick();

        const td = table.element.querySelector('tbody tr[data-row-key="0"] td');
        td.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        const wrapperEl = td.querySelector('.table-cell-wrapper');
        expect(wrapperEl.getAttribute('title')).toBe('old-0');

        rows[0].name = 'new-0';
        rowsRef.value = rows.slice();
        await table.vm.$nextTick();
        expect(wrapperEl.textContent).toBe('new-0');
        expect(wrapperEl.getAttribute('title')).toBe('new-0');
        wrapper.unmount();
    });
});
