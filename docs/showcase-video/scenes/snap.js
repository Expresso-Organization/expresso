// 스냅숏(capture/snaps/<이름>.js)을 장면 안 iframe에 다시 그린다.
//
// srcdoc iframe은 장면 문서와 같은 출처라 바깥 GSAP가 안쪽 요소를 직접 움직일 수 있다.
// Pretendard는 스냅숏에 넣지 않고 장면 쪽 로컬 글꼴 파일을 쓴다.
(function () {
  const FONT_URL = new URL("../assets/fonts/PretendardVariable.woff2", document.baseURI).href;

  function mount(name, host, opts = {}) {
    const snap = window.SNAPS && window.SNAPS[name];
    if (!snap) throw new Error(`스냅숏 없음: ${name}`);
    const frame = document.createElement("iframe");
    frame.className = "snap-frame";
    frame.setAttribute("scrolling", "no");
    frame.style.cssText = `width:${opts.width ?? snap.width}px;height:${opts.height ?? snap.height}px;border:0;display:block;background:#fff;`;
    const fontCss = `@font-face{font-family:"Pretendard Variable";src:url("${FONT_URL}") format("woff2");font-weight:45 920;font-display:block}`;
    // 스냅숏의 <html> 요소를 그대로 쓰고, 머리에 스타일을 넣는다.
    const html = snap.html.replace(
      /<head([^>]*)>/,
      `<head$1><style>${fontCss}</style><style>${snap.css}</style><style>
        html,body{scrollbar-width:none} ::-webkit-scrollbar{display:none}
        *{caret-color:transparent !important; animation:none !important; transition:none !important; content-visibility:visible !important}
      </style>`,
    );
    frame.srcdoc = "<!doctype html>" + html;
    host.appendChild(frame);
    return new Promise((resolve) => {
      frame.addEventListener("load", async () => {
        const doc = frame.contentDocument;
        // 떠 둔 스크롤 위치 복원
        doc.querySelectorAll("[data-snap-scroll]").forEach((el) => {
          const [x, y] = el.getAttribute("data-snap-scroll").split(",").map(Number);
          el.scrollLeft = x;
          el.scrollTop = y;
        });
        if (snap.scrollY) frame.contentWindow.scrollTo(0, snap.scrollY);
        // fonts.ready는 아직 요청되지 않은 글꼴을 기다리지 않는다. 선언된 글꼴을 모두 불러와야
        // 좌표를 잰 뒤 글꼴이 바뀌며 레이아웃이 밀리는 일이 없다.
        await Promise.all([...doc.fonts].map((f) => f.load().catch(() => null)));
        await doc.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        // 안쪽 애니메이션(CSS)은 렌더러의 시간과 무관하므로 모두 끝 상태로 멈춘다.
        doc.getAnimations().forEach((a) => {
          try {
            a.finish();
          } catch {
            a.cancel();
          }
        });
        resolve({ frame, doc, win: frame.contentWindow, $: (s) => doc.querySelector(s), $$: (s) => [...doc.querySelectorAll(s)] });
      });
    });
  }

  // 스냅숏을 그대로 그릴 문서 문자열 — 스냅숏 안의 다른 iframe을 채울 때 쓴다
  function docHtml(name) {
    const snap = window.SNAPS[name];
    const fontCss = `@font-face{font-family:"Pretendard Variable";src:url("${FONT_URL}") format("woff2");font-weight:45 920;font-display:block}`;
    return "<!doctype html>" + snap.html.replace(/<head([^>]*)>/,
      `<head$1><style>${fontCss}</style><style>${snap.css}</style><style>html,body{scrollbar-width:none} ::-webkit-scrollbar{display:none} *{animation:none !important;transition:none !important}</style>`);
  }
  // 스냅숏 안의 iframe(스크립트로 그리는 첫 화면 등)을 정적 스냅숏으로 바꿔 채운다
  function fillFrame(frame, name) {
    return new Promise((resolve) => {
      frame.removeAttribute("sandbox");
      frame.addEventListener("load", async () => {
        const d = frame.contentDocument;
        await Promise.all([...d.fonts].map((f) => f.load().catch(() => null)));
        await d.fonts.ready;
        resolve(d);
      }, { once: true });
      frame.srcdoc = docHtml(name);
    });
  }

  // 부품 무대: 스냅숏의 CSS만 가져오고 몸통에는 꺼낸 부품만 둔 투명 iframe을 만든다.
  // 앱 창 없이 실제 부품(같은 DOM · 같은 CSS)을 깨끗한 바탕 위에 띄울 때 쓴다.
  function component(host, name, bodyHtml, opts = {}) {
    const snap = window.SNAPS[name];
    const htmlAttrs = (snap.html.match(/<html([^>]*)>/) || ["", ""])[1];
    const fontCss = `@font-face{font-family:"Pretendard Variable";src:url("${FONT_URL}") format("woff2");font-weight:45 920;font-display:block}`;
    const doc = `<!doctype html><html${htmlAttrs}><head><style>${fontCss}</style><style>${snap.css}</style><style>
      html,body{margin:0;padding:0;background:transparent !important;overflow:hidden}
      *{animation:none !important;transition:none !important;caret-color:transparent !important;content-visibility:visible !important}
      ${opts.css || ""}</style></head><body>${bodyHtml}</body></html>`;
    const frame = document.createElement("iframe");
    frame.className = "comp-frame";
    frame.setAttribute("scrolling", "no");
    frame.style.cssText = `width:${opts.width || 600}px;height:${opts.height || 600}px;border:0;display:block;background:transparent;color-scheme:light;`;
    frame.setAttribute("allowtransparency", "true");
    frame.srcdoc = doc;
    host.appendChild(frame);
    return new Promise((resolve) => {
      frame.addEventListener("load", async () => {
        const d = frame.contentDocument;
        await Promise.all([...d.fonts].map((f) => f.load().catch(() => null)));
        await d.fonts.ready;
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        resolve({ frame, doc: d, win: frame.contentWindow, $: (s) => d.querySelector(s), $$: (s) => [...d.querySelectorAll(s)] });
      }, { once: true });
    });
  }
  // 스냅숏에서 선택자에 맞는 i번째 요소의 HTML
  function partHtml(name, selector, i = 0) {
    const doc = new DOMParser().parseFromString(window.SNAPS[name].html, "text/html");
    const el = doc.querySelectorAll(selector)[i];
    if (!el) throw new Error(`${name}: ${selector}[${i}] 없음`);
    return el.outerHTML;
  }

  window.Snap = { mount, docHtml, fillFrame, component, partHtml };
})();
