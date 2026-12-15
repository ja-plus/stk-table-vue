/**
 * @vitest-environment happy-dom
 *
 * 回归用例：列宽未铺满容器时，fixed:right 末列的左侧拖动条应调整上一列。
 *
 * fixedCols 原先无条件收录最右侧连续的 fixed:right 列（0c8fb59），
 * useColResize 据此把左拖动条当成“吸附中”反向调整自身，
 * 导致列未铺满容器（sticky 实际未生效）时，拖末列左侧却改了末列自己。
 */
import { mount } from '@vue/test-utils';
import { StkTable } from '@/StkTable';
import { describe, expect, test } from 'vitest';

const COL_WIDTH = 100;
const dataSource = [{ name: 'Alice', age: 25, address: 'Beijing', op: '--' }];

function createColumns(lastFixed) {
    return [
        { dataIndex: 'name', title: 'Name', width: COL_WIDTH },
        { dataIndex: 'age', title: 'Age', width: COL_WIDTH },
        { dataIndex: 'address', title: 'Address', width: COL_WIDTH },
        { dataIndex: 'op', title: 'Op', width: COL_WIDTH, ...(lastFixed ? { fixed: 'right' } : {}) },
    ];
}

/** 拖动末列左侧拖动条，向右拖 DRAG_PX */
function dragLeftHandleOfLastCol(containerWidth, lastFixed) {
    const columns = createColumns(lastFixed);
    const wrapper = mount(StkTable, {
        props: { rowKey: 'name', columns, dataSource, colResizable: true },
    });
    Object.defineProperty(wrapper.element, 'clientWidth', { configurable: true, value: containerWidth });
    // onMounted 的 updateFixedShadow 先于 clientWidth mock 执行，用真实容器宽度重算一次
    wrapper.vm.$.setupState.updateFixedShadow();

    const ths = wrapper.findAll('.stk-table-main thead > tr > th');
    const handle = ths[ths.length - 1].find('.table-header-resizer.left');
    expect(handle.exists()).toBe(true);

    const startX = 300;
    const DRAG_PX = 50;
    handle.trigger('mousedown', { clientX: startX });
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: startX + DRAG_PX }));
    window.dispatchEvent(new MouseEvent('mouseup', { clientX: startX + DRAG_PX }));

    const widthOf = dataIndex => columns.find(col => col.dataIndex === dataIndex).width;
    return { address: widthOf('address'), op: widthOf('op') };
}

describe('列宽拖动：fixed:right 末列的左侧拖动条', () => {
    test('列未铺满容器：调整上一列，末列不变', () => {
        // 列总宽 400 < 容器 1000，末列 sticky 未生效，仍在自然位置
        expect(dragLeftHandleOfLastCol(1000, true)).toEqual({ address: '150px', op: COL_WIDTH });
    });

    test('列未铺满容器且末列非固定：调整上一列', () => {
        expect(dragLeftHandleOfLastCol(1000, false)).toEqual({ address: '150px', op: COL_WIDTH });
    });

    test('列溢出容器：末列吸附在右侧，反向调整自身', () => {
        // 列总宽 400 > 容器 300，末列被遮挡并吸附在右边缘，左拖动条即其自身边界
        expect(dragLeftHandleOfLastCol(300, true)).toEqual({ address: COL_WIDTH, op: '50px' });
    });
});
