const card = S.$('[class*="SavedRecordCard-module"][class*="__card"]');
const out = { open: S.$$("button").filter((b) => b.textContent.includes("기록")).map((b) => b.textContent.trim()) };
const walk = (el, d) => { out.tree = out.tree || []; out.tree.push("  ".repeat(d) + el.tagName + "." + String(el.className).slice(0, 50) + " | " + (el.children.length ? "" : el.textContent.slice(0, 40))); [...el.children].forEach((c) => d < 4 && walk(c, d + 1)); };
walk(card, 0);
return out;
