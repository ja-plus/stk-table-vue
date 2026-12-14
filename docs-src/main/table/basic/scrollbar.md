# 滚动条

## 设置滚动条样式
组件默认使用浏览器**原生滚动条**（默认 `mode: 'native-proxy'`），外观由浏览器和系统决定。

要通过 CSS 定制主表滚动条（包括右下角），使用 `mode: 'native'`，并在 `StkTable` 上添加样式类。

```vue
<StkTable class="scrollbar" :scrollbar="{ mode: 'native' }" />
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

下面这个例子使用 `::-webkit-scrollbar` 来设置滚动条的样式。

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

在 `Blink`或`webkit`内核的浏览器(Chrome, Safari, Opera)中生效（参考[::-webkit-scrollbar | MDN](https://developer.mozilla.org/zh-CN/docs/Web/CSS/::-webkit-scrollbar)）。

## 内置的滚动条 <Badge type="tip" text="^0.9.0" />

<span style="color: #ff9800;">可以解决滚动白屏问题。</span>

### DOM 滑块

内置DOM实现的滚动条，通过 `props.scrollbar` 启用。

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

### 原生滚动条代理 <Badge type="tip" text="^1.3.1" />

<span style="color: #ff9800;">从 `1.3.1` 开始，未传 `scrollbar` 时该模式为默认值。</span>

```vue
<StkTable virtual virtual-x :scrollbar="{ mode: 'native-proxy' }" />
```

`native-proxy` 模式把横纵滚动条放进独立的原生滚动区，与主表双向同步。滑块外观、显隐和拖动由浏览器与系统决定，虚拟滚动刷新内容时滚动区保持不变。`scrollbar` 或 `mode: 'dom'` 仍使用 DOM 滑块，`width`、`height`、`minWidth`、`minHeight` 仅对 DOM 模式生效；触屏设备仍滚动主表本身。

<demo vue="basic/scrollbar-style/NativeScrollbar.vue"></demo>

### API 参考

#### ScrollbarOptions 类型

```typescript
interface ScrollbarOptions {
  /** 是否启用滚动条 */
  enabled?: boolean;
  /** 主表原生滚动条、DOM 滑块或独立原生代理 */
  mode?: 'native' | 'dom' | 'native-proxy';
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

`mode` 取值：

| 值 | 说明 |
| --- | --- |
| `'native'` | 主表容器的原生滚动条（`scrollbar: false` 时的默认值） |
| `'dom'` | 内置 DOM 滑块；`scrollbar: true` 或对象形式省略 `mode` 时的默认值 |
| `'native-proxy'` | 独立原生滚动区，与主表双向同步，保留浏览器原生外观（默认） |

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