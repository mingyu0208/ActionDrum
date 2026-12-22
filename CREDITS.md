# 소리 출처

ActionDrum의 실제 녹음 드럼 소리는 아래 라이브러리에서 가져와 다듬은 것입니다.
모두 **CC0 1.0 (퍼블릭 도메인)** 이라 상업적 사용·수정·재배포에 제한이 없고 출처 표기 의무도 없습니다.
그래도 고마운 마음으로 남겨 둡니다.

| 킷 | 원본 | 처리 |
|---|---|---|
| 모던 밴드 | [Big Rusty Drums](https://github.com/sfzinstruments/karoryfer.big-rusty-drums) · [Swirly Drums](https://github.com/sfzinstruments/karoryfer.swirly-drums) (Karoryfer), 탐은 Virtuosity Drums | 밴드 커버 영상의 음색(높이·밝기·울림 길이)을 재서 비슷하게 고르고 대역을 다듬음. 영상의 소리는 쓰지 않음 |
| 스튜디오 · 라이브 룸 · 재즈 오버헤드 · 로파이 | [Virtuosity Drums](https://github.com/sfzinstruments/virtuosity_drums) (Versilian Studios) | 마이크 위치별 녹음을 섞고 길이·음량을 맞춰 MP3로 변환 |
| 빈티지 클래식 | Virtuosity Drums | 위와 같음 + 대역 제한·압축·모노 처리 |
| 오케스트라 | [VCSL](https://github.com/sgossner/VCSL) (Versilian Community Sample Library) | 콘서트 베이스드럼·스네어·심벌·탐을 골라 길이·음량을 맞춰 MP3로 변환 |

합성 킷(합성 어쿠스틱·합성 록·808 전자)과 메트로놈 소리는 Web Audio로 직접 만든 소리입니다.

## 채보 모델

`model/drum-v1.bin`은 위 CC0 라이브러리와 Karoryfer의 Unruly Drums · Frankensnare · Gogodze Phu Vol II(모두 CC0)로 만든 합성 연주로 직접 학습했습니다. 정확도 평가에는 [MDB Drums](https://github.com/CarlSouthall/MDBDrums)(CC BY-NC-SA 4.0)를 썼으며, 이 저장소에는 들어 있지 않습니다.
