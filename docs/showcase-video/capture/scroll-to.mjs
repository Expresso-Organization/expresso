// SCROLL_TEXT에 적은 글이 있는 요소가 보이게 스크롤한다. SCROLL_BOTTOM=1이면 대화 맨 아래로.
export default async (page) => {
  if (process.env.SCROLL_TEXT) await page.getByText(process.env.SCROLL_TEXT).first().scrollIntoViewIfNeeded();
  else await page.evaluate(() => { for (const e of document.querySelectorAll("*")) if (e.scrollHeight > e.clientHeight + 50 && getComputedStyle(e).overflowY !== "visible") e.scrollTop = e.scrollHeight; });
  await page.waitForTimeout(500);
};
