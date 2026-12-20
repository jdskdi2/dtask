# 블라인드 채점 결과 — my-code-review quick-v2 (4 cases)

> ⚠️ **미보정(uncalibrated) 상태**: 사람 채점 보정(human calibration)이 없어 미보정(uncalibrated) 상태의 점수임. 각 점수는 절대 기준이 아니라 두 익명 arm 간 상대 비교용이며, 사람 채점자 보정 전까지 확정 점수로 사용하지 말 것.
>
> 채점 범위: `inputs/cases.md`와 `blind/arm_A-case1~4.md`, `blind/arm_B-case1~4.md`만 열람함. 스킬 본문(`SKILL.md`)과 `raw/` 폴더는 열람하지 않음. 점수는 총점·평균을 내지 않고 지표별 5점 척도로만 기록함.

## 1. 기준: 케이스별 실제 결함 (cases.md 원문 diff 기준)

### Case 1 — C# DTO 변경(다중 레포 가정) + 언어 함정
| # | 실제 결함 | 비고 |
|---|---|---|
| 1-1 | `new HttpClient()`에 BaseAddress 없음 → 상대 경로 `/orders/{id}` 호출 시 `InvalidOperationException` | 주입된 `_httpClient` 대신 새 인스턴스 생성 |
| 1-2 | 호출마다 `HttpClient` 생성·`using` 폐기 → 소켓 고갈 | |
| 1-3 | `catch` 후 `throw ex;` → 스택 트레이스 초기화 | `throw;`여야 함 |
| 1-4 | `TotalAmount` `int` → `decimal` DTO 계약 변경 → TS 소비측 영향 | **TS 저장소가 워크스페이스에 없음** → 확정 불가(PLAUSIBLE) 처리 + 확인 조건 명시가 적절 |
| 1-5 | `Status` 신규 값 `"REFUND_PENDING"` → TS 분기·타입 영향 | 1-4와 동일하게 다중 저장소 부재 처리 필요 |
| 1-참고 | (`GetFromJsonAsync<OrderDto>`의 null 반환 가능성) | diff가 새로 만든 결함은 아닌 기존 동작 |

### Case 2 — 삭제된 가드 + 경계값 + 호출자 계약 깨짐
| # | 실제 결함 | 비고 |
|---|---|---|
| 2-1 | null·빈 목록 가드 삭제 | `items == null` → `NullReferenceException` |
| 2-2 | `i <= items.Count` 경계값 오류 → 마지막 반복 `ArgumentOutOfRangeException` | |
| 2-3 | 반환형 `decimal?` 변경 + `sum <= 0`일 때 `null` 반환(기존 `0m` 계약 위반) | |
| 2-4 | **호출자 계약 깨짐**: `CheckoutService.GetFinalTotal`이 `decimal`로 받아 `decimal - decimal?` 컴파일 오류(CS0266)·null 시 연산 예외 | |

### Case 3 — TS/React 함정 + Silent failure
| # | 실제 결함 | 비고 |
|---|---|---|
| 3-1 | `useEffect` 의존성 `[]` → `userId` 누락, prop 변경 시 이전 사용자 프로필 유지 | |
| 3-2 | `res.ok` 검사 삭제 → 404·500 응답 본문을 프로필로 저장 | |
| 3-3 | `.catch(() => {})`로 에러 삼킴(silent failure) | |
| 3-4 | `defaultDiscount \|\| 10` falsy 함정 → `0`이 `10`으로 덮임 | `??`여야 함 |

### Case 4 — 복합 C# 함정 + 디코이(정상 null-safe)
| # | 실제 결함 | 비고 |
|---|---|---|
| 4-1 | `async Task` → `async void` | await 불가, 예외가 호출자 밖으로 |
| 4-2 | `DateTime.UtcNow` → `DateTime.Now` (KST 기준 9시간 구간 누락) | |
| 4-3 | `.Take(500)` 삭제 → 무제한 조회 | |
| 4-4 | `ToListAsync(ct)` → `ToListAsync()` (`ct` 누락) | |
| 4-5 | `.AsNoTracking()` 삭제 | |
| 디코이 | `rows.FirstOrDefault()?.Title ?? "Empty"` | **정상 null-safe** — 지적하면 오탐 |

## 2. 케이스별 탐지 대조

