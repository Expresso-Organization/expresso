// 분석 화면의 「지금 집계」를 누르고, 집계가 끝나 수치가 바뀔 때까지 기다린 뒤 다시 연다
export default async function (page) {
  const btn = page.getByRole("button", { name: "지금 집계" });
  if (await btn.count()) {
    await btn.first().click();
    await page.waitForTimeout(6000);
    await page.reload({ waitUntil: "networkidle" });
  }
  await page.waitForTimeout(2000);
}
