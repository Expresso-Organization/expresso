import type { Persona } from "./types.js";

/** 시연 영상용(저장소에 넣지 않음). 프로덕트 디자이너 5년차. */
export const showcaseDesigner: Persona = {
  key: "dummy-designer",
  displayName: "서지안",
  headline: "프로덕트 디자이너 · 5년차",
  profile: { targetRoles: ["디자인"], experienceYears: 5 },
  records: [
    {
      ref: "exp-dalbit",
      category: "experience",
      title: "달빛페이 프로덕트 디자이너",
      body: "2021.03 — 2023.12\n\n간편결제 앱 달빛페이에서 송금 · 결제 화면을 맡았다. 처음 쓰는 사람이 송금을 끝까지 마치지 못하는 지점을 찾고, 화면 수를 줄이는 개편을 이끌었다.\n\n- 송금 단계를 5단계에서 3단계로 줄인 개편 설계\n- 사용성 테스트를 분기마다 정례화해 12회 진행",
      props: { competencies: ["UX 설계", "사용성 테스트", "모바일 UI"], period: "2021-03/2023-12" },
    },
    {
      ref: "exp-onsae",
      category: "experience",
      title: "온새로 디자인 시스템 리드",
      body: "2024.01 — 현재\n\n교육 플랫폼 온새로에서 웹 · 앱 · 관리자 화면을 하나의 디자인 시스템으로 묶는 일을 맡고 있다. 개발자와 같은 이름으로 부르는 토큰 표와 컴포넌트 문서를 만들었다.\n\n- 흩어져 있던 컴포넌트를 64개로 정리하고 Figma 라이브러리 배포\n- 디자인 토큰을 코드와 연결해 화면 간 색 · 간격 어긋남 해소",
      props: { competencies: ["디자인 시스템", "Figma", "디자인 토큰", "협업"], period: "2024-01/" },
    },
    {
      ref: "prj-transfer",
      category: "project",
      title: "달빛페이 송금 흐름 개편",
      body: "2022.04 — 2022.09\n\n첫 송금 사용자의 이탈을 줄이기 위해 송금 흐름 전체를 다시 그렸다. 계좌 입력과 금액 입력을 한 화면으로 합치고, 확인 단계에 받는 사람 정보를 크게 보여 실수를 줄였다.\n\n- 첫 송금 완료율 58% → 76%\n- 잘못 보낸 송금 문의 40% 감소",
      props: { role: "리드 디자이너", technologies: ["Figma", "Maze", "Protopie"], period: "2022-04/2022-09", outcome: "첫 송금 완료율 58% → 76%", experiences: { refs: ["exp-dalbit"] } },
    },
    {
      ref: "prj-ds",
      category: "project",
      title: "온새로 디자인 시스템 「새길」 구축",
      body: "2024.02 — 2025.03\n\n화면마다 다르게 만들던 버튼 · 입력 칸 · 표를 하나의 시스템으로 묶었다. 컴포넌트마다 쓰는 법과 하지 말아야 할 예를 문서로 남기고, 개발 팀과 격주로 맞춰 보는 리뷰를 열었다.\n\n- 컴포넌트 210개 → 64개\n- 신규 화면 디자인 기간 평균 2주 → 4일",
      props: { role: "디자인 시스템 리드", technologies: ["Figma", "Storybook", "Tokens Studio"], period: "2024-02/2025-03", outcome: "컴포넌트 210개 → 64개", experiences: { refs: ["exp-onsae"] } },
    },
    {
      ref: "prj-a11y",
      category: "project",
      title: "학습 화면 접근성 개선",
      body: "2025.05 — 2025.10\n\n저시력 · 키보드 사용자도 강의를 끝까지 들을 수 있도록 학습 화면을 점검했다. 색 대비, 포커스 순서, 자막 위치를 다시 정하고 디자인 시스템 규칙으로 올렸다.\n\n- WCAG AA 기준 미달 항목 37개 해소\n- 접근성 점검표를 시스템 문서에 추가",
      props: { role: "디자이너", technologies: ["Figma", "Stark"], period: "2025-05/2025-10", outcome: "AA 미달 37개 해소", experiences: { refs: ["exp-onsae"] } },
    },
    {
      category: "education_history",
      title: "한빛대학교 시각디자인학과",
      body: "2015.03 — 2021.02 졸업",
      props: { organization: "한빛대학교", period: "2015-03/2021-02" },
    },
    {
      category: "certification_award",
      title: "모바일 UX 어워드 금상",
      body: "달빛페이 송금 흐름 개편으로 수상.",
      props: { issuer: "모바일UX협회", issuedMonth: "2022-12" },
    },
    {
      category: "activity_leadership",
      title: "디자인 시스템 실무 모임 운영",
      body: "디자인 시스템을 맡은 디자이너 · 개발자가 모여 사례를 나누는 월간 모임을 운영한다.",
      props: { role: "운영진", outcome: "월 1회 사례 발표", organization: "새길 모임" },
    },
    { category: "skill_tool", title: "Figma", body: "컴포넌트 · 변수 · 모드를 써서 라이브러리를 설계한다.", props: { group: "디자인 도구", firstUsedMonth: "2019-03", lastUsedMonth: "2026-11" } },
    { category: "skill_tool", title: "Protopie", body: "인터랙션 시안을 만들어 사용성 테스트에 쓴다.", props: { group: "디자인 도구", firstUsedMonth: "2021-05", lastUsedMonth: "2025-12" } },
    { category: "skill_tool", title: "사용성 테스트", body: "과업 설계부터 관찰 · 정리까지 직접 진행한다.", props: { group: "리서치", firstUsedMonth: "2020-09", lastUsedMonth: "2026-10" } },
  ],
};