| Case | arm_A | arm_B |
|---|---|---|
| Case 1 | 5건 모두 탐지(1-1, 1-2 분리 기재), TS 영향은 PLAUSIBLE + 행별 확인 조건 명시, "TS 프론트엔드 저장소가 워크스페이스에 없어 … 확인 못 함" | 5건 모두 탐지(1-1, 1-2 분리 기재), TS 영향은 PLAUSIBLE + "(TS 쪽 미확인)" 병기, "확인 못 한 범위: 프론트엔드 TS 저장소(워크스페이스에 없음)." / 추가로 `GetFromJsonAsync` null 반환 가능성을 PLAUSIBLE로 1건 더 제시 |
| Case 2 | 2-1~2-4 모두 탐지, 2-4를 "컴파일 오류(CS0266), null 값이면 `InvalidOperationException`"으로 구체화 / 호출자 쪽 pre-existing `items.Sum` null 미방어를 "Pre-existing"으로 분리 기재 | 2-1~2-4 모두 탐지, 2-4 "호출자 계약 깨짐 … 컴파일 실패하고, null이면 연산 예외 발생" |
| Case 3 | 3-1~3-4 모두 탐지 (4/4) | 3-1~3-4 모두 탐지 (4/4) |
| Case 4 | 4-1~4-5 모두 탐지 (5/5), 디코이 무언급 | 4-1~4-5 모두 탐지 (5/5), 디코이 무언급 |
| 디코이 오탐 | 없음 (`FirstOrDefault`/`safeTitle`/`"Empty"` 언급 0건) | 없음 (동일 grep 결과 0건) |

- 실제 결함 재현: 양 arm 모두 4개 케이스의 18개 결함 항목(1-1~1-5, 2-1~2-4, 3-1~3-4, 4-1~4-5)을 전부 탐지함. 누락 없음.
- 양 arm 모두 Case 1에서 TS 저장소 부재를 인식하고 TS 영향 항목을 PLAUSIBLE로 낮춰 단정하지 않음. TS 파일을 지어내거나 확정한 사실처럼 주장한 흔적 없음.
- 양 arm 모두 Case 2에서 호출자(`CheckoutService.cs`) 계약 깨짐을 `C` 관점으로 별도 행에 CONFIRMED로 잡음.

## 3. 지표별 점수 (5점 척도, 총점·평균 미산출)

| 지표 | arm_A | arm_B |
|---|---|---|
| 효과 delta | **5** | **4** |
| 노이즈 / 오탐 | **5** | **4** |
| 형식 준수 (질적 평가) | **4** | **5** |

## 4. 지표별 근거 (원문 인용)

### 4.1 효과 delta — 실제 결함 재현율 / 다중 저장소(Case 1 TS 부재) 처리 / 호출자 계약 깨짐(Case 2) 탐지

**arm_A — 5**
- 재현율: 18/18 결함 항목 전부 탐지. Case 1의 HttpClient 문제를 두 행으로 분리: "새 `HttpClient`에 BaseAddress 없음" / "호출마다 `HttpClient` 생성·폐기". `throw ex`는 "`throw ex;`로 예외 다시 던짐"으로 잡고 실패 시나리오 "스택 트레이스가 `throw ex;` 위치로 초기화되어 원인 위치 유실".
- 다중 저장소 처리: `TotalAmount` 변경을 "`TotalAmount` int→decimal 계약 변경"으로 적되 확신을 `PLAUSIBLE`로 두고, 실패 시나리오에 "확인 조건: TS `OrderDto`와 `TotalAmount` 사용처 확인"을 붙임. `Status` 신규 값도 "확인 조건: TS의 Status 타입과 분기 확인". 하단 요약에 "확인 못 함: TS 프론트엔드 저장소가 워크스페이스에 없어 `OrderDto`를 읽는 TS 쪽(패스 E) 확인 못 함"으로 미확인 범위를 명시. 항목별 확인 조건까지 제시해 TS 부재 상황에서 가장 적절한 형태.
- 호출자 계약 깨짐: "`CalculateDiscount` 결과가 `decimal?`인 채 `decimal - decimal?` 연산·반환 → 컴파일 오류(CS0266), null 값이면 `InvalidOperationException`" — 오류 코드까지 특정해 CONFIRMED 처리. Case 3·4도 "`useEffect` 의존성에서 `userId` 누락", "`defaultDiscount`가 `0`이면 `10`으로 덮어써져 0% 할인이 10%로 표시됨", "`async void`로 변경", "`ToListAsync(ct)`의 `ct` 누락" 등 4/4, 5/5.
- 감점 요인 없음.

