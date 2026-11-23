const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
const all = S.$$("section, article, div");
const card = all.find((e) => e.children.length && e.textContent.trim().startsWith("하기로 한 일") && e.getBoundingClientRect().width < 800);
const btn = S.$$("button").find((b) => b.textContent.trim() === "했어요");
const bell = S.$('[aria-label="알림"]');
const leaf = S.$$("span, h2, h3, div").find((e) => e.children.length === 0 && e.textContent.trim() === "확인");
return { card: r(card), cardCls: card && card.className, btn: r(btn), bell: r(bell), sec: r(leaf && leaf.parentElement), secCls: leaf && leaf.parentElement.className };
