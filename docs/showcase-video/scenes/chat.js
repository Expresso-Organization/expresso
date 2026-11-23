// 대화 장면 공용 부품: 실제 대화 스냅숏의 메시지(사용자 말풍선 · Expresso AI 답)를 대화 한 줄기로 그린다.
// film.js · snap.js 위에서 돈다. 공용(shared) 목록에 넣지 않고 쓰는 장면에서만 불러온다.
(function () {
  const C = (window.Chat = {});

  // 스냅숏의 메시지 목록(문서 순서). 각 원소는 파싱한 문서의 요소다.
  C.messages = (snap) => {
    const doc = new DOMParser().parseFromString(window.SNAPS[snap].html, "text/html");
    return [...doc.querySelectorAll('[data-slot="aui_user-message-root"],[data-slot="aui_assistant-message-root"]')];
  };

  // 메시지 몇 개를 제품의 대화 폭 그대로 한 조각에 그린다.
  C.thread = async (snap, els, opts = {}) => {
    const w = opts.width ?? 720;
    let html = els.map((e) => (typeof e === "string" ? e : e.outerHTML)).join("");
    if (opts.map) html = opts.map(html);
    return F.part(snap, `<div class="chat-col" style="display:flex;flex-direction:column;gap:${opts.gap ?? 26}px;width:${w}px">${html}</div>`, {
      width: w + 80, height: opts.height ?? 1600, pad: 40, z: opts.z,
      css: `[data-slot="aui_assistant-message-footer"]{display:none !important}
        .chat-col > *{margin:0 !important;padding-bottom:0 !important}
        .fade-in,.animate-in,[class*="animate-"]{animation:none !important}
        .aui-tool-group-trigger{border:0 !important;outline:0 !important;background:none !important;box-shadow:none !important;padding:0 !important}
        ${opts.css ?? ""}`,
    });
  };

  // 조각 안 요소의 아래 끝이 지면 y에, 대화 줄기 가운데가 cx에 오도록 하는 자리.
  C.anchor = (P, el, S, y, cx = 960) => {
    const r = el.getBoundingClientRect();
    const col = (P.root.querySelector(".chat-col") || P.root).getBoundingClientRect();
    return { x: cx - (col.left + col.width / 2) * S, y: y - r.bottom * S, scale: S };
  };
  // 요소의 가운데가 (cx, cy)에 오는 자리(가로는 요소 기준).
  C.focus = (P, el, S, cx = 960, cy = 540) => {
    const r = el.getBoundingClientRect();
    return { x: cx - (r.left + r.width / 2) * S, y: cy - (r.top + r.height / 2) * S, scale: S };
  };

  // 가로는 대화 줄기 가운데, 세로는 요소 가운데가 cy에 오는 자리(카드로 다가갈 때 글이 잘리지 않게).
  C.focusCol = (P, el, S, cy = 540, cx = 960) => {
    const r = el.getBoundingClientRect();
    const col = (P.root.querySelector(".chat-col") || P.root).getBoundingClientRect();
    return { x: cx - (col.left + col.width / 2) * S, y: cy - (r.top + r.height / 2) * S, scale: S };
  };

  // 위 요소(보통 사용자 말풍선)부터 아래 요소까지가 지면에 함께 들어오는 자리. 배율은 maxS를 넘지 않는다.
  C.fit = (P, topEl, botEl, maxS = 2.1, margin = 80, cy = 540, cx = 960) => {
    const t = topEl.getBoundingClientRect().top, b = botEl.getBoundingClientRect().bottom;
    const S = Math.min(maxS, (1080 - margin * 2) / Math.max(1, b - t));
    const col = (P.root.querySelector(".chat-col") || P.root).getBoundingClientRect();
    return { x: cx - (col.left + col.width / 2) * S, y: cy - ((t + b) / 2) * S, scale: S };
  };

  // Expresso AI의 글이 낱말 단위로 흘러나온다.
  C.stream = (tl, el, at, dur) => {
    const doc = el.ownerDocument;
    const words = [];
    const walk = (n) => {
      for (const c of [...n.childNodes]) {
        if (c.nodeType === 3) {
          const frag = doc.createDocumentFragment();
          for (const p of c.textContent.split(/(\s+)/)) {
            if (!p) continue;
            if (/^\s+$/.test(p)) { frag.appendChild(doc.createTextNode(p)); continue; }
            const s = doc.createElement("span");
            s.textContent = p;
            words.push(s);
            frag.appendChild(s);
          }
          c.replaceWith(frag);
        } else if (c.nodeType === 1) walk(c);
      }
    };
    walk(el);
    gsap.set(words, { opacity: 0 });
    const step = dur / Math.max(1, words.length);
    words.forEach((s, i) => tl.set(s, { opacity: 1 }, at + i * step));
    return words;
  };

  // 사용자 말풍선이 오른쪽 아래에서 들어온다.
  C.userIn = (tl, msg, at) => {
    gsap.set(msg, { opacity: 0 });
    tl.fromTo(msg, { opacity: 0, y: 26, x: 36 }, { opacity: 1, y: 0, x: 0, duration: 0.55, ease: "expo.out", immediateRender: false }, at);
  };
  // 요소가 아래에서 떠오른다.
  C.rise = (tl, els, at, stagger = 0.08) => {
    gsap.set(els, { opacity: 0 });
    tl.fromTo(els, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.5, ease: "expo.out", stagger, immediateRender: false }, at);
  };
})();