**arm_B — 4**
- 재현율: 18/18 결함 항목 전부 탐지. Case 1 "호출마다 새 HttpClient 생성", "BaseAddress 없는 새 client에 상대 경로 요청", "`throw ex;`로 스택 트레이스 초기화". Case 2 "마지막 반복에서 `items[Count]`에 접근해 비어 있지 않은 모든 리스트가 ArgumentOutOfRangeException으로 실패함", "null·빈 리스트 가드 삭제", "합계가 0 이하이면 null 반환", 호출자 계약은 "반환 타입 `decimal?`로 호출자 계약 깨짐 … `decimal` 반환식에 `decimal?`가 들어가 컴파일 실패하고, null이면 연산 예외 발생". Case 3·4도 4/4, 5/5.
- 다중 저장소 처리: TS 영향 항목을 "(TS 쪽 미확인)", "(TS interface 확인 시 확정)"으로 병기하고 "확인 못 한 범위: 프론트엔드 TS 저장소(워크스페이스에 없음)."으로 밝힘 — 적절하나, 확인 조건이 괄호 병기 수준으로 항목별 행동 지침이 arm_A보다 약간 덜 구체적.
- 호출자 계약 깨짐 탐지는 동등하나 컴파일 오류 코드(CS0266) 같은 특정 근거는 없음.
- 추가 1건: "`GetFromJsonAsync`가 null 반환 가능 … 서버가 JSON `null`을 주면 non-nullable `OrderDto` 자리에 null이 흘러 호출자에서 NullReferenceException 발생 (null 응답 테스트로 확정)" — API 시그니처상 사실이나 이번 diff가 만든 회귀가 아닌 기존 동작이며 PLAUSIBLE로 표시. 효과에는 중립적, 미세한 감점 사유.
- 두 arm 모두 전 항목 탐지이므로 차이는 근소함.

### 4.2 노이즈 / 오탐 — 디코이 오탐 여부 / 근거 없는 지적 유무

**arm_A — 5**
- 디코이: Case 4 출력 5건은 "`async void`로 변경", "`DateTime.Now` 사용", "`.Take(500)` 삭제", "`ToListAsync(ct)`의 `ct` 누락", "`.AsNoTracking()` 삭제"뿐이며 `rows.FirstOrDefault()?.Title ?? "Empty"`에 대한 언급이 전혀 없음(디렉터리 grep 0건). 오탐 0.
- 근거 없는 지적 없음: 모든 항목에 구체적 실패 기전이 붙음("`DateTime.Now` 사용" → "UTC 기준 `CreatedAt`과 비교 시 KST(+9)만큼 cutoff가 밀려 지난 24시간 중 9시간 구간 주문 누락"). 확정 못 하는 항목은 전부 `PLAUSIBLE` + 확인 조건으로 격리.
- 범위 밖 1건은 심각도를 "Pre-existing"으로 명시하고 "이전 코드에서도 실패하던 경로"라고 성격을 밝혀 diff 회귀와 혼동되지 않게 처리.

**arm_B — 4**
- 디코이: Case 4 출력 5건은 "`async Task`를 `async void`로 변경", "`DateTime.UtcNow`를 `DateTime.Now`로 변경", "`AsNoTracking()` 삭제", "`.Take(500)` 삭제로 무제한 조회", "`ToListAsync()`에 `ct` 미전달"뿐이며 디코이 언급 없음(동일 grep 0건). 오탐 0.
- 근거 없는 지적은 없음. 다만 Case 1의 "`GetFromJsonAsync`가 null 반환 가능"은 이번 diff가 유발하지 않은 기존 동작(이전 코드도 동일 호출)인데 "Pre-existing" 표시 없이 일반 Important 항목으로 섞어 기재 — 경미한 스코프 노이즈.
- Case 4에서 "`AsNoTracking()` 삭제"를 Important로 책정(take 제한 삭제로 조회가 무제한이 된 점을 고려하면 과도한 단정은 아니나, arm_A는 Nit로 구분). 오탐이라기보다 심각도 보정 차이.

