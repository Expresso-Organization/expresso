// 분석 화면의 「해설 읽기」를 누르고 AI 해설이 나올 때까지 기다린다(최대 3분)
export default async function (page) {
  const btn = page.getByRole("button", { name: "해설 읽기" });
  if (await btn.count()) {
    await btn.first().click();
    for (let i = 0; i < 90; i++) {
      await page.waitForTimeout(2000);
      const pending = await page.getByText("아직 읽지 않았습니다").count();
      const busy = await page.getByRole("button", { name: /읽는 중|해설 읽기/ }).count();
      if (!pending && !busy) break;
      if (i % 10 === 9) await page.reload({ waitUntil: "networkidle" });
    }
  }
  await page.waitForTimeout(2000);
}
