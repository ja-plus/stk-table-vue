# Scrollbar

## Built-in Scrollbar <Badge type="tip" text="^0.9.0" />

<span style="color: #ff9800;">Can solve scrolling white screen issues.</span>

### Scrollbar Modes

Enable built-in scrollbars via `props.scrollbar`, supporting DOM thumbs and the native scrollbar proxy.

```vue
<StkTable virtual scrollbar />
<StkTable virtual :scrollbar="{ width: 10, height: 10 }" />
<StkTable virtual virtual-x :scrollbar="{ mode: 'native-proxy' }" />
```

- `scrollbar` or `mode: 'dom'`: built-in DOM thumbs; `width`, `height`, `minWidth`, and `minHeight` apply to DOM mode only.
- `mode: 'native-proxy'` <Badge type="tip" text="^1.3.1" />: puts both scrollbars in a separate native scroll area kept in sync with the table in both directions. The browser and OS control their appearance, visibility, and dragging, and the area stays intact when virtual scrolling refreshes content.

::: tip Note
* Only effective when using virtual scrolling (`virtual`).
* Not effective on mobile devices. (`^0.11.13`)
* Touch devices still scroll the table itself.
:::

::: tip Future default
`native-proxy` is currently opt-in. Once verified stable, it will become the table's default behavior in the next major version.
:::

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
| `'native'` | The main container's native scrollbar (default, `scrollbar: false`) |
| `'dom'` | Built-in DOM thumb; default when `scrollbar: true` or when `mode` is omitted in the object form |
| `'native-proxy'` <Badge type="tip" text="^1.3.1" /> | A separate native scroll area synced with the table in both directions, keeping the browser-native look |

## Style Customization

### Native Scrollbar

The component uses **native scrollbar** by default and relies entirely on browser scrollbar styles.

If you need to customize scrollbar styles, you can do so through CSS. Add the `class` to the `StkTable` node.

```vue
<StkTable class="scrollbar"></StkTable>
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

The following example uses `::-webkit-scrollbar` to style the scrollbar.

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

Effective in browsers with `Blink` or `webkit` engines (Chrome, Safari, Opera) (refer to [::-webkit-scrollbar | MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/::-webkit-scrollbar)).

### DOM Thumb

DOM thumbs can be customized using the following CSS variables (effective only for `mode: 'dom'`):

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

### Native Scrollbar Proxy (native-proxy)

Styling works differently in `native-proxy` mode: it renders separate native scroll areas (`.stk-sb-native.horizontal` / `.stk-sb-native.vertical`), which are not affected by the CSS variables above, and the table's own scrollbars are hidden. To customize its appearance, style the native scrollbars of `.stk-sb-native` directly:

```css
.stk-table .stk-sb-native::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.stk-table .stk-sb-native::-webkit-scrollbar-thumb {
  background-color: #c1c1d7;
  border-radius: 4px;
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
