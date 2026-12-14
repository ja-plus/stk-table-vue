# 滚动条

## 设置滚动条样式
组件默认使用**原生滚动条**，完全依赖浏览器的滚动条样式。

如果需要自定义滚动条样式，可以通过CSS来实现。将`class`加在 `StkTable` 节点上即可

```vue
<StkTable class="scrollbar"></StkTable>
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

下面这个例子使用 `::-webkit-scrollbar` 来设置滚动条的样式。

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

在 `Blink`或`webkit`内核的浏览器(Chrome, Safari, Opera)中生效（参考[::-webkit-scrollbar | MDN](https://developer.mozilla.org/zh-CN/docs/Web/CSS/::-webkit-scrollbar)）。

## 内置的滚动条(`^0.9.0`)

### DOM 滑块

内置DOM实现的滚动条，通过 `props.scrollbar` 启用。

<span style="color: #ff9800;">可以解决滚动白屏问题。</span>

```ts 
<StkTable 
  virtual
  scrollbar //[!code ++]
></StkTable>
<StkTable
  virtual
  :scrollbar="{ width: 10, height: 10 }" // [!code ++]
></StkTable>
```
::: tip 注意
* 仅在虚拟列表(virtual)下生效。
* 移动端不生效。(`^0.11.13`)
* 拖拽期间滑块与指针 1:1 跟手：内容位置按「滑块在轨道上的比例 × 实时总高」换算，即使 `autoRowHeight` 实测在拖拽期间改变总高，滑块也不会漂移；一次拖到轨道底部即可到达内容底部，松手后位置保持不变。
:::

<demo vue="basic/scrollbar-style/CustomScrollbar.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/CustomScrollbar.vue"></demo>

### 原生滚动条代理

```vue
<StkTable virtual virtual-x :scrollbar="{ mode: 'native' }" />
```

`native` 模式将横纵滚动条放在独立的原生滚动区，和主表双向同步。滑块的外观、显隐和拖动由浏览器与系统决定，表格换窗不会替换滑块所在的滚动区。`scrollbar` 或 `mode: 'dom'` 继续使用原有 DOM 滑块；`width`、`height`、`minWidth` 和 `minHeight` 只对 DOM 模式生效。触屏设备仍使用主表自带的滚动。

<demo vue="basic/scrollbar-style/NativeScrollbar.vue"></demo>

### API 参考

#### ScrollbarOptions 类型

```typescript
interface ScrollbarOptions {
  /** 是否启用滚动条 */
  enabled?: boolean;
  /** DOM 滑块（默认）或原生滚动条代理 */
  mode?: 'dom' | 'native';
  /** 垂直滚动条宽度 default: 8 */
  width?: number;
  /** 水平滚动条高度 default: 8 */
  height?: number;
  /** 滚动条滑块最小宽度 default: 20 */
  minWidth?: number;
  /** 滚动条滑块最小高度 default: 20 */
  minHeight?: number;
}
```

### 样式定制

可以通过 CSS 变量自定义滚动条的外观：

```css
.stk-table {
  --scrollbar-thumb-color: #c1c1d7;
  --scrollbar-thumb-hover-color: #a8a8c1;
  --scrollbar-track-color: transparent;
}

/* 深色主题 */
.stk-table.dark {
  --scrollbar-thumb-color: rgba(93, 96, 100, .9);
  --scrollbar-thumb-hover-color: #727782;
}
```

## 按键滚动

> **前提**：仅在**虚拟滚动开启**时接管方向键（非虚拟使用浏览器默认滚动）。同时需满足以下任一条件：
>
> 1. 鼠标悬浮在表格上；
> 2. **表格或内部元素持有键盘焦点**：Tab 聚焦到表格容器（虚拟滚动开启时容器自动 `tabindex="0"`），或聚焦到可排序表头。
>
> 条件 2 保证纯键盘用户（从未使用鼠标）也能方向键滚动。

| 按键 | 描述 | 功能 |
| --- | --- | --- |
| `ArrowUp` | 上方向键 | 向上滚动一行 |
| `ArrowDown`| 下方向键 | 向下滚动一行 |
| `ArrowLeft`| 左方向键 | 向左滚动50px |
| `ArrowRight`| 右方向键 | 向右滚动50px |
| `PageUp`| -- | 向上滚动一页 |
| `PageDown`| -- | 向下滚动一页 |
| `Home`| -- | 滚动到顶部 |
| `End`| -- | 滚动到底部 |