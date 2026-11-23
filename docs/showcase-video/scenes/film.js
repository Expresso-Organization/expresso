// 제품 소개 영상의 공용 문법.
//
// 장면은 두 가지만 번갈아 쓴다.
//  1) 문장 — 지면을 혼자 쓰는 큰 글. 단어가 가림막 안에서 솟아오르고, 박자에 맞춰 위로 빠진다.
//  2) 조각 — 실제 제품 화면에서 떼어 낸 UI 부품 하나(같은 DOM · 같은 CSS). 앱 창 없이 바탕 한가운데 크게 선다.
// 바탕색은 장마다 바뀐다. 값은 services/web/src/styles/tokens.css에서 온다.
(function () {
  const F = {};
  F.C = {
    light: "#f7fafe",   // --ex-surface-50
    white: "#ffffff",
    navy: "#16223a",    // --ex-ink-900
    espresso: "#9a4030",
    mist: "#e6ebf3",    // --ex-canvas — 흰 카드가 서는 장면의 바탕. bean(#fbeee4)은 사용자가 반려(2026-11-24)
    crema: "#e0b486",
    ink: "#16223a",
    slate: "#5a6b87",
  };

  // ── 바탕 ─────────────────────────────────────────────
  // 박자에 끊는다(기본). dur를 주면 그 시간 동안 섞는다.
  F.bg = function (tl, color, at, dur = 0) {
    const stage = document.querySelector(".stage");
    if (dur > 0) tl.to(stage, { backgroundColor: color, duration: dur, ease: "power2.inOut" }, at);
    else tl.set(stage, { backgroundColor: color }, at);
  };

  // ── 문장 ─────────────────────────────────────────────
  // lines: ["첫 줄", "둘째 <em>줄</em>"] — <em>은 한 단어에만 씌운다.
  // opts: { color, em, size, y, exit: "up" | "none", stagger }
  F.statement = function (tl, lines, at, hold, opts = {}) {
    const stage = document.querySelector(".stage");
    const box = document.createElement("div");
    box.className = "st";
    box.style.cssText = `position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;z-index:${opts.z ?? 40};`;
    const size = opts.size ?? 116;
    box.innerHTML = lines
      .map((l) => `<div class="st-ln" style="font-weight:700;font-size:${size}px;line-height:1.16;letter-spacing:-.04em;white-space:nowrap;color:${opts.color ?? F.C.ink}">${l
        .split(" ")
        .map((w) => `<span class="st-mask" style="display:inline-block;overflow:hidden;vertical-align:top;padding:0 .02em .1em;margin-bottom:-.1em"><span class="st-w" style="display:inline-block">${w}</span></span>`)
        .join(" ")}</div>`)
      .join("");
    box.querySelectorAll("em").forEach((e) => { e.style.fontStyle = "normal"; e.style.color = opts.em ?? F.C.espresso; });
    if (opts.y) box.style.transform = `translateY(${opts.y}px)`;
    stage.appendChild(box);
    const words = [...box.querySelectorAll(".st-w")];
    gsap.set(words, { yPercent: 118 });
    gsap.set(box, { autoAlpha: 0 });
    tl.set(box, { autoAlpha: 1 }, at);
    tl.to(words, { yPercent: 0, duration: 0.85, ease: "expo.out", stagger: opts.stagger ?? 0.06 }, at);
    if (opts.exit !== "none") {
      tl.to(words, { yPercent: -135, duration: 0.42, ease: "power3.in", stagger: 0.025 }, at + hold);
      tl.set(box, { autoAlpha: 0 }, at + hold + 0.42 + 0.025 * words.length);
    }
    return { box, words };
  };

  // ── 조각 ─────────────────────────────────────────────
  // 스냅숏에서 부품을 꺼내 투명 iframe에 그린다. host는 지면 위 절대 위치 상자.
  // place: 조각의 가운데(cx, cy)와 배율(scale). 조각 안 좌표의 기준점은 부품의 가운데.
  F.part = async function (snapName, bodyHtml, opts = {}) {
    const stage = document.querySelector(".stage");
    const host = document.createElement("div");
    host.className = "part";
    host.style.cssText = `position:absolute;left:0;top:0;transform-origin:0 0;z-index:${opts.z ?? 20};`;
    stage.appendChild(host);
    const w = opts.width ?? 720, h = opts.height ?? 600;
    const P = await Snap.component(host, snapName, `<div id="root" style="width:${w - 2 * (opts.pad ?? 40)}px;padding:${opts.pad ?? 40}px">${bodyHtml}</div>`, { width: w, height: h, css: opts.css });
    P.host = host;
    P.w = w;
    P.h = h;
    P.root = P.$("#root");
    gsap.set(host, { autoAlpha: 0 });
    return P;
  };
  // 조각 안 요소 el의 가운데가 지면 (cx, cy)에 오도록 host를 놓을 값
  F.centerOn = function (P, el, cx, cy, scale) {
    const r = (el || P.root).getBoundingClientRect();
    const ex = r.left + r.width / 2, ey = r.top + r.height / 2;
    return { x: cx - ex * scale, y: cy - ey * scale, scale };
  };
  // 조각을 지면에 세운다(나타나기)
  F.show = function (tl, P, at, place, from = {}) {
    gsap.set(P.host, { x: place.x, y: place.y + (from.dy ?? 60), scale: place.scale * (from.ds ?? 0.96) });
    tl.set(P.host, { autoAlpha: 1 }, at);
    tl.fromTo(P.host, { x: place.x, y: place.y + (from.dy ?? 60), scale: place.scale * (from.ds ?? 0.96), opacity: from.o ?? 0 },
      { x: place.x, y: place.y, scale: place.scale, opacity: 1, duration: from.dur ?? 0.9, ease: from.ease ?? "expo.out", immediateRender: false }, at);
  };
  F.hide = function (tl, P, at, to = {}) {
    tl.to(P.host, { y: `+=${to.dy ?? -50}`, opacity: 0, duration: to.dur ?? 0.4, ease: "power3.in" }, at);
    tl.set(P.host, { autoAlpha: 0 }, at + (to.dur ?? 0.4));
  };
  // 조각을 옮긴다(시작값을 박아 탐색 순서와 무관하게)
  F.move = function (tl, P, from, to, at, dur, ease = "power3.inOut") {
    tl.fromTo(P.host, { x: from.x, y: from.y, scale: from.scale }, { x: to.x, y: to.y, scale: to.scale, duration: dur, ease, immediateRender: false }, at);
  };

  // ── 글자 ─────────────────────────────────────────────
  // 칸에 글자가 쳐지고(필요하면 지워졌다 다시 쳐진다). 칸이 textarea · input이면 value를 쓴다.
  // seq: [{ text, at, dur, back }] — back은 지우는 데 걸리는 시간
  F.typeSeq = function (tl, el, seq) {
    const set = (v) => { if ("value" in el) el.value = v; el.textContent = v; };
    set("");
    let prev = "";
    for (const s of seq) {
      const o = { n: 0 };
      if (s.back && prev) {
        const chars = [...prev];
        tl.fromTo(o, { n: chars.length }, { n: 0, duration: s.back, ease: "none", immediateRender: false, onUpdate: () => set(chars.slice(0, Math.round(o.n)).join("")) }, s.at - s.back);
      }
      const chars = [...s.text];
      const o2 = { n: 0 };
      tl.fromTo(o2, { n: 0 }, { n: chars.length, duration: s.dur, ease: "none", immediateRender: false, onUpdate: () => set(chars.slice(0, Math.round(o2.n)).join("")) }, s.at);
      prev = s.text;
    }
  };

  // ── 커서 ─────────────────────────────────────────────
  // 지면 좌표에 둔다. 결정적인 순간에만 쓴다.
  F.cursor = function (scale = 1.6) {
    const el = document.createElement("div");
    el.innerHTML = `<svg viewBox="0 0 24 24" width="${24 * scale}" height="${24 * scale}" style="overflow:visible;display:block"><path d="M4 2.5 L4 19.5 L8.6 15.4 L11.6 22 L14.4 20.8 L11.5 14.3 L17.6 14.3 Z" fill="#16223a" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    el.style.cssText = `position:absolute;left:0;top:0;z-index:60;pointer-events:none;transform-origin:${4 * scale}px ${2.5 * scale}px;filter:drop-shadow(0 4px 8px rgba(22,34,58,.25))`;
    document.querySelector(".stage").appendChild(el);
    gsap.set(el, { autoAlpha: 0 });
    const k = scale;
    return {
      el,
      path(tl, from, to, at, dur) {
        tl.set(el, { autoAlpha: 1 }, at);
        tl.fromTo(el, { x: from.x - 4 * k, y: from.y - 2.5 * k, opacity: 0 }, { x: to.x - 4 * k, y: to.y - 2.5 * k, opacity: 1, duration: dur, ease: "power3.inOut", immediateRender: false }, at);
      },
      click(tl, at, target) {
        tl.to(el, { scale: 0.8, duration: 0.08, ease: "power2.out" }, at).to(el, { scale: 1, duration: 0.28, ease: "back.out(2)" }, at + 0.08);
        if (target) tl.to(target, { scale: 0.94, duration: 0.08 }, at).to(target, { scale: 1, duration: 0.32, ease: "back.out(2.2)" }, at + 0.08);
      },
      out(tl, at) { tl.to(el, { opacity: 0, duration: 0.25 }, at); tl.set(el, { autoAlpha: 0 }, at + 0.25); },
    };
  };

  // 조각 안 요소의 지면 좌표(host가 place에 있을 때)
  F.stagePoint = function (P, el, place, dx = 0, dy = 0) {
    const r = el.getBoundingClientRect();
    return { x: place.x + (r.left + r.width / 2 + dx) * place.scale, y: place.y + (r.top + r.height / 2 + dy) * place.scale };
  };

  window.F = F;
})();
