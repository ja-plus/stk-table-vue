# 스크롤바

## 내장 스크롤바 <Badge type="tip" text="^0.9.0" />

<span style="color: #ff9800;">스크롤 백색 화면 문제를 해결할 수 있습니다.</span>

### 스크롤바 모드

`props.scrollbar`로 내장 스크롤바를 활성화하며, DOM 방식과 네이티브 스크롤바 프록시를 지원합니다.

```vue
<StkTable virtual scrollbar />
<StkTable virtual :scrollbar="{ width: 10, height: 10 }" />
<StkTable virtual virtual-x :scrollbar="{ mode: 'native-proxy' }" />
```

- `scrollbar` 또는 `mode: 'dom'`: 내장 DOM 썸. `width`, `height`, `minWidth`, `minHeight`는 DOM 모드에서만 적용됩니다.
- `mode: 'native-proxy'` <Badge type="tip" text="^1.3.1" />: 가로·세로 스크롤바를 별도의 네이티브 스크롤 영역에 두고 테이블과 양방향으로 동기화합니다. 모양, 표시 여부, 드래그는 브라우저와 운영체제를 따르며, 가상 스크롤로 내용이 갱신되어도 스크롤 영역은 교체되지 않습니다.

::: tip 주의
* 가상 목록 (virtual) 에서만 유효합니다.
* 모바일 기기에서는 작동하지 않습니다. (`^0.11.13`)
* 터치 기기에서는 테이블 자체를 스크롤합니다.
:::

::: tip 향후 기본 동작
`native-proxy`는 현재 명시적으로 켜야 합니다. 안정성이 검증되면 다음 메이저 버전에서 테이블의 기본 동작이 될 예정입니다.
:::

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
| `'native'` | 테이블 본체의 네이티브 스크롤바 (기본값, `scrollbar: false`) |
| `'dom'` | 내장 DOM 섬. `scrollbar: true` 또는 객체 형식에서 `mode`를 생략했을 때의 기본값 |
| `'native-proxy'` <Badge type="tip" text="^1.3.1" /> | 별도의 네이티브 스크롤 영역. 테이블과 양방향으로 동기화되고 브라우저 기본 모양을 유지합니다 |

## 스타일 커스터마이징

### 네이티브 스크롤바

컴포넌트는 기본적으로 **네이티브 스크롤바**를 사용하며, 브라우저의 스크롤바 스타일에 완전히 의존합니다.

스크롤바 스타일을 커스터마이징하려면 CSS 를 통해 구현할 수 있습니다. `StkTable` 노드에 `class` 를 추가하면 됩니다.

```vue
<StkTable class="scrollbar"></StkTable>
```
```css
.scrollbar::-webkit-scrollbar {
    /* ..... */
}
```

다음 예제에서는 `::-webkit-scrollbar` 를 사용하여 스크롤바 스타일을 설정합니다.

<demo vue="basic/scrollbar-style/ScrollbarStyle.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/basic/scrollbar-style/ScrollbarStyle.vue"></demo>

`Blink` 또는 `webkit` 엔진 브라우저 (Chrome, Safari, Opera) 에서만 유효합니다 ([::-webkit-scrollbar | MDN](https://developer.mozilla.org/zh-CN/docs/Web/CSS/::-webkit-scrollbar) 참조).

### DOM 방식

DOM 썸은 다음 CSS 변수로 외관을 커스터마이징할 수 있습니다 (`mode: 'dom'`에서만 적용):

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

### 네이티브 스크롤바 프록시 (native-proxy)

`native-proxy` 모드에서는 스타일 설정 방식이 다릅니다. 별도의 네이티브 스크롤 영역(`.stk-sb-native.horizontal` / `.stk-sb-native.vertical`)을 렌더링하므로 위 CSS 변수의 영향을 받지 않으며, 테이블 자체의 스크롤바도 숨겨집니다. 외관을 커스터마이징하려면 `.stk-sb-native`의 네이티브 스크롤바에 직접 스타일을 적용해야 합니다:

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
