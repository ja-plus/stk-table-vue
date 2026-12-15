# 滚动白屏及固定列跳动处理

快速滚动或拖动滚动条时出现短暂空白（白屏）、拖动不跟手或固定列跳动，通常是因为虚拟滚动频繁重绘行节点，与浏览器原生滚动条及内容高度变化不同步。优先通过 `props.scrollbar` 接管滚动条，再按现象尝试其它方式。

## 配置滚动条 `props.scrollbar`

内置滚动条可以解决滚动白屏（仅 `virtual` 下生效，移动端无效）：

- `scrollbar: true` 或 `mode: 'dom'`：DOM 滑块，拖拽与指针 1:1 跟手，适合拖动原生滚动条白屏或需要自定义滑块样式。
- `mode: 'native-proxy'`（`^1.3.1`）：保留原生滚动条外观，独立原生滚动区与主表双向同步；推荐优先尝试，可同时解决白屏及拖动滚动条时固定列跳动。

详见 [滚动条模式](/main/table/basic/scrollbar.md#滚动条模式) 与 [原生滚动条代理 (native-proxy)](/main/table/basic/scrollbar.md#原生滚动条代理-native-proxy)。

## 按行滚动 `props.scrollRowByRow`

纵向只滚动整数行；`scroll-row-by-row="scrollbar"` 仅在拖动滚动条时生效，可减少拖动白屏的影响（`^0.7.2`）。

详见 [按行滚动](/main/table/basic/scroll-row-by-row.md#按行滚动)。

## 滚轮滚动 `props.smoothScroll`

Chrome > 85 默认关闭平滑滚动，使用 `onwheel` 代理滚动防止滚轮过快白屏；设为 `true` 滚动更平滑，但滚动过快可能白屏。

详见 [props.smoothScroll](/main/other/optimize.md#props-smoothscroll)。

## 样式与渲染

- 不要在 `.stk-table` 元素上添加背景颜色。
- 尝试对每行 `tr` 做合成层分层（可能影响字体/背景颜色渲染），详见 [tr 分层](/main/other/optimize.md#tr-分层)。
- `autoRowHeight` 下内容总高随滚动变化，原生滚动条容易丢失指针映射，建议开启内置滚动条；可提前计算行高时，使用 [Pretext 预计算行高](/main/table/advanced/auto-height-virtual.md#使用-pretext-预计算行高) 避免滚动条抖动。
- 固定列跳动：除开启 `scrollbar` 外，若开启纵向虚拟滚动、未开启横向虚拟滚动且部分列未设置宽度，请避免使用 [relative fixed](/main/other/optimize.md#relative-fixed)。

