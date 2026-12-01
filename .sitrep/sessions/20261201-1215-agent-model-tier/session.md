# AI 대화 모델 티어 선택

- 전체 작업: AI 대화 모델 티어 선택
- 시작: 2026-12-01 12:15
- 이전 세션: [20261201-0310-agent-chat-messages-api](../20261201-0310-agent-chat-messages-api/session.md)
- 이어받은 상태: 사용자 요청("모델 선택기가 sonnet으로 고정되어 있던데, 모델 티어를 고를 수 있게 하자. 빠르게 운영에 반영")
- 최종 상태: 완료됨 (100%)

## 기록

- 계약에 `AgentModelTierSchema`(haiku · sonnet · opus)를 더하고, 보내는 말과 사용자 메시지에 `model`을 실었다.
- 런타임은 API 경로에서 haiku `claude-haiku-5-5`, sonnet `claude-sonnet-5`, opus `claude-opus-5-5`를, SDK 경로에서 별칭을 쓴다.
- 홈 입력창의 막힌 모델 단추와 대화 입력창 보내기 앞에 같은 메뉴(`AgentModelPicker`)를 두고, 고른 값은 localStorage에 남긴다.
- 운영 서버 키로 세 모델에 런타임과 같은 모양의 요청(스트림 · adaptive · 도구 · 시스템 캐시)을 보내 모두 도구 호출로 답하는 것을 확인했다.
