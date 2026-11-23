// 장면들이 함께 쓰는 도구 — 대화 화면 다루기, 글자 흐르기, 커서.
//
// 모든 동작은 장면의 GSAP 타임라인 위에 올린다. 렌더러가 시간을 앞뒤로 옮겨도 같은 그림이
// 나오도록, 상태는 트윈 값에서만 나온다(콜백에서 값을 쌓지 않는다).
(function () {
  const L = {};

  // ── 대화 화면 ────────────────────────────────────────────
  // assistant-ui 스레드: 스크롤 영역 안에 메시지 목록과 입력창(sticky)이 함께 있다.
  L.chat = function (S) {
    const vp = S.$('.aui-thread-root [class*="overflow-y-scroll"]');
    // 좌표는 모두 스크롤 0 기준으로 잰다(스냅숏은 찍을 때의 스크롤 위치를 품고 온다)
    vp.style.scrollBehavior = "auto";
    vp.scrollTop = 0;
    const list = vp.firstElementChild.firstElementChild;
    const footer = S.$(".aui-thread-viewport-footer");
    const msgs = [...list.children];
    // 「맨 아래로」 버튼은 스크롤 위치에 따라 켜지고 꺼지는데, 스냅숏에서는 뜬 순간 상태로 굳어 있다
    S.$$(".aui-thread-scroll-to-bottom").forEach((b) => (b.style.display = "none"));
    return { vp, list, footer, msgs, input: S.$(".aui-composer-input"), send: S.$(".aui-composer-send") };
  };

  // 메시지 el의 아랫단이 입력창 바로 위에 오는 scrollTop
  L.scrollToShow = function (c, el, pad = 24) {
    const vpR = c.vp.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const footerH = c.footer.getBoundingClientRect().height;
    const bottomInContent = r.bottom - vpR.top + c.vp.scrollTop;
    return Math.max(0, bottomInContent - (c.vp.clientHeight - footerH) + pad);
  };
  // el의 윗단이 화면 위쪽 pad에 오는 scrollTop
  L.scrollToTop = function (c, el, pad = 24) {
    const vpR = c.vp.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return Math.max(0, r.top - vpR.top + c.vp.scrollTop - pad);
  };

  // 스크롤을 트윈한다. 시작값을 박아 탐색 순서와 무관하게 만든다.
  L.Scroller = function (vp, start = 0) {
    this.vp = vp;
    // 앱의 스크롤 영역은 scroll-behavior: smooth라 scrollTop이 즉시 반영되지 않는다
    vp.style.scrollBehavior = "auto";
    this.s = { y: start };
    this.plan = start;
    vp.scrollTop = start;
  };
  L.Scroller.prototype.to = function (tl, y, at, dur, ease = "power3.inOut") {
    const from = this.plan;
    this.plan = y;
    tl.fromTo(this.s, { y: from }, { y, duration: dur, ease, immediateRender: false, onUpdate: () => { this.vp.scrollTop = this.s.y; } }, at);
    return this;
  };

  // ── 등장 ───────────────────────────────────────────────
  L.hide = (els) => gsap.set(els, { autoAlpha: 0 });

  // 카드 · 말풍선: 아래에서 살짝 올라오며 선명해진다
  L.pop = function (tl, el, at, opts = {}) {
    tl.fromTo(el, { autoAlpha: 0, y: opts.y ?? 18, scale: opts.scale ?? 0.985, transformOrigin: opts.origin ?? "50% 100%" },
      { autoAlpha: 1, y: 0, scale: 1, duration: opts.dur ?? 0.7, ease: opts.ease ?? "expo.out" }, at);
  };

  // 글자를 단어 단위 span으로 나눈다(한 번만). 줄바꿈은 그대로 둔다.
  L.splitWords = function (el) {
    if (el.__words) return el.__words;
    const doc = el.ownerDocument;
    const words = [];
    const walk = (node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === 3) {
          const parts = child.textContent.split(/(\s+)/);
          const frag = doc.createDocumentFragment();
          for (const p of parts) {
            if (!p) continue;
            if (/^\s+$/.test(p)) frag.appendChild(doc.createTextNode(p));
            else {
              const s = doc.createElement("span");
              s.textContent = p;
              s.style.display = "inline";
              frag.appendChild(s);
              words.push(s);
            }
          }
          child.replaceWith(frag);
        } else if (child.nodeType === 1 && !/^(svg|i|img|button)$/i.test(child.tagName)) {
          walk(child);
        }
      }
    };
    walk(el);
    el.__words = words;
    return words;
  };

  // 답이 흘러나오듯 단어가 차례로 나타난다
  L.stream = function (tl, el, at, dur) {
    const words = L.splitWords(el);
    gsap.set(el, { autoAlpha: 1 });
    gsap.set(words, { opacity: 0 });
    const step = dur / Math.max(1, words.length);
    words.forEach((w, i) => tl.to(w, { opacity: 1, duration: Math.min(0.25, step * 4), ease: "power1.out" }, at + i * step));
    tl.set(el, { autoAlpha: 1 }, at);
  };

  // 입력창에 글자가 쳐진다(음절 단위). textarea · input 모두.
  L.type = function (tl, el, text, at, dur) {
    const chars = [...text];
    const o = { n: 0 };
    const set = () => {
      const v = chars.slice(0, Math.round(o.n)).join("");
      if ("value" in el) el.value = v;
      el.textContent = v;
    };
    tl.fromTo(o, { n: 0 }, { n: chars.length, duration: dur, ease: "none", immediateRender: false, onUpdate: set }, at);
    set();
  };

  // 다른 스냅숏에서 요소의 HTML을 꺼낸다(같은 앱이라 CSS가 맞는다)
  L.htmlFrom = function (snapName, selector) {
    const snap = window.SNAPS[snapName];
    const doc = new DOMParser().parseFromString(snap.html, "text/html");
    const el = doc.querySelector(selector);
    if (!el) throw new Error(`${snapName}: ${selector} 없음`);
    return el.outerHTML;
  };

  // ── 커서 ───────────────────────────────────────────────
  // 창(.window) 안, 스냅숏과 같은 좌표계에 둔다. 카메라가 키우면 함께 커진다.
  const CURSOR_SVG = `<svg viewBox="0 0 24 24" width="24" height="24" style="overflow:visible"><path d="M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.4 20.8 L11.5 14.3 L17.6 14.3 Z" fill="#16223a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  L.Cursor = function (win, start) {
    const el = document.createElement("div");
    el.className = "cursor";
    el.innerHTML = CURSOR_SVG;
    el.style.cssText = "position:absolute;left:0;top:0;width:24px;height:24px;z-index:20;pointer-events:none;transform-origin:4px 2.5px;filter:drop-shadow(0 2px 3px rgba(22,34,58,.25))";
    win.appendChild(el);
    this.el = el;
    this.plan = { x: start.x, y: start.y };
    gsap.set(el, { x: start.x - 4, y: start.y - 2.5, autoAlpha: 0 });
  };
  L.Cursor.prototype.show = function (tl, at) { tl.to(this.el, { autoAlpha: 1, duration: 0.2 }, at); return this; };
  L.Cursor.prototype.hide = function (tl, at) { tl.to(this.el, { autoAlpha: 0, duration: 0.25 }, at); return this; };
  L.Cursor.prototype.move = function (tl, p, at, dur = 0.6) {
    const from = this.plan;
    this.plan = { x: p.x, y: p.y };
    tl.fromTo(this.el, { x: from.x - 4, y: from.y - 2.5 }, { x: p.x - 4, y: p.y - 2.5, duration: dur, ease: "power3.inOut", immediateRender: false }, at);
    return this;
  };
  // 누르기: 커서가 살짝 줄고, 눌린 요소도 함께 들어갔다 나온다
  L.Cursor.prototype.click = function (tl, at, target) {
    tl.to(this.el, { scale: 0.82, duration: 0.08, ease: "power2.out" }, at).to(this.el, { scale: 1, duration: 0.25, ease: "back.out(2)" }, at + 0.08);
    if (target) tl.to(target, { scale: 0.95, duration: 0.08, ease: "power2.out" }, at).to(target, { scale: 1, duration: 0.3, ease: "back.out(2)" }, at + 0.08);
    return this;
  };

  // 요소 가운데(스냅숏 좌표)
  L.at = function (el, dx = 0, dy = 0) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 + dx, y: r.top + r.height / 2 + dy };
  };

  // 사이드바의 옛 초안 포트폴리오 묶음 — 촬영 뒤 지운 것이라 앞 장면에서도 숨긴다
  // 옛 초안 한 줄만 숨기고, 그 묶음에 남는 포트폴리오가 없으면 묶음째 숨긴다
  L.hideOldDraft = function (S) {
    const OLD = "데이터 분석가 문가령 포";
    const leaf = S.$$("aside *").find((n) => n.children.length === 0 && n.textContent.includes(OLD));
    if (!leaf) return;
    // 줄 = 사이드바 목록의 한 항목(링크)
    const row = leaf.closest("a, li") || leaf.parentElement;
    const list = row.parentElement;
    row.style.display = "none";
    const rest = [...list.children].filter((c) => c !== row && c.style.display !== "none" && c.textContent.trim());
    if (!rest.length) {
      let sec = list;
      while (sec.parentElement && !sec.textContent.trim().startsWith("포트폴리오")) sec = sec.parentElement;
      if (sec.textContent.trim().startsWith("포트폴리오") && sec.textContent.length < 200) sec.style.display = "none";
    }
  };

  // ── 모션 제목 ─────────────────────────────────────────
  // 장면 첫머리에 왼쪽 위에 단계 이름과 큰 제목을 띄운다. 제품 화면은 뒤에서 계속 움직이고,
  // 제목 뒤 모서리만 바탕색으로 옅게 덮어 글이 읽히게 한다. lines: ["첫 줄", "둘째 <em>줄</em>"]
  L.headline = function (tl, { no, label, lines }, at, hold) {
    const stage = document.querySelector(".stage");
    const veil = document.createElement("div");
    veil.className = "hl-veil";
    const box = document.createElement("div");
    box.className = "hl";
    const words = [];
    const kick = `<div class="hl-kick"><span class="hl-no">${no}</span><span class="hl-label">${label}</span></div>`;
    const body = lines.map((line) => `<div class="hl-line">${line.split(" ").map((w) => `<span class="hl-mask"><span class="hl-w">${w}</span></span>`).join(" ")}</div>`).join("");
    box.innerHTML = kick + body;
    stage.appendChild(veil);
    stage.appendChild(box);
    words.push(...box.querySelectorAll(".hl-w"));
    const k = box.querySelector(".hl-kick");
    gsap.set(veil, { autoAlpha: 0 });
    gsap.set(k, { autoAlpha: 0 });
    gsap.set(words, { yPercent: 115 });
    tl.to(veil, { autoAlpha: 1, duration: 0.5, ease: "power2.out" }, at);
    tl.fromTo(k, { autoAlpha: 0, x: -16 }, { autoAlpha: 1, x: 0, duration: 0.5, ease: "expo.out", immediateRender: false }, at + 0.05);
    tl.fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 0.75, ease: "expo.out", stagger: 0.045, immediateRender: false }, at + 0.12);
    const out = at + hold;
    tl.to(words, { yPercent: -115, duration: 0.45, ease: "power3.in", stagger: 0.02 }, out);
    tl.to(k, { autoAlpha: 0, x: -10, duration: 0.35, ease: "power2.in" }, out);
    tl.to(veil, { autoAlpha: 0, duration: 0.6, ease: "power2.inOut" }, out + 0.15);
  };

  // 촬영 때 약속 날짜를 당겨 찍은 글자를 실제 약속 날짜로 되돌린다(글자만 바꾼다)
  L.replaceText = function (S, from, to) {
    const walker = S.doc.createTreeWalker(S.doc.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) if (n.nodeValue.includes(from)) n.nodeValue = n.nodeValue.split(from).join(to);
  };

  window.L = L;
})();
