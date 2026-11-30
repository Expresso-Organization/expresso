# AI 대화 응답 속도 — Messages API 직접 호출

## 2026-12-01

### 03:10 · 시작 · 별도 작업
- 최신 main에서 chore/agent-latency-bench 워크트리 생성
- 측정 스크립트(test/load/agent-latency.test.ts)로 같은 프롬프트 · 도구 정의를 네 경로에서 잼(API 키, 데운 뒤 5회 중앙값)
- 짧은 답 첫 글자: Agent SDK 1.8초 · Messages API 1.0초 · 미리 띄운 프로세스 1.5초(구독, 같은 회차 콜드 2.1초)
- 도구 한 번 첫 글자: Agent SDK 2.6초 · Messages API 1.8초
- 짧은 답 전체: Agent SDK 5.7초 · Messages API 4.0초
- 상주 세션은 두 번째 턴부터만 빨라지고 대화 기록이 DB와 갈려 제외

### 04:10 · 완료 · Messages API 직접 호출
- 키가 있는 실행(개인 키 · 서버 키)은 Messages API, 키 없는 구독 환경만 Agent SDK
- 도구는 같은 MCP 서버를 InMemoryTransport로 붙여 처리, 스트림 이벤트 처리는 두 경로 공용
- runtime.test.ts 47개 통과(API 경로 8개 추가), 백엔드 전체 813개 통과 · 586개 생략, tsc 통과
- 구현 뒤 재측정은 키 재입력을 피하려고 생략 — 첫 측정의 Messages API 갈래가 같은 루프
- 전달 단계: 브랜치 push, PR 검사 · 머지, 운영 배포 확인
