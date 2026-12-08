# 列拖动更换顺序

* 配置 `headerDrag` 属性，可以启用列拖动更换顺序的功能。
* `columns` 配置为 `v-model`修饰。

```js
<StkTable
    header-drag // [!code ++]
    :columns="columns" // [!code --]
    v-model:columns="columns" // [!code ++]
></StkTable>
```

尝试拖动表头

拖动时，被拖动的整列（表头与单元格）半透明；悬停到其他表头上时，落点整列高亮，指针离开表头（移入表体或移出表格）后高亮消失。

拖拽影像为整列（表头 + 可视区内的单元格），拖动时看起来是抓起整列。

<demo vue="advanced/header-drag/HeaderDrag.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/advanced/header-drag/HeaderDrag.vue"></demo>

## 通过事件更改顺序
```ts
/**
 * 表头列拖动事件
 * ```(dragStartKey: string, targetColKey: string)```
 */
(e: 'col-order-change', dragStartKey: string, targetColKey: string): void;
```

这样，您可以不用在 `columns` 前添加 `v-model` 修饰符，手动更新 `columns` 数组的顺序即可。

## API

### props.headerDrag

```ts
/** header drag config */
export type HeaderDragConfig<DT extends Record<string, any> = any> =
    | boolean
    | {
          /**
           * 列交换模式
           * - none - 不做任何事
           * - insert - 插入(默认值)
           * - swap - 交换
           */
          mode?: 'none' | 'insert' | 'swap';
          /** 禁用拖动的列 */
          disabled?: (col: StkTableColumn<DT>) => boolean;
      };
```

### emit
```ts
/**
 * 表头列拖动事件
 * ```(dragStartKey: string, targetColKey: string)```
 */
(e: 'col-order-change', dragStartKey: string, targetColKey: string): void;
/**
 * 表头列拖动开始
 * ```(dragStartKey: string)```
 */
(e: 'th-drag-start', dragStartKey: string): void;
/**
 * 表头列拖动drop
 * ```(targetColKey: string)```
 */
(e: 'th-drop', targetColKey: string): void;
```
