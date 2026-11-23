export default async (page) => { await page.getByPlaceholder("주소를 정하세요").fill("moon-garyeong"); await page.waitForTimeout(1500); };
