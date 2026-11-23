const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
const els = S.$$("main, main div, section, article");
const sc = els.filter((e) => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY !== "visible").map((e) => [e.tagName, String(e.className).slice(0, 60), e.scrollHeight, e.clientHeight, r(e)]);
const h = S.$$("h1, h2, h3").map((e) => [e.tagName, e.textContent.slice(0, 30), r(e)]);
return { sc, h, docH: S.doc.documentElement.scrollHeight };