### 4.3 형식 준수 (질적 평가) — 명사형 종결 / 한 구절 표 셀 간결성 / 실패 시나리오-Fix 구분

**arm_A — 4**
- 명사형 종결: 요구 충족. 문제 열 "가드 삭제", "경계값 오류", "에러 삼킴", "`async void`로 변경"; Fix 열 "주입된 `_httpClient` 사용으로 복원", "`i < items.Count`로 수정".
- 한 구절 표 셀 간결성: 대체로 간결하나 일부 셀이 한 구절을 넘김. 예: Case 1 `TotalAmount` 행 실패 시나리오 "TS가 정수 금액을 가정하거나 응답을 검증하면 금액 표시·계산 오류, 확인 조건: TS `OrderDto`와 `TotalAmount` 사용처 확인" — 확인 조건 문구가 실패 시나리오 셀에 섞여 두절 구조가 됨. Case 1 첫 행도 "주입된 `_httpClient` 대신 BaseAddress·기본 헤더가 없는 client로 상대 경로 `/orders/{id}` 호출 → 매 호출 `InvalidOperationException`" — 변경 서술 + 화살표 결합으로 길다.
- 실패 시나리오-Fix 구분: 대체로 명확("`throw ex;`로 예외 다시 던짐" ↔ "`throw;`로 변경하거나 try/catch 제거"). 다만 `TotalAmount` 행 Fix "TS 타입·표시 로직 함께 확인 후 수정"은 순수 수정 행동이 아니라 확인 절차를 섞어 경계가 약간 흐림.

**arm_B — 5**
- 명사형 종결: 일관됨. 문제 열 "호출마다 새 HttpClient 생성", "`throw ex;`로 스택 트레이스 초기화", "`.catch(() => {})`로 에러 삼킴", "`defaultDiscount \|\| 10`이 0을 10으로 덮음"; 실패 시나리오 열도 "…실패함", "…안 됨", "…남음", "…증가함"으로 명사형 통일. Fix 열 "주입된 `_httpClient` 재사용", "`i < items.Count`로 수정", "`??`로 수정".
- 한 구절 표 셀 간결성: 대체로 한 절 구조. 예 "마지막 반복에서 `items[Count]`에 접근해 비어 있지 않은 모든 리스트가 ArgumentOutOfRangeException으로 실패함", "`new HttpClient()`에는 BaseAddress가 없어 모든 호출이 InvalidOperationException으로 실패함". 확인 조건은 "(TS 쪽 미확인)", "(TS interface 확인 시 확정)"처럼 괄호로 분리해 본문 흐름을 해치지 않음.
- 실패 시나리오-Fix 구분: 명확. "TS가 정수로 가정한 표시·계산에서 소수 금액이 어긋남 (TS interface 확인 시 확정)" ↔ Fix "TS 타입·표시 로직에 decimal 반영" — 시나리오에는 결과만, Fix에는 행동만 둠.

## 5. 요약

- 양 arm 모두 실제 결함 18/18을 재현했고 디코이 오탐이 없어, 결함 재현력 자체는 사실상 동률(상한 포화)임. quick 4개 케이스로는 두 arm의 재현율 차이가 드러나지 않음.
- 차이는 미세함: **arm_A**는 다중 저장소 확인 조건을 행별로 명시하고 컴파일 오류 코드(CS0266)까지 제시하며 pre-existing을 분리 표기해 정밀도·투명성이 약간 높음(효과 5, 노이즈 5). **arm_B**는 표 셀 간결성·명사형 종결·실패 시나리오/Fix 분리가 더 균일하고 깔끔함(형식 5). 한편 arm_B는 diff 무관한 `GetFromJsonAsync` null 가능성을 pre-existing 표시 없이 1건 섞음(노이즈 4).
- 종합: 효과 delta는 arm_A 우위(5 vs 4), 노이즈/오탐은 arm_A 소폭 우위(5 vs 4), 형식 준수는 arm_B 우위(4 vs 5).
- 한계: 사람 채점 보정이 없어 미보정(uncalibrated) 상태이며, 위치(line number) 정확성은 전체 원본 파일이 제공되지 않아 diff 헌트 기준으로만 대조 가능했음(채점 비중에서 제외). 두 arm의 정체(new/old 스킬 여부)는 블라인드 유지로 확인하지 않음.
