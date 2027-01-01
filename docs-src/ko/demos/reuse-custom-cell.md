# 사용자 정의 셀 재사용 <Badge type="tip" text="1.4.0" />

**행 A를 표시하던 컴포넌트에 행 B의 props를 전달하면 곧바로 B를 올바르게 표시할 수 있나요?** 이런 열에서 세로 가상 스크롤 중 마운트가 자주 발생한다면 `reuseCustomCell`을 사용해 보세요.

## 재사용 판단 기준

| 열 | 권장 설정 |
| --- | --- |
| 가격, 등락률, 상태, 아이콘 | 내용과 스타일이 props로 결정된다면 재사용하기 좋습니다. |
| 입력란, 메뉴, 폼 | 입력값과 포커스, 유효성 검사 오류가 다른 행에 남지 않도록 기본 설정을 사용하세요. |
| 행별 요청이나 구독 | 행이 바뀔 때 구독을 전환하고 이전 요청을 취소하며 뒤늦은 응답을 무시할 수 있을 때만 사용하세요. |
| 일반 텍스트, 작은 표, 주로 가로로 스크롤하는 표 | 주로 세로 스크롤 중 마운트와 언마운트 비용을 줄이므로 보통 필요하지 않습니다. |

## 표시 열에만 적용하기

```ts
import { reuseCustomCell } from 'stk-table-vue';
import StatusCell from './StatusCell.vue';
import NoteEditor from './NoteEditor.vue';

const columns = [
    { dataIndex: 'status', customCell: reuseCustomCell(StatusCell) },
    { dataIndex: 'note', customCell: NoteEditor },
];
```

컴포넌트와 함수형 컴포넌트를 지원하며 지정한 본문 열에만 적용됩니다. 테이블에 변경되지 않는 고유한 `rowKey`를 지정하세요.

## 인스턴스 비교하기

**ID 100**과 **ID 0**을 차례로 클릭하세요. 두 열은 같은 컴포넌트를 사용하고 `#` 뒤에 인스턴스 번호를 표시합니다. 기본 열은 새 행을 마운트합니다. 오른쪽 열은 `reuseCustomCell(StatusCell)`로 같은 열의 인스턴스를 재사용하고 props를 갱신합니다. 번호 순서는 달라질 수 있습니다.

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

## 이전 행의 값이 남지 않도록 하기

행 A가 화면을 벗어나면 테이블은 그 DOM 위치에 행 B를 표시할 수 있습니다. 기본 설정에서는 B에 새 컴포넌트를 마운트합니다. 재사용하면 props가 갱신되고 `setup`과 `onMounted`는 다시 실행되지 않습니다. 열을 제거하거나 테이블을 파괴하면 인스턴스가 언마운트됩니다.

`ref(props.row.status)`는 초기값만 읽습니다. `props.cellValue`를 직접 읽거나 `computed(() => props.row.status)`를 사용하세요. 편집 중인 값을 유지하려면 컴포넌트 외부에서 `rowKey`별로 관리하세요.

`shallowRef`를 사용할 때는 변경된 행과 배열을 모두 교체해 새 `row`를 전달하세요.

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```

## 성능 비교

| 지표 | 1.3.2 기본 | 1.4.0-beta.4 기본 | 1.4.0-beta.4 전체 열 재사용 |
| --- | ---: | ---: | ---: |
| 세로 평활 FPS | 19.15 | 18.50 | **27.55** |
| 세로 1% Low FPS | 8.6 | 10.0 | **20.0** |
| 세로 프레임 손실률 | 68.2% | 69.3% | **54.3%** |
| 가로 평활 FPS | 33.80 | 40.65 | 40.95 |
| 초기 렌더링 | 453 ms | 440.5 ms | 446 ms |

같은 베타 버전에서 재사용을 켜면 세로 평활 FPS가 **48.9%** 향상되고 프레임 손실률은 **15%p** 감소했습니다. 가로 스크롤과 초기 렌더링의 차이는 작았습니다. 효과는 화면에 보이는 열 수와 마운트 비용에 따라 달라집니다.

위 예제와 별도로 `vue-virtual-table-benchmark` 프로덕션 빌드에서 측정했습니다. 1만 행 × 40열, 전체 열 사용자 정의 셀, 양방향 가상 스크롤, Vue 3.6.0-rc.20, Chromium 160, 60 Hz 환경입니다. npm 1.3.2와 로컬에서 패키징한 beta.4를 사용해 표 순서와 역순으로 한 번씩 실행했습니다. 매 실행마다 초기 렌더링은 한 번, 스크롤은 방향별로 예열 한 번 후 5회 측정한 중앙값을 사용하고 두 실행 결과를 평균했습니다.

[사용자 정의 셀](/ko/main/table/advanced/custom-cell) · [추가 최적화](/ko/main/other/optimize#reuse-custom-cell)
