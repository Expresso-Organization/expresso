const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
const main = S.$("main");
const out = [];
const walk = (el, d) => { if (d > 6) return; const cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className); const b = el.getBoundingClientRect(); if (b.width < 30 && el.tagName !== "path" && el.tagName !== "circle") return; out.push("  ".repeat(d) + el.tagName + "." + cls.slice(0, 55) + " " + r(el) + " | " + (el.children.length ? "" : (el.textContent || "").trim().slice(0, 30))); if (!/^(svg)$/i.test(el.tagName)) [...el.children].forEach((c) => walk(c, d + 1)); else out.push("  ".repeat(d + 1) + "svg kids: " + [...el.querySelectorAll("*")].map((x) => x.tagName).slice(0, 12).join(",")); };
walk(main, 0);
return { scrollEls: S.$$("main *").filter((e) => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY !== "visible").map((e) => String(e.className).slice(0, 50) + " " + e.scrollHeight + "/" + e.clientHeight), tree: out.slice(0, 150) };
