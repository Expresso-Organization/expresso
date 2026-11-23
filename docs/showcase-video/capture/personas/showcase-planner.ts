import type { Persona } from "./types.js";

/** 시연 영상용(저장소에 넣지 않음). 서비스 기획자(PM) 6년차. */
export const showcasePlanner: Persona = {
  key: "dummy-planner",
  displayName: "이도현",
  headline: "서비스 기획자 · PM · 6년차",
  profile: { targetRoles: ["기획 · PM"], experienceYears: 6 },
  records: [
    {
      ref: "exp-gilmok",
      category: "experience",
      title: "길목부동산 서비스 기획자",
      body: "2020.02 — 2023.05\n\n부동산 매물 앱 길목에서 검색 · 매물 상세 화면을 기획했다. 사용자 인터뷰로 「허위 매물」 불신이 가장 큰 문제라는 것을 확인하고, 매물 확인 절차를 서비스 안에 넣었다.\n\n- 확인 매물 표시 기능 기획 · 출시\n- 매물 상세 화면 개편 3회",
      props: { competencies: ["서비스 기획", "사용자 인터뷰", "요구사항 정의"], period: "2020-02/2023-05" },
    },
    {
      ref: "exp-tteul",
      category: "experience",
      title: "뜰마켓 PM",
      body: "2023.06 — 현재\n\n동네 중고거래 서비스 뜰마켓에서 거래 · 안전 영역 PM을 맡고 있다. 디자이너 2명, 개발자 5명과 분기 목표를 정하고, 거래 사기를 줄이는 기능을 연달아 냈다.\n\n- 안전결제 도입 기획과 출시\n- 분기마다 사용자 인터뷰 20명 진행",
      props: { competencies: ["제품 로드맵", "우선순위 결정", "데이터 기반 의사결정"], period: "2023-06/" },
    },
    {
      ref: "prj-verified",
      category: "project",
      title: "길목 「확인 매물」 도입",
      body: "2021.03 — 2021.10\n\n중개사가 현장을 확인한 매물에만 표시를 붙이는 기능. 중개사 확인 절차, 표시 기준, 신고 처리 흐름까지 정책과 화면을 함께 설계했다.\n\n- 허위 매물 신고 46% 감소\n- 확인 매물 문의율 1.8배",
      props: { role: "기획 리드", technologies: ["Figma", "Jira", "SQL"], period: "2021-03/2021-10", outcome: "허위 매물 신고 46% 감소", experiences: { refs: ["exp-gilmok"] } },
    },
    {
      ref: "prj-safepay",
      category: "project",
      title: "뜰마켓 안전결제 출시",
      body: "2023.09 — 2024.04\n\n직거래가 어려운 거래를 위해 대금을 맡아 두는 안전결제를 기획했다. 판매자 정산 시점, 분쟁 처리, 수수료 정책을 법무 · 재무 팀과 함께 정하고 단계적으로 출시했다.\n\n- 거래 사기 신고 38% 감소\n- 안전결제 거래 비중 출시 6개월 만에 22%",
      props: { role: "PM", technologies: ["Figma", "Amplitude", "Notion"], period: "2023-09/2024-04", outcome: "사기 신고 38% 감소", experiences: { refs: ["exp-tteul"] } },
    },
    {
      ref: "prj-chat",
      category: "project",
      title: "거래 채팅 약속 기능",
      body: "2025.02 — 2025.06\n\n채팅에서 시간 · 장소를 정하면 약속 카드로 남고, 약속 전에 알림을 보내는 기능. 「약속을 잊었다」는 불만을 인터뷰에서 확인하고 시작했다.\n\n- 노쇼 신고 29% 감소",
      props: { role: "PM", technologies: ["Figma", "Amplitude"], period: "2025-02/2025-06", outcome: "노쇼 신고 29% 감소", experiences: { refs: ["exp-tteul"] } },
    },
    {
      category: "education_history",
      title: "미리내대학교 산업공학과",
      body: "2013.03 — 2019.02 졸업",
      props: { organization: "미리내대학교", period: "2013-03/2019-02" },
    },
    {
      category: "certification_award",
      title: "사내 올해의 프로덕트상",
      body: "안전결제 출시로 수상.",
      props: { issuer: "뜰마켓", issuedMonth: "2024-12" },
    },
    {
      category: "activity_leadership",
      title: "PM 글쓰기 모임 운영",
      body: "기획 문서를 서로 읽고 고쳐 주는 격주 모임을 운영한다.",
      props: { role: "운영자", outcome: "참여 PM 14명", organization: "기획서 고치는 모임" },
    },
    { category: "skill_tool", title: "Figma", body: "와이어프레임과 흐름도를 직접 그려 디자이너와 맞춘다.", props: { group: "기획 도구", firstUsedMonth: "2020-03", lastUsedMonth: "2026-11" } },
    { category: "skill_tool", title: "SQL", body: "출시 뒤 지표를 직접 뽑아 본다.", props: { group: "분석", firstUsedMonth: "2021-01", lastUsedMonth: "2026-10" } },
    { category: "skill_tool", title: "사용자 인터뷰", body: "인터뷰 설계와 정리, 인사이트 공유까지 맡는다.", props: { group: "리서치", firstUsedMonth: "2020-05", lastUsedMonth: "2026-11" } },
  ],
};
