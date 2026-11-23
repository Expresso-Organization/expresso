const vp = S.$('.aui-thread-root [class*="overflow-y-scroll"]');
const list = vp.firstElementChild.firstElementChild;
const m8 = list.children[8];
const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
const out = [];
const walk = (el, d) => { if (d > 7) return; const cls = String(el.className); if (el.tagName !== "svg" && el.tagName !== "path") out.push("  ".repeat(d) + el.tagName + "." + cls.slice(0, 70) + (el.getAttribute("aria-pressed") ? " pressed=" + el.getAttribute("aria-pressed") : "") + (el.getAttribute("data-selected") ? " sel=" + el.getAttribute("data-selected") : "") + (el.getAttribute("aria-checked") ? " checked=" + el.getAttribute("aria-checked") : "") + " " + r(el) + " | " + (el.children.length ? "" : el.textContent.slice(0, 30))); [...el.children].forEach((c) => walk(c, d + 1)); };
walk(m8.querySelector('[class*="BrewDesignCard-module"][class*="__card"]'), 0);
return out.slice(0, 120);
