---
title: 개발 포털 덱 내보내기가 보고 있는 덱을 받게 함
slug: deck-export-per-deck
stage: plan
status: accepted
date: 2026-12-01
---

# Plan — 덱별 내보내기

## 바꿀 파일

- `docs/templates/portal-deck-export.js` — 스크립트 태그 data 속성으로 파일 · 이름을 받음
- `docs/프로젝트-제안서.html` · `최종-발표-개정.html` · `최종-발표.html` · `버전-히스토리-발표.html` — 스크립트 태그에 속성 추가
- `docs/downloads/final-presentation.pdf`(갱신) · `final-presentation-v1.pdf` · `version-history.pdf`(새로)
- `docs/AGENTS.md` — 덱을 고치면 PDF를 다시 뽑고 스크립트 태그에 경로를 적는다는 한 줄

## 순서

```mermaid
flowchart LR
  a[스크립트 수정] --> b[덱 4개 속성] --> c[PDF 3개 생성] --> d[브라우저 확인] --> e[커밋 · PR]
```

## 검증

- 로컬 정적 서버로 `docs/`를 띄우고 덱 4개에서 내보내기 대화상자의 형식 목록 · 링크 href · download 이름 확인
- 생성된 PDF의 쪽 수와 첫 쪽 제목 확인
