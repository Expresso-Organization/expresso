L.hideOldDraft(S);
const aside = S.$("aside");
return [...aside.querySelectorAll("a, li, button")].filter((e) => e.offsetParent !== null).map((e) => e.textContent.trim().slice(0, 30)).slice(0, 30);
