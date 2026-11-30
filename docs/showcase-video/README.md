# Expresso 시연 영상

최종 발표 2쪽에 들어가는 96초 제품 소개 영상의 원본입니다. 결과물은 `out/expresso-showcase.mp4`(저장소에 넣지 않음)입니다.

## 구성

| 시각 | 장면 파일 | 여는 문장 | 화면 |
| --- | --- | --- | --- |
| 0:00 | `scenes/c01.html` | — | 2쪽 정지 화면 → 워드마크 → 로고 선화(설계서 표지 그리드) → 실제 로고 → 입력창 |
| 0:06 | `scenes/c02.html` | 사용자의 목표와 함께하는 에이전트 | 여러 직군의 목표 → 대화: 보낸 목표 · Expresso AI 답 · 구직 목표 카드 저장 |
| 0:16 | `scenes/c03.html` | 채용 공고와 내 기록을 맞춰 보는 진단 | 대화: 질문 · 작업 내역 · 진단 카드 → 요건 다섯 줄 → 부족한 역량 |
| 0:26 | `scenes/c04.html` | 부족한 경험을 채울 활동을 추천 | 대화: 찾은 공고 · 활동(코드잇 부트캠프) → 대화: 하기로 한 일 |
| 0:34 | `scenes/c05.html` | AI와 묻고 답하며 쌓는 나의 커리어 기록 | 확인 카드 → 대화로 이어지는 인터뷰 → 저장된 기록 |
| 0:44 | `scenes/c06.html` | 사용자에 맞춰 디자인되는 포트폴리오 | 대화: 디자인 카드 → 스타일 · 레이아웃 · 그래픽 → 청사진 → 첫 화면 → 다섯 사람의 지면 워터폴 그리드 |
| 0:58 | `scenes/c07.html` | 버튼 한번으로 배포하는 나의 포트폴리오 | 배포 → 주소 → 데이터 분석가 사이트(garyeong-tech)를 끝까지, 차트에서 멈춤 |
| 1:10 | `scenes/c08.html` | 방문자 데이터 분석을 통해 성장하는 나의 포트폴리오 | 그 사이트가 물러나며 섹션별 체류가 섹션에 이어짐 → 문장 → 방문 · 체류 · 유입 경로 · AI 해설 |
| 1:20 | `scenes/c09.html` | 채용공고 찾기부터 포트폴리오 제작까지 하나의 대화에서 | 떠 있는 말풍선 · Expresso AI 답 · UI 카드 사이를 지나 한 대화에 내려앉음 → 그 대화가 공고 → 진단 → 기록 → 포트폴리오 첫 화면으로 이어짐 → 물러나 대화 한 줄기 전체 → 문장 · Expresso Agent → 가운데에서 열리는 원(발표 자료의 조리개 전환)으로 오프닝 바탕 → Expresso 2.0(16초) |

장면 경계는 음악의 마디(2초)에 맞췄습니다. 시각은 `beat-sheet.json`이 기준입니다.

## 화면은 어디서 오는가

모든 UI는 로컬 서버에서 제품을 실제로 돌려 뜬 스냅숏입니다. 그림으로 다시 그린 화면은 없습니다.

- `capture/snap.mjs`가 페이지의 DOM과 CSS를 통째로 떠서 `capture/snaps/<이름>.js`로 저장합니다(저장소에 넣지 않음, 계정 정보가 들어 있음).
- 장면은 `scenes/snap.js`의 `Snap.component`로 스냅숏에서 부품 하나(말풍선 · 카드 · 버튼)를 꺼내 투명 iframe에 그립니다. 같은 DOM과 CSS라 확대해도 글자가 선명합니다.
- 대화 장면(c02~c06)은 `scenes/chat.js`로 실제 대화 스냅숏의 메시지(사용자 말풍선 · Expresso AI 답 · 작업 내역 · 카드)를 대화 한 줄기로 그립니다. AI 답의 글은 낱말 단위로 흘러나오게 보입니다. `chat.js`는 `shared`에 넣지 않아 해시 캐시가 바뀐 것을 모릅니다. `tools/render-watch.sh`는 늘 `--force`로 그리므로 그 스크립트로 렌더합니다.
- 공용 문법(문장 · 조각 · 바탕 · 커서)은 `scenes/film.js`에 있습니다. 색은 `services/web/src/styles/tokens.css` 값만 씁니다.

촬영 환경(2026-11-23): 워크트리 `worktree/showcase-video`의 웹 3311 · API 4311(`AGENT_CHAT_ENABLED=1`, `AI_PROVIDER=claude-code`) · 워커, 로컬 Mongo `expresso_showcase`(시연용 복사본). 예시 계정은 문가령 · 한서윤 · 오태민 · 배준호 · 정우진 · 윤하린입니다.

