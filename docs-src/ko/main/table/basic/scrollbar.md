# 스크롤바

## 스크롤바 스타일 설정

컴포넌트는 기본적으로 브라우저의 **네이티브 스크롤바**를 표시합니다 (`mode: 'native-proxy'`). 모양은 브라우저와 운영체제를 따릅니다.

CSS로 테이블 스크롤바와 오른쪽 아래 모서리를 꾸미려면 `mode: 'native'`를 지정하고 `StkTable`에 클래스를 추가하세요.

```vue
<StkTable class="scrollbar" :scrollbar="{ mode: 'native' }" />
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

다음 예제에서는 `::-webkit-scrollbar` 를 사용하여 스크롤바 스타일을 설정합니다.

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

`Blink` 또는 `webkit` 엔진 브라우저 (Chrome, Safari, Opera) 에서만 유효합니다 ([::-webkit-scrollbar | MDN](https://developer.mozilla.org/zh-CN/docs/Web/CSS/::-webkit-scrollbar) 참조).

## 내장 스크롤바 <Badge type="tip" text="^0.9.0" />

<span style="color: #ff9800;">스크롤 백색 화면 문제를 해결할 수 있습니다.</span>

### DOM 방식

DOM 기반의 내장 스크롤바는 `props.scrollbar` 를 통해 활성화할 수 있습니다.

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
::: tip 주의
* 가상 목록 (virtual) 에서만 유효합니다.
* 모바일 기기에서는 작동하지 않습니다. (`^0.11.13`)
* 드래그 중 섬은 포인터와 1:1로 추종: 콘텐츠 위치는 "트랙에서 섬의 비율 × 실시간 총 높이"로 환산되므로, 드래그 중 `autoRowHeight` 실측으로 총 높이가 바뀌어도 섬이 어긋나지 않습니다. 한 번 트랙 끝까지 드래그하면 콘텐츠 끝까지 도달하며, 놓아도 위치가 그대로 유지됩니다.
:::

<demo vue="basic/scrollbar-style/CustomScrollbar.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/CustomScrollbar.vue"></demo>

### 네이티브 스크롤바 프록시 <Badge type="tip" text="^1.3.1" />

<span style="color: #ff9800;">1.3.1부터 `scrollbar`를 생략하면 이 모드가 기본값입니다.</span>

```vue
<StkTable virtual virtual-x :scrollbar="{ mode: 'native-proxy' }" />
```

`native-proxy` 모드는 가로·세로 스크롤바를 별도의 네이티브 스크롤 영역에 두고 테이블과 양방향으로 동기화합니다. 모양, 표시 여부, 드래그는 브라우저와 운영체제를 따르며, 가상 스크롤로 내용이 갱신되어도 스크롤 영역은 교체되지 않습니다. `scrollbar` 또는 `mode: 'dom'`은 기존 DOM 방식을 사용하며, `width`, `height`, `minWidth`, `minHeight`는 DOM 모드에서만 적용됩니다. 터치 기기에서는 테이블 자체를 스크롤합니다.

<demo vue="basic/scrollbar-style/NativeScrollbar.vue"></demo>

### API 참조

#### ScrollbarOptions 타입

```typescript
interface ScrollbarOptions {
  /** 스크롤바 활성화 여부 */
  enabled?: boolean;
  /** 테이블 기본 스크롤바, DOM 방식 또는 별도의 네이티브 프록시 */
  mode?: 'native' | 'dom' | 'native-proxy';
  /** 수직 스크롤바 너비 default: 8 */
  width?: number;
  /** 수평 스크롤바 높이 default: 8 */
  height?: number;
  /** 스크롤바 썸 최소 너비 default: 20 */
  minWidth?: number;
  /** 스크롤바 썸 최소 높이 default: 20 */
  minHeight?: number;
}
```

`mode` 값:

| 값 | 설명 |
| --- | --- |
| `'native'` | 테이블 본체의 네이티브 스크롤바 (`scrollbar: false` 일 때의 기본값) |
| `'dom'` | 내장 DOM 섬. `scrollbar: true` 또는 객체 형식에서 `mode`를 생략했을 때의 기본값 |
| `'native-proxy'` | 별도의 네이티브 스크롤 영역. 테이블과 양방향으로 동기화되고 브라우저 기본 모양을 유지합니다 (기본값) |

### 스타일 커스터마이징

CSS 변수를 통해 스크롤바 외관을 커스터마이징할 수 있습니다:

```css
.stk-table {
  --scrollbar-thumb-color: #c1c1d7;
  --scrollbar-thumb-hover-color: #a8a8c1;
  --scrollbar-track-color: transparent;
}

/* 다크 테마 */
.stk-table.dark {
  --scrollbar-thumb-color: rgba(93, 96, 100, .9);
  --scrollbar-thumb-hover-color: #727782;
}
```

## 키보드 스크롤

> **전제 조건**: **가상 스크롤이 활성화**된 경우에만 화살표 키를 가로챕니다 (비활성 시에는 브라우저 기본 스크롤 사용). 다음 중 하나를 만족해야 합니다:
>
> 1. 마우스가 테이블 위에 호버되어 있거나;
> 2. **테이블 또는 내부 요소가 키보드 포커스를 가지고 있음**: Tab 으로 컨테이너에 포커스 (가상 스크롤 활성화 시 자동으로 `tabindex="0"`), 또는 정렬 가능한 헤더에 포커스.
>
> 조건 2 에 의해 키보드만 사용하는 사용자(마우스를 한 번도 사용하지 않음)도 화살표 키로 스크롤할 수 있습니다.

| 키 | 설명 | 기능 |
| --- | --- | --- |
| `ArrowUp` | 위 방향키 | 한 줄 위로 스크롤 |
| `ArrowDown`| 아래 방향키 | 한 줄 아래로 스크롤 |
| `ArrowLeft`| 왼쪽 방향키 | 왼쪽으로 50px 스크롤 |
| `ArrowRight`| 오른쪽 방향키 | 오른쪽으로 50px 스크롤 |
| `PageUp`| -- | 한 페이지 위로 스크롤 |
| `PageDown`| -- | 한 페이지 아래로 스크롤 |
| `Home`| -- | 상단으로 스크롤 |
| `End`| -- | 하단으로 스크롤 |
