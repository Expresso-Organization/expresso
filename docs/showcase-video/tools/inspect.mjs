// 사용: node tools/inspect.mjs <스냅숏> <높이|0> <js 파일>  — 스냅숏을 띄운 뒤 S(마운트 결과)를 받는 함수 본문을 돌려 JSON으로 출력
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path";
const require = createRequire(path.resolve(import.meta.dirname, "../../../services/web/package.json"));
const { chromium } = require("@playwright/test");
const [name, h, file] = process.argv.slice(2);
const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
await p.goto("file://" + path.resolve(import.meta.dirname, "inspect.html") + `?name=${name}` + (+h ? `&h=${h}` : ""));
await p.waitForFunction(() => window.READY, null, { timeout: 30000 });
const body = fs.readFileSync(file, "utf8");
console.log(JSON.stringify(await p.evaluate(new Function("return (async()=>{const S=window.S;" + body + "})()")), null, 1));
await b.close();
