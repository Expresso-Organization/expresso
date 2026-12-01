---
title: 개발 포털 덱 내보내기가 보고 있는 덱을 받게 함
slug: deck-export-per-deck
stage: spec
status: accepted
date: 2026-12-01
---

# Spec — 덱별 내보내기

## 요구사항

1. `docs/templates/portal-deck-export.js`는 자기 `<script>` 태그의 `data-pdf` · `data-pptx`를 읽는다.
   값은 덱 페이지 기준 상대 경로이고 `new URL(value, location.href)`로 푼다.
2. 선언된 형식만 `<select>`에 넣는다. 아무것도 없으면 내보내기 버튼을 붙이지 않는다.
3. 내려받는 파일 이름은 `data-name`(없으면 `document.title`의 「 — Expresso」 앞부분)에 확장자를 붙인다.
4. 대화상자 문구는 「게시된 {이름} 파일을 다운로드합니다. …」로 덱 이름을 쓴다.
5. 덱 선언:

| 덱 | data-pdf | data-pptx |
| --- | --- | --- |
| `프로젝트-제안서.html` | `downloads/project-proposal.pdf` | `downloads/project-proposal.pptx` |
| `최종-발표-개정.html` | `downloads/final-presentation.pdf` | 없음 |
| `최종-발표.html` | `downloads/final-presentation-v1.pdf` (`data-name="최종 발표 개정 전"`) | 없음 |
| `버전-히스토리-발표.html` | `downloads/version-history.pdf` (`data-name="버전 히스토리"`) | 없음 |

6. 세 PDF는 `scripts/deck-pdf.py`로 뽑는다.

## 설계

```mermaid
flowchart LR
  deck["덱 HTML<br/>script data-pdf · data-pptx"] --> js["portal-deck-export.js<br/>currentScript.dataset"]
  js --> sel["형식 select<br/>선언된 것만"]
  sel --> a["a download<br/>덱 이름.확장자"]
```

`document.currentScript`는 스크립트 최상단에서만 유효하므로 IIFE 시작에서 태그를 잡아 둔다.

## Open questions

없음
