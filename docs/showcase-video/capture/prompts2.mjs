// 두 번째 영상: 사람마다 직무가 다른 자유 생성 프롬프트. 공통 조건의 「대표 사례」만 사람마다 바꾼다.
import { STYLES } from "./prompts.mjs";
export const PEOPLE = {
  frontend: { session: "frontend", style: "minimal", role: "Frontend Developer", noun: "개발자", cases: "「상품 상세 페이지 App Router 전환과 성능 개선」, 「사내 디자인 시스템 '모아 UI' 구축」, 「쇼핑 화면 웹 접근성 개선」" },
  designer: { session: "designer", style: "luxury", role: "Product Designer", noun: "디자이너", cases: "「송금 흐름 개편」, 「디자인 시스템 새길」, 「학습 화면 접근성 개선」" },
  marketer: { session: "marketer", style: "vivid", role: "Marketer", noun: "마케터", cases: "「겨울 산지 시즌 캠페인」, 「가입 랜딩 페이지 개편」, 「휴면 사용자 복귀 메시지 실험」" },
  planner: { session: "planner", style: "natural", role: "Product Manager", noun: "기획자", cases: "「확인 매물 도입」, 「안전결제 출시」, 「거래 채팅 약속 기능」" },
};
export function promptFor(key) {
  const p = PEOPLE[key];
  const common = `내 커리어 기록으로 포트폴리오를 새로 만들어 줘. 공고 없이, 자유 생성으로. 대표 사례는 ${p.cases} 세 가지를 써 줘.
지켜 줄 것:
- 첫 화면에는 배경 그래픽(입자, 점 격자, 등고선, 선 패턴, 줄무늬, 안개, 그라디언트)을 쓰지 마. 바탕은 단색으로 두고 타이포그래피와 배치로 구성해. 그림을 넣는다면 글 뒤에 깔지 말고 독립된 개체로 놓아 줘.
- 첫 화면에는 성과 수치(퍼센트, 건수, 전후 비교)를 넣지 마. 수치는 뒤의 사례 섹션에서 풀어 줘.
- 사실을 나열한 문서처럼 보이지 않게, 디자인된 지면으로 만들어 줘.
`;
  const style = STYLES[p.style].replace("Data Analyst", p.role).replace("「~하는 분석가」", `「~하는 ${p.noun}」`).replace("정의서", "정의서");
  return common + "\n" + style.replace("「Data Analyst」", `「${p.role}」`);
}
