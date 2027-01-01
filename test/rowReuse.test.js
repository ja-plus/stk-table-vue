// @vitest-environment happy-dom
import { mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { expect, test, vi } from 'vitest';
import { StkTable } from '@/StkTable';

test('虚拟表深滚后刷新整批报价、清空并重新加载，行内容和点击事件始终对应最新数据', async () => {
    const rows = Array.from({ length: 200 }, (_, id) => ({ id, price: id + 1 }));
    const wrapper = mount(StkTable, {
        props: { virtual: true, rowKey: 'id', rowHeight: 28, columns: [{ dataIndex: 'price' }], dataSource: rows },
    });
    try {
        Object.defineProperty(wrapper.element, 'clientHeight', { value: 280 });
        wrapper.vm.initVirtualScrollY();
        await nextTick();
        const cell = id => wrapper.get(`tr[data-row-key="${id}"] td[data-col-key="price"]`);
        wrapper.element.scrollTop = 2800;
        await wrapper.trigger('scroll');
        await vi.waitFor(() => expect(cell(100).text()).toBe('101'));

        const quotes = rows.map(row => ({ ...row, price: 0 }));
        await wrapper.setProps({ dataSource: quotes });
        expect(wrapper.element.scrollTop).toBe(2800);
        expect(cell(100).text()).toBe('0');
        await cell(100).trigger('click');
        expect(wrapper.emitted('cell-click').at(-1)[1]).toEqual(quotes[100]);

        await wrapper.setProps({ dataSource: [] });
        expect(wrapper.findAll('tbody tr[data-row-key]')).toHaveLength(0);
        // happy-dom 不会在内容清空时自动将滚动位置归零。
        wrapper.element.scrollTop = 0;
        await wrapper.trigger('scroll');
        await wrapper.setProps({ dataSource: rows });
        await vi.waitFor(() => expect(cell(7).text()).toBe('8'));
        expect(cell(0).text()).toBe('1');
        expect(wrapper.find('tr[data-row-key="100"]').exists()).toBe(false);
    } finally {
        wrapper.unmount();
    }
});

test('同一轮关闭 A 展开 B 时，详情组件按业务行重新挂载', async () => {
    const Detail = {
        props: ['row'],
        setup(props) {
            const initial = props.row.id;
            return () => h('span', { class: 'detail' }, `${initial}/${props.row.id}`);
        },
    };
    const col = { dataIndex: 'id', type: 'expand' };
    const wrapper = mount(StkTable, {
        props: { columns: [col], rowKey: 'id', dataSource: [{ id: 'a' }, { id: 'b' }], viewTransition: false },
        slots: { expand: ({ row }) => h(Detail, { row }) },
    });
    wrapper.vm.setRowExpand('a', true, { col });
    await nextTick();
    expect(wrapper.get('.detail').text()).toBe('a/a');
    wrapper.vm.setRowExpand('a', false, { col });
    wrapper.vm.setRowExpand('b', true, { col });
    await nextTick();
    expect(wrapper.get('.detail').text()).toBe('b/b');
    wrapper.unmount();
});

test.each([true, false])('换行时清理行和单元格的高亮，保留业务动画，virtual=%s', async virtual => {
    const wrapper = mount(StkTable, {
        attachTo: document.body,
        props: {
            virtual, rowKey: 'id', rowHeight: 28, columns: [{ dataIndex: 'id' }],
            dataSource: Array.from({ length: 200 }, (_, id) => ({ id })),
        },
    });
    Object.defineProperty(wrapper.element, 'clientHeight', { configurable: true, value: 280 });
    wrapper.vm.initVirtualScrollY();
    await nextTick();
    const row = wrapper.get('[data-row-key="0"]').element;
    const cell = row.querySelector('td');
    const cancel = vi.fn();
    const external = vi.fn();
    for (const el of [row, cell]) {
        el.animate = () => ({ cancel });
        el.getAnimations = () => [{ cancel: external }];
    }
    for (const method of ['animation', 'css']) {
        const options = { method, className: 'flash-test', duration: 5000 };
        wrapper.vm.setHighlightDimCell(0, 'id', options);
        wrapper.vm.setHighlightDimRow([0], options);
    }
    expect(cell.classList.contains('flash-test')).toBe(true);
    expect(row.classList.contains('flash-test')).toBe(true);
    if (virtual) {
        wrapper.element.scrollTop = 2800;
        await wrapper.trigger('scroll');
        await vi.waitFor(() => expect(row.dataset.rowKey).toBe('100'));
    } else {
        await wrapper.setProps({ dataSource: [{ id: 300 }] });
    }
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(external).not.toHaveBeenCalled();
    expect(wrapper.find('.flash-test').exists()).toBe(false);
    wrapper.unmount();
});
