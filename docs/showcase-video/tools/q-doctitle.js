const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
return S.$$("textarea, input, [contenteditable]").map((e) => e.tagName + "." + String(e.className).slice(0, 60) + " | " + (e.value || e.textContent || "").slice(0, 40) + " | " + r(e));
