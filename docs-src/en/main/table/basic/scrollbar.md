# Scrollbar

## Style
The component shows the browser's **native scrollbar** by default (`mode: 'native-proxy'`); its appearance is determined by the browser and OS.

To style the table’s scrollbar and its corner with CSS, select `mode: 'native'` and add a class to `StkTable`.

```vue
<StkTable class="scrollbar" :scrollbar="{ mode: 'native' }" />
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

The following example uses `::-webkit-scrollbar` to style the scrollbar.

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

Effective in browsers with `Blink` or `webkit` engines (Chrome, Safari, Opera) (refer to [::-webkit-scrollbar | MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/::-webkit-scrollbar)).

## Built-in Scrollbar <Badge type="tip" text="^0.9.0" />

<span style="color: #ff9800;">Can solve scrolling white screen issues.</span>

### DOM Thumb

Built-in DOM-implemented scrollbar, enabled via `props.scrollbar`.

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
::: tip Note
* Only effective when using virtual scrolling (`virtual`).
* Not effective on mobile devices. (`^0.11.13`)
* While dragging, the thumb tracks the pointer 1:1: the content position is derived from the thumb's fraction of the track × the live total height, so the thumb never drifts even if the total height changes mid-drag (e.g. `autoRowHeight` measurements). A single drag to the end of the track reaches the live bottom, and the thumb stays put on release.
:::

<demo vue="basic/scrollbar-style/CustomScrollbar.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/CustomScrollbar.vue"></demo>

### Native Scrollbar Proxy <Badge type="tip" text="^1.3.1" />

<span style="color: #ff9800;">Since 1.3.1, this is the default mode when `scrollbar` is omitted.</span>

```vue
<StkTable virtual virtual-x :scrollbar="{ mode: 'native-proxy' }" />
```

The `native-proxy` mode puts both scrollbars in a separate native scroll area kept in sync with the table in both directions. The browser and OS control their appearance, visibility, and dragging, and the area stays intact when virtual scrolling refreshes content. `scrollbar` or `mode: 'dom'` still uses DOM thumbs, where `width`, `height`, `minWidth`, and `minHeight` apply; touch devices still scroll the table itself.

<demo vue="basic/scrollbar-style/NativeScrollbar.vue"></demo>

### API Reference

#### ScrollbarOptions Type

```typescript
interface ScrollbarOptions {
  /** Whether to enable scrollbar */
  enabled?: boolean;
  /** Table-native scrollbar, DOM thumb, or a separate native scrollbar proxy */
  mode?: 'native' | 'dom' | 'native-proxy';
  /** Vertical scrollbar width default: 8 */
  width?: number;
  /** Horizontal scrollbar height default: 8 */
  height?: number;
  /** Scrollbar thumb minimum width default: 20 */
  minWidth?: number;
  /** Scrollbar thumb minimum height default: 20 */
  minHeight?: number;
}
```

`mode` values:

| Value | Description |
| --- | --- |
| `'native'` | The main container's native scrollbar (default when `scrollbar: false`) |
| `'dom'` | Built-in DOM thumb; default when `scrollbar: true` or when `mode` is omitted in the object form |
| `'native-proxy'` | A separate native scroll area synced with the table in both directions, keeping the browser-native look (default) |

### Style Customization

You can customize the appearance of the scrollbar using CSS variables:

```css
.stk-table {
  --scrollbar-thumb-color: #c1c1d7;
  --scrollbar-thumb-hover-color: #a8a8c1;
  --scrollbar-track-color: transparent;
}

/* Dark theme */
.stk-table.dark {
  --scrollbar-thumb-color: rgba(93, 96, 100, .9);
  --scrollbar-thumb-hover-color: #727782;
}
```

## Key Scroll

> **Preconditions**: arrow keys are intercepted only when **virtual scroll is enabled** (non-virtual uses browser default scrolling). Additionally, one of the following must hold:
>
> 1. The mouse is hovering over the table; or
> 2. **The table or one of its descendants has keyboard focus**: tab to focus the container (auto `tabindex="0"` when virtual is on), or focus a sortable header.
>
> Condition 2 lets keyboard-only users (who never touched the mouse) scroll with arrow keys.

| Key | Description | Function |
| --- | --- | --- |
| `ArrowUp` | Up arrow key | Scroll up one row |
| `ArrowDown`| Down arrow key | Scroll down one row |
| `ArrowLeft`| Left arrow key | Scroll left 50px |
| `ArrowRight`| Right arrow key | Scroll right 50px |
| `PageUp`| -- | Scroll up one page |
| `PageDown`| -- | Scroll down one page |
| `Home`| -- | Scroll to top |
| `End`| -- | Scroll to bottom |
