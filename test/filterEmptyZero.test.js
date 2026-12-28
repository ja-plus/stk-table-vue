/**
 * @vitest-environment happy-dom
 *
 * 筛选值 0 不应匹配空字符串单元格（原先使用 `==`，`'' == 0` 为 true）。
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { expect, test } from 'vitest';

const columns = [
    { title: 'id', dataIndex: 'id', width: 100 },
    { title: 'value', dataIndex: 'value', width: 100 },
];

const data = [
    { id: 1, value: 0 },
    { id: 2, value: '' },
    { id: 3, value: 1 },
    { id: 4, value: '1' },
];

function getRowIds(wrapper) {
    return wrapper.findAll('tbody.stk-tbody-main > tr[data-row-key]').map(tr => tr.attributes('data-row-key'));
}

async function filterBy(wrapper, values) {
    wrapper.vm.setFilter({ value: { value: values } });
    await wrapper.vm.$nextTick();
    return getRowIds(wrapper);
}

test('filter 0 does not match empty string cell', async () => {
    const wrapper = mount(StkTable, { props: { rowKey: 'id', columns, dataSource: data } });
    expect(await filterBy(wrapper, [0])).toEqual(['1']);
    wrapper.unmount();
});

test('filter empty string does not match 0', async () => {
    const wrapper = mount(StkTable, { props: { rowKey: 'id', columns, dataSource: data } });
    expect(await filterBy(wrapper, [''])).toEqual(['2']);
    wrapper.unmount();
});

test('filter 1 still matches both number 1 and string "1"', async () => {
    const wrapper = mount(StkTable, { props: { rowKey: 'id', columns, dataSource: data } });
    expect(await filterBy(wrapper, [1])).toEqual(['3', '4']);
    wrapper.unmount();
});

test('clearing the filter restores all rows', async () => {
    const wrapper = mount(StkTable, { props: { rowKey: 'id', columns, dataSource: data } });
    await filterBy(wrapper, [0]);
    wrapper.vm.setFilter(null);
    await wrapper.vm.$nextTick();
    expect(getRowIds(wrapper)).toEqual(['1', '2', '3', '4']);
    wrapper.unmount();
});

test('filter keeps the existing comparison for non-empty values', async () => {
    const wrapper = mount(StkTable, { props: { rowKey: 'id', columns, dataSource: data } });
    expect(await filterBy(wrapper, ['01'])).toEqual(['3']);
    wrapper.unmount();
});
