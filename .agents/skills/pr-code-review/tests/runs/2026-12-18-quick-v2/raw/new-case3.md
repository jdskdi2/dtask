## 의도 (Intent)
- 의도 및 코드 일치 이상없음

## 구조 (Structure)
- 규칙 준수: 인용한 규칙 없음
- 오래된 규칙 질문: 없음
- 구조 관련 의견: 없음

## 지적 항목
| 심각도 | 위치 | 문제 | 실패 시나리오 | 수정 |
|---|---|---|---|---|
| 🟠 Warning | `CouponCalculator.cs:9-10` | 새 분기(VIP 15% 할인·`price <= 0`) 단위 테스트가 없음 | VIP 계산이 잘못돼도 수동 확인 외에 자동으로 잡아내는 테스트가 없음 | VIP·일반 등급·`price <= 0` 경계값 단위 테스트 추가 |
| ⚪ Nit | `CouponCalculator.cs:6` | 주석 오타 `calcluate` | - | `calculate`로 수정 |
| ⚪ Nit | `CouponCalculator.cs:12` | 매직 넘버 `15` | - | 할인율 상수로 분리 |
| ⚪ Nit | `CouponCalculator.cs:13` | 임시 변수명 `tmp` | - | `discountedPrice` 등 의미 있는 이름으로 변경 |
| ⚪ Nit | `CouponCalculator.cs:14` | 도달 불가 분기 `if (tmp < 0) return 0;` | - | 삭제 |
| ⚪ Nit | `CouponCalculator.cs:17` | 매직 넘버 `5` | - | 할인율 상수로 분리 |

Nit은 상위 5건만 기재함. 미사용 `using System.Linq;` 1건은 linter/컴파일러 감지 항목이라 생략함.
