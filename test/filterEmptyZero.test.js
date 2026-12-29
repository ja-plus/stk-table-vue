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

const arrayValue = [];
const zeroArrayValue = [0];
const objectValue = { a: 1 };
const edgeData = [
    { id: 1, value: 0 },
    { id: 2, value: '' },
    { id: 3, value: ' ' },
    { id: 4, value: false },
    { id: 5, value: arrayValue },
    { id: 6, value: zeroArrayValue },
    { id: 7, value: null },
    { id: 8, value: undefined },
    { id: 9, value: '0' },
    { id: 10, value: 1 },
    { id: 11, value: '1' },
    { id: 12, value: '01' },
    { id: 13, value: true },
    { id: 14, value: objectValue },
    { id: 15, value: '  ' },
];

async function filterEdgeBy(values) {
    const wrapper = mount(StkTable, { props: { rowKey: 'id', columns, dataSource: edgeData } });
    const ids = await filterBy(wrapper, values);
    wrapper.unmount();
    return ids;
}

test('filter 0 only matches number 0 and numeric string "0"', async () => {
    expect(await filterEdgeBy([0])).toEqual(['1', '9']);
});

test('filter empty and whitespace-only strings use strict equality', async () => {
    expect(await filterEdgeBy([''])).toEqual(['2']);
    expect(await filterEdgeBy([' '])).toEqual(['3']);
    expect(await filterEdgeBy(['  '])).toEqual(['15']);
});

test('filter booleans only match the same boolean', async () => {
    expect(await filterEdgeBy([false])).toEqual(['4']);
    expect(await filterEdgeBy([true])).toEqual(['13']);
});

test('filter arrays and objects match by reference', async () => {
    expect(await filterEdgeBy([arrayValue])).toEqual(['5']);
    expect(await filterEdgeBy([zeroArrayValue])).toEqual(['6']);
    expect(await filterEdgeBy([objectValue])).toEqual(['14']);
    expect(await filterEdgeBy([[]])).toEqual([]);
});

test('filter keeps number and numeric string compatibility', async () => {
    expect(await filterEdgeBy([1])).toEqual(['10', '11', '12']);
    expect(await filterEdgeBy(['01'])).toEqual(['10', '12']);
    expect(await filterEdgeBy(['0'])).toEqual(['1', '9']);
});

test('filter null and undefined match only themselves', async () => {
    expect(await filterEdgeBy([null])).toEqual(['7']);
    expect(await filterEdgeBy([undefined])).toEqual(['8']);
});
