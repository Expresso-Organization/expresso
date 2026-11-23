// 사용: node make-sessions.mjs — 계정 세션을 DB에 만들고 토큰을 .session-<짧은이름> 파일에만 둔다(출력하지 않는다).
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
// 사용: node make-sessions2.mjs — 두 번째 영상 계정(디자이너 · 마케터 · 기획자)의 세션.
const accounts = { designer: "dummy-designer", marketer: "dummy-marketer", planner: "dummy-planner" };
const mongo = (js) => execFileSync("docker", ["exec", "-i", "expresso-local-mongodb-1", "mongosh", "--quiet", "--port", "57017", "-u", "admin", "-p", "expresso-admin", "--authenticationDatabase", "admin", "expresso_showcase", "--eval", js]).toString();
for (const [short, local] of Object.entries(accounts)) {
  const token = `exps_${randomBytes(32).toString("base64url")}`;
  const hash = createHash("sha256").update(token, "utf8").digest("hex");
  const now = Date.now(), day = 86400000;
  const doc = { _id: randomUUID(), tokenHash: hash, expiresAt: new Date(now + 30 * day), absoluteExpiresAt: new Date(now + 60 * day), idleTtlMs: 30 * day, revokedAt: null, createdAt: new Date(now) };
  const js = `const u=db.users.findOne({email:"${local}@expresso.test"}); const d=${JSON.stringify(doc)}; d.expiresAt=new Date(d.expiresAt); d.absoluteExpiresAt=new Date(d.absoluteExpiresAt); d.createdAt=new Date(d.createdAt); d.userId=u._id; db.identity_sessions.insertOne(d); print(u.displayName)`;
  const name = mongo(js).trim();
  fs.writeFileSync(path.join(import.meta.dirname, `.session-${short}`), token + "\n", { mode: 0o600 });
  console.log(short, name, "세션 생성");
}
