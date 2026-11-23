import type { Persona } from "./types.js";

/** 시연 영상용(저장소에 넣지 않음). 브랜드 · 퍼포먼스 마케터 4년차. */
export const showcaseMarketer: Persona = {
  key: "dummy-marketer",
  displayName: "강하윤",
  headline: "브랜드 · 퍼포먼스 마케터 · 4년차",
  profile: { targetRoles: ["기획 · PM"], experienceYears: 4 },
  records: [
    {
      ref: "exp-podo",
      category: "experience",
      title: "포도커피 브랜드 마케터",
      body: "2022.01 — 2024.06\n\n스페셜티 커피 브랜드 포도커피에서 신제품 출시와 SNS 운영을 맡았다. 제품마다 이야기를 정하고, 매장 · 온라인 · 협업 브랜드로 이어지는 캠페인을 기획했다.\n\n- 시즌 한정 원두 캠페인 4회 기획 · 운영\n- 인스타그램 팔로워 1.2만 → 6.8만",
      props: { competencies: ["브랜드 캠페인", "콘텐츠 기획", "SNS 운영"], period: "2022-01/2024-06" },
    },
    {
      ref: "exp-sumpyo",
      category: "experience",
      title: "숨표 퍼포먼스 마케터",
      body: "2024.07 — 현재\n\n수면 · 웰니스 앱 숨표에서 광고 운영과 가입 퍼널 개선을 맡고 있다. 매체별 광고 성과를 주 단위로 보고, 소재와 랜딩 페이지를 함께 바꾸는 실험을 돌린다.\n\n- 광고 소재 실험을 주 2회 정례화\n- 가입 랜딩 개편으로 가입 단가 31% 절감",
      props: { competencies: ["퍼포먼스 광고", "A/B 테스트", "퍼널 분석"], period: "2024-07/" },
    },
    {
      ref: "prj-season",
      category: "project",
      title: "포도커피 「겨울 산지」 시즌 캠페인",
      body: "2023.11 — 2024.01\n\n겨울 한정 원두 세 종을 산지 농부의 이야기로 소개한 캠페인. 패키지 · 매장 포스터 · 짧은 영상까지 한 가지 톤으로 맞췄고, 지역 서점과 협업해 원두와 책을 묶은 세트를 냈다.\n\n- 한정 원두 3주 만에 완판\n- 협업 세트 2천 개 판매",
      props: { role: "캠페인 기획 · 운영", technologies: ["Instagram", "Notion", "Canva"], period: "2023-11/2024-01", outcome: "3주 만에 완판", experiences: { refs: ["exp-podo"] } },
    },
    {
      ref: "prj-landing",
      category: "project",
      title: "숨표 가입 랜딩 페이지 개편",
      body: "2024.09 — 2024.12\n\n광고에서 들어온 사람이 가입 전에 떠나는 지점을 찾아 랜딩 페이지를 다시 짰다. 첫 화면에 수면 기록 화면을 보여 주고, 가입 단계를 하나로 줄였다.\n\n- 랜딩 → 가입 전환율 4.1% → 6.9%\n- 가입 단가 31% 절감",
      props: { role: "퍼포먼스 마케터", technologies: ["Meta 광고", "Google Analytics", "Amplitude"], period: "2024-09/2024-12", outcome: "전환율 4.1% → 6.9%", experiences: { refs: ["exp-sumpyo"] } },
    },
    {
      ref: "prj-crm",
      category: "project",
      title: "휴면 사용자 복귀 메시지 실험",
      body: "2025.03 — 2025.06\n\n2주 이상 앱을 열지 않은 사용자에게 보내는 메시지를 세 갈래로 나눠 실험했다. 수면 점수 변화를 보여 주는 메시지가 가장 효과가 좋아 기본 흐름으로 정했다.\n\n- 복귀율 2.3배",
      props: { role: "기획 · 분석", technologies: ["Braze", "Amplitude"], period: "2025-03/2025-06", outcome: "복귀율 2.3배", experiences: { refs: ["exp-sumpyo"] } },
    },
    {
      category: "education_history",
      title: "다솜대학교 경영학과",
      body: "2016.03 — 2021.08 졸업 · 마케팅 전공",
      props: { organization: "다솜대학교", period: "2016-03/2021-08" },
    },
    {
      category: "certification_award",
      title: "Google Ads 검색 광고 인증",
      body: "검색 광고 운영 자격.",
      props: { issuer: "Google", issuedMonth: "2024-08" },
    },
    {
      category: "activity_leadership",
      title: "대학 광고 동아리 「한컷」 기획팀장",
      body: "공모전 출품작의 기획을 맡아 팀을 이끌었다.",
      props: { role: "기획팀장", outcome: "광고 공모전 본선 2회", organization: "다솜대학교 한컷" },
    },
    { category: "skill_tool", title: "Meta 광고", body: "캠페인 구조 설계와 소재 실험을 직접 운영한다.", props: { group: "광고", firstUsedMonth: "2022-03", lastUsedMonth: "2026-11" } },
    { category: "skill_tool", title: "Amplitude", body: "가입 · 유지 퍼널을 만들어 주간 리포트에 쓴다.", props: { group: "분석", firstUsedMonth: "2024-07", lastUsedMonth: "2026-11" } },
    { category: "skill_tool", title: "콘텐츠 기획", body: "짧은 영상 · 카드 뉴스 · 매장 포스터까지 한 톤으로 기획한다.", props: { group: "기획", firstUsedMonth: "2021-09", lastUsedMonth: "2026-10" } },
  ],
};
