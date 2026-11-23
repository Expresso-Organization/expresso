const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
const btns = S.$$("button, a").filter((b) => b.getBoundingClientRect().width > 0).map((b) => b.textContent.trim().slice(0, 20) + " " + r(b)).filter((t) => /배포|열기|복사|편집/.test(t));
const inputs = S.$$("input").map((i) => (i.value || "") + " " + r(i));
const url = S.$$("*").filter((e) => e.children.length === 0 && /localhost/.test(e.textContent)).map((e) => e.textContent.trim().slice(0, 50) + " " + r(e));
return { btns, inputs, url };