화면에서 글자만 바꾼 곳이 있습니다.

- 공개 주소: 로컬 `*.site.localhost:3311`을 운영 형식 `*.expresso.ai.kr`로 보입니다.
- 약속 날짜: 확인 질문을 띄우려고 오늘로 당겨 찍은 날짜를 실제 약속 날짜(12월 4일)로 보입니다.
- 분석(c08)의 수치는 시연용으로 쌓은 방문입니다. `capture/visitors.mjs`가 헤드리스 브라우저로 데이터 분석가 사이트(garyeong-tech)에 방문자 31명을 들여보내 섹션마다 다르게 머물게 했고(유입 경로는 리퍼러로), 방문 · 섹션별 체류 · 끝까지 읽은 비율 · 유입 경로는 제품의 추적과 「지금 집계」가 낸 값, AI 해설은 「해설 읽기」로 받은 실제 답입니다(`capture/aggregate.mjs` · `capture/read-insight.mjs`).
- 공개 중 카드의 주소: 실제로는 moon-garyeong 배포 카드를 떠서, 끝까지 보여 주는 사이트의 주소(garyeong-tech)로 바꿔 보입니다.
- 끝 장면(c09)에 떠 있는 말풍선 · 답 · 카드는 앞 장면들의 실제 대화에서 꺼낸 것입니다(여러 직군의 목표 말풍선 넷은 위의 직접 쓴 문장).
- 끝 장면(c09)에서 내려앉는 한 대화는 예시 계정 문가령의 실제 대화 네 개(포트폴리오 · 목표 진단 · 인터뷰 · 자유 생성)에서 말풍선과 카드를 꺼내 한 줄기로 이었습니다. 공고 찾기 → 진단 → 기록 → 포트폴리오 순서이고, Expresso AI의 답은 이름과 카드만 남깁니다. 떠 있는 부품에서는 이 대화에 들어간 것을 뺍니다.
- 대화에서 덜어 낸 곳: 기회 장면(c04)은 「부족한 점을 채울 공고랑 공모전도 찾아 주세요」 다음에 조건을 넓혀 다시 찾은 답을 바로 잇습니다(사이의 「찾지 못했습니다 · 넓혀서 찾아 주세요」 두 메시지를 뺌). 목록은 공고 세 줄 · 활동 세 줄만, 진단 카드(c03)는 요건 다섯 줄만 남겼고, 작업 내역의 설명은 한 줄로 자릅니다.
- 목표 말풍선 네 개(프론트엔드 · 서비스 기획 · ML · 플랫폼)는 직접 쓴 문장을 실제 말풍선 부품에 넣었습니다. 카드로 저장되는 목표는 실제 대화입니다.

## 바뀐 장면만 다시 만들기

장면 파일만 고쳤다면 그 장면만 렌더하고 합칩니다. 공용 파일(`beat-sheet.json`의 `shared`: `theme.css` · `snap.js` · `film.js` 등)을 고치면 모든 장면을 다시 그리게 되니 피합니다.

```bash
tools/render-watch.sh c06 c07                        # 장면 하나씩 · 120초 멈추면 다시 시작
tools/progress.sh build/render-c06.log c06 c07       # 진행 상황
python3 $SKILL/scripts/render.py final beat-sheet.json --out out/expresso-showcase.mp4   # 해시가 같은 장면은 다시 그리지 않고 이어 붙임
```

## 다시 만들기

```bash
SKILL=<motion-video-builder 스킬 폴더>
python3 $SKILL/scripts/render.py init .                 # vendor/gsap 받기(처음 한 번)
python3 $SKILL/scripts/render.py stills beat-sheet.json --scene c03 --count 8
python3 $SKILL/scripts/render.py final beat-sheet.json --out out/expresso-showcase.mp4
```

`tools/stills.sh <장면> <시각들>`은 한 장면의 프레임 시트를 뽑습니다. `tools/refsheet.py`는 사례 영상(`reference/`)의 1.5초 간격 시트를 만듭니다.

## 소리

`audio/credits.json`과 `out/CREDITS.md`가 출처입니다.

- 음악: 「Inspiring Ambient Motivation」 Soundrider/Dope, CC BY 3.0 — 크레딧 표기가 필요합니다. https://www.jamendo.com/track/1670558
- 효과음: Freesound CC0 네 개(클릭 둘, 스와이프 하나, 끝 화면 「Expresso 2.0」이 자리 잡는 박의 임팩트 하나). 음악은 임팩트부터 2.2초 동안 줄어듭니다.
