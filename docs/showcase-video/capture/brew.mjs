// 사용: node brew.mjs — 「새 포트폴리오 → 공고 없이 만들기 → 주제 말하기 → 기록 전부(기본) → AI와 대화 시작」까지 돌고
// 디자인 고르기 직전의 chatId를 낸다. 같은 기록 묶음을 쓰도록 기록 선택은 바꾸지 않는다.
import { open, BASE, untilIdle } from "./lib.mjs";
const { browser, page } = await open(1440, 1000);
await page.goto(BASE + "/home?new=portfolio", { waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByText("공고 없이 만들기", { exact: true }).click(); await page.waitForTimeout(800);
const ta = () => page.locator("textarea:visible").last();
if (!page.url().includes("chat=")) await ta().press("Enter");
await page.waitForURL(/chat=/, { timeout: 30000 });
const id = new URL(page.url()).searchParams.get("chat");
await page.waitForTimeout(3000); await untilIdle(page, id, 300000);
await ta().click(); await ta().pressSequentially("이커머스 데이터 분석가 포트폴리오. 주문 데이터 마트 dbt 전환, 판매자 지표 대시보드, A/B 테스트 표준화 세 사례를 중심으로 채용 담당자에게 보여 줄 거야.", { delay: 15 });
await ta().press("Enter"); await page.waitForTimeout(3000); await untilIdle(page, id, 300000);
await page.getByRole("button", { name: "담을 기록 고르기" }).click(); await page.waitForTimeout(2000);
await page.getByRole("button", { name: "AI와 대화 시작" }).click(); await page.waitForTimeout(3000);
await untilIdle(page, id, 400000);
console.log("chat", id);
// 디자인 고르기 → 카탈로그 화면의 brew 주소
await page.reload({ waitUntil: "networkidle" }); await page.waitForTimeout(2000);
await page.getByRole("button", { name: "디자인 고르기" }).click();
for (let i = 0; i < 60 && !(await page.locator("button[class*=specimen]").count()); i++) await page.waitForTimeout(4000);
await page.getByText("카탈로그 화면으로").first().click(); await page.waitForTimeout(3000);
console.log("catalog", page.url());
await browser.close();
