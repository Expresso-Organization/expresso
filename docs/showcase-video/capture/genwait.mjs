// 사용: node genwait.mjs — 가장 최근 생성 작업이 끝날 때까지 기다리고 포트폴리오 ID를 낸다.
import { execSync } from "node:child_process";
const q = (js) => execSync(`docker exec expresso-local-mongodb-1 mongosh --quiet --port 57017 -u admin -p expresso-admin --authenticationDatabase admin expresso_showcase --eval '${js}'`).toString().trim();
for (let i = 0; i < 80; i++) { const r = q('const j=db.generation_jobs.find().sort({createdAt:-1}).limit(1).toArray()[0]; print(j.status+" "+j.portfolioId)'); if (!r.startsWith("running") && !r.startsWith("queued")) { console.log(r); break; } await new Promise(r => setTimeout(r, 15000)); }
