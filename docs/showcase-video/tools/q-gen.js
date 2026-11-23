const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; };
const frame = S.$('[class*="LivePreview-module"][class*="__frame"]');
const label = S.$$("*").find((e) => e.children.length === 0 && e.textContent.trim() === "지면을 쓰는 중");
const p = frame && frame.parentElement;
return { frame: r(frame), frameParent: p && (p.tagName + "." + String(p.className).slice(0, 60)), parentRect: r(p), label: r(label), labelCls: label && String(label.parentElement.className).slice(0, 80) };
