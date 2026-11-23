// snap.mjs --script용: 지면(안쪽 iframe 포함)을 끝까지 천천히 스크롤해 등장 애니메이션을 모두 켠 뒤 맨 위로 돌아온다.
export default async function (page) {
  for (const f of page.frames()) {
    const h = await f.evaluate(() => document.documentElement.scrollHeight).catch(() => 0);
    for (let y = 0; y <= h; y += 300) { await f.evaluate((y) => window.scrollTo(0, y), y).catch(() => {}); await page.waitForTimeout(150); }
  }
  // 스크롤에 묶인 등장 애니메이션(view-timeline)을 문서 시간으로 돌려 끝 상태로 고정한다.
  for (const f of page.frames()) await f.addStyleTag({ content: "*{animation-timeline:auto!important;animation-duration:1ms!important;animation-delay:0s!important;animation-fill-mode:both!important;animation-iteration-count:1!important}" }).catch(() => {});
  await page.waitForTimeout(1500);
  for (const f of page.frames()) await f.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
  await page.waitForTimeout(1200);
}
