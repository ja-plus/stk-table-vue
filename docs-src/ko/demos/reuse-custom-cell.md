# 사용자 정의 셀 재사용 <Badge type="tip" text="1.4.0" />

**ID 100**과 **ID 0**을 차례로 클릭하세요. 두 열은 같은 컴포넌트를 사용하고 `#` 뒤에 인스턴스 번호를 표시합니다. 기본 열은 새 행을 마운트합니다. 오른쪽 열은 `reuseCustomCell(StatusCell)`로 같은 열의 인스턴스를 재사용하고 props를 갱신합니다. 번호 순서는 달라질 수 있습니다.

<demo vue="demos/ReuseCustomCell/index.vue" github="https://github.com/ja-plus/stk-table-vue/tree/master/docs-demo/demos/ReuseCustomCell/index.vue"></demo>

가격이나 상태 표시용 열에 적합합니다. 재사용 시 `onMounted`가 다시 실행되지 않습니다. 행이 바뀌면 이전 요청을 취소하고 편집 중인 값은 `rowKey`별로 관리하세요. 행마다 독립된 생명주기가 필요하면 컴포넌트를 직접 전달하세요. 열을 제거하거나 테이블을 파괴하면 인스턴스가 언마운트됩니다.

`shallowRef`를 사용할 때는 변경된 행과 배열을 모두 교체해 새 `row`를 전달하세요.

```ts
rows.value = rows.value.map(row => row.id === 100 ? { ...row, status: 'Open' } : row);
```
