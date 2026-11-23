// 제품 화면을 정적 스냅숏으로 뜬다.
//
// 장면 파일은 file://로 열리고 렌더러가 프레임마다 시간을 옮겨 찍는다. 동영상을 녹화하면
// 확대할 때 글자가 흐려지고 메시지 하나만 움직일 수 없으므로, 화면의 DOM과 CSS를 그대로
// 떠서 장면 안 iframe(srcdoc)에 다시 그린다. 글꼴 · 이미지 · 아이콘 글꼴은 data URI로
// 넣어 서버 없이 그려지게 한다. Pretendard는 용량이 커서 장면 쪽의 로컬 파일을 쓴다.
//
// 사용: node capture/snap.mjs <이름> <경로> [--wait <ms>] [--width 1440] [--height 900]
//        [--session <짧은이름|파일>] [--script <파일>]   페이지를 연 뒤 스냅숏 전에 실행할 동작(Playwright page를 받는 모듈)
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const require = createRequire(import.meta.url);
const { chromium } = require(path.resolve(import.meta.dirname, "../../../services/web/node_modules/@playwright/test"));

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 ? args[i + 1] : d;
};
const [name, route] = args;
if (!name || !route) {
  console.error("사용: node capture/snap.mjs <이름> <경로>");
  process.exit(1);
}
const BASE = process.env.SNAP_BASE ?? "http://showcase.localhost:3311";
const width = Number(opt("width", 1440));
const height = Number(opt("height", 900));
const wait = Number(opt("wait", 1500));
const script = opt("script");
// --session <짧은이름 | 파일 경로>. 없으면 기존대로 .session-garyeong
const sessionOpt = opt("session", "garyeong");
const sessionFile = fs.existsSync(sessionOpt) ? sessionOpt : path.join(import.meta.dirname, `.session-${sessionOpt}`);
const session = fs.readFileSync(sessionFile, "utf8").trim();

const outDir = path.join(import.meta.dirname, "snaps");
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--font-render-hinting=none"] });
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 2,
  colorScheme: "light",
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
});
const host = new URL(BASE).hostname;
await context.addCookies([{ name: "ex_session", value: session, domain: host, path: "/", httpOnly: true }]);
const page = await context.newPage();
await page.goto(BASE + route, { waitUntil: "networkidle" });
if (script) {
  const mod = await import(path.resolve(script));
  await mod.default(page);
}
await page.waitForTimeout(wait);

// 개발 서버 표시(Next dev 배지)를 지운다 — 제품 화면이 아니다.
await page.evaluate(() => document.querySelectorAll("nextjs-portal").forEach((n) => n.remove()));
await page.screenshot({ path: path.join(outDir, `${name}.png`) });

// ── 페이지 안: 스타일시트 목록, DOM 복제, 스크롤 위치, 입력 값, 캔버스 ──
const dump = await page.evaluate(() => {
  const sheets = [];
  for (const s of document.styleSheets) {
    let text = null;
    try {
      text = [...s.cssRules].map((r) => r.cssText).join("\n");
    } catch {
      text = null; // 교차 출처 — 바깥에서 받는다
    }
    sheets.push({ href: s.href, text });
  }
  // 스크롤 위치와 입력 값을 속성으로 새긴다
  let n = 0;
  for (const el of document.querySelectorAll("*")) {
    if (el.scrollTop > 0 || el.scrollLeft > 0) {
      el.setAttribute("data-snap-scroll", `${el.scrollLeft},${el.scrollTop}`);
    }
    if (el instanceof HTMLTextAreaElement) el.textContent = el.value;
    if (el instanceof HTMLInputElement) el.setAttribute("value", el.value);
    if (el instanceof HTMLCanvasElement) {
      try {
        el.setAttribute("data-snap-canvas", el.toDataURL("image/png"));
      } catch {}
    }
    n++;
  }
  const clone = document.documentElement.cloneNode(true);
  clone.querySelectorAll("script, link[rel=stylesheet], link[rel=preload], link[rel=preconnect], style, nextjs-portal, noscript").forEach((e) => e.remove());
  clone.querySelectorAll("canvas[data-snap-canvas]").forEach((c) => {
    const img = document.createElement("img");
    img.src = c.getAttribute("data-snap-canvas");
    img.setAttribute("style", c.getAttribute("style") ?? "");
    img.className = c.className;
    img.width = c.clientWidth || c.width;
    img.height = c.clientHeight || c.height;
    c.replaceWith(img);
  });
  return {
    html: clone.outerHTML,
    sheets,
    base: location.href,
    scrollY: window.scrollY,
    count: n,
  };
});

// ── 바깥: 교차 출처 시트 받기, url() 인라인 ──
const cache = new Map();
async function fetchData(url) {
  if (cache.has(url)) return cache.get(url);
  const res = await context.request.get(url);
  if (!res.ok()) {
    cache.set(url, null);
    return null;
  }
  const buf = await res.body();
  const type = (res.headers()["content-type"] ?? "application/octet-stream").split(";")[0];
  const uri = `data:${type};base64,${buf.toString("base64")}`;
  cache.set(url, uri);
  return uri;
}

async function inlineUrls(css, baseUrl) {
  const re = /url\((['"]?)([^'")]+)\1\)/g;
  const found = [...css.matchAll(re)];
  for (const m of found) {
    const raw = m[2];
    if (raw.startsWith("data:") || raw.startsWith("#")) continue;
    let abs;
    try {
      abs = new URL(raw, baseUrl).href;
    } catch {
      continue;
    }
    const data = await fetchData(abs);
    if (data) css = css.split(m[0]).join(`url("${data}")`);
  }
  return css;
}

let css = "";
for (const s of dump.sheets) {
  // Pretendard 하위 집합 CSS(수십 개 woff2)는 버리고 장면 쪽 로컬 글꼴로 대신한다.
  if (s.href && /pretendard/i.test(s.href)) continue;
  let text = s.text;
  if (text == null && s.href) {
    const res = await context.request.get(s.href);
    text = res.ok() ? await res.text() : "";
  }
  css += (await inlineUrls(text ?? "", s.href ?? dump.base)) + "\n";
}

// 이미지 src 인라인
let html = dump.html;
const imgRe = /<img\b[^>]*?\ssrc="([^"]+)"/g;
for (const m of [...html.matchAll(imgRe)]) {
  const src = m[1].replace(/&amp;/g, "&");
  if (src.startsWith("data:")) continue;
  const data = await fetchData(new URL(src, dump.base).href);
  if (data) html = html.split(`src="${m[1]}"`).join(`src="${data}"`);
}
html = html.replace(/\s(srcset|imagesrcset)="[^"]*"/g, "");

const out = {
  name,
  route,
  width,
  height,
  scrollY: dump.scrollY,
  css,
  html,
};
fs.writeFileSync(path.join(outDir, `${name}.js`), `window.SNAPS=window.SNAPS||{};window.SNAPS[${JSON.stringify(name)}]=${JSON.stringify(out)};\n`);
const kb = (fs.statSync(path.join(outDir, `${name}.js`)).size / 1024) | 0;
console.log(`${name}: ${route} → snaps/${name}.js (${kb}KB) · snaps/${name}.png`);
await browser.close();
