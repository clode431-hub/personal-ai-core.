#!/usr/bin/env node
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import http from "node:http";
import pg from "pg";

const { Pool } = pg;
const port = Number(process.env.CCN_PORT || 8787);
const databaseUrl = process.env.DATABASE_URL;
const enrollmentSecret = process.env.CCN_ENROLLMENT_SECRET || "";
const adminSecret = process.env.CCN_ADMIN_SECRET || "";
const termsVersion = process.env.CCN_TERMS_VERSION || "ccn-terms-v1";
const maxBodyBytes = 300 * 1024;
const allowedKinds = new Set(["dataset-shard","synthetic-example","unit-test","benchmark","model-evaluation"]);
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
if (enrollmentSecret.length < 32 || adminSecret.length < 32) throw new Error("CCN_ENROLLMENT_SECRET and CCN_ADMIN_SECRET must each contain at least 32 characters.");
const pool = new Pool({ connectionString: databaseUrl, max: 10, ssl: process.env.PGSSLMODE === "require" ? { rejectUnauthorized: true } : undefined });
const hash = (value) => createHash("sha256").update(value).digest("hex");
function secretEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function send(res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, { "content-type":"application/json; charset=utf-8", "content-length":Buffer.byteLength(body), "cache-control":"no-store", "x-content-type-options":"nosniff" });
  res.end(body);
}
async function readJson(req) {
  const chunks=[]; let size=0;
  for await (const chunk of req) { size += chunk.length; if (size > maxBodyBytes) throw Object.assign(new Error("Request too large"),{status:413}); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); } catch { throw Object.assign(new Error("Invalid JSON"),{status:400}); }
}
function bearer(req) { const m = /^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(req.headers.authorization || ""); return m?.[1] || null; }
async function participant(req) {
  const token=bearer(req); if (!token) return null;
  const { rows }=await pool.query("SELECT id, consent_enabled, terms_version FROM ccn_participants WHERE token_hash=$1 AND revoked_at IS NULL",[hash(token)]);
  return rows[0] || null;
}
function validSnapshot(s) {
  return s && typeof s === "object" && Number.isFinite(s.cpuUsagePercent) && s.cpuUsagePercent >= 0 && s.cpuUsagePercent <= 100 &&
    Number.isInteger(s.memoryAvailableMb) && s.memoryAvailableMb >= 0 && typeof s.foregroundActive === "boolean" &&
    typeof s.gpuAvailable === "boolean" && typeof s.platform === "string" && s.platform.length <= 40;
}
const rateBuckets = new Map();
const rateWindowMs = 60_000;
const rateLimit = 120;
function rateLimitExceeded(req, now = Date.now()) {
  const key = req.socket.remoteAddress || "unknown";
  let bucket = rateBuckets.get(key);
  if (!bucket || now - bucket.startedAt >= rateWindowMs) {
    bucket = { startedAt: now, count: 0 };
    rateBuckets.set(key, bucket);
  }
  bucket.count += 1;
  if (rateBuckets.size > 10_000) {
    for (const [address, item] of rateBuckets) {
      if (now - item.startedAt >= rateWindowMs) rateBuckets.delete(address);
    }
  }
  return bucket.count > rateLimit;
}
const server=http.createServer(async(req,res)=>{
  try {
    if (rateLimitExceeded(req)) {
      res.setHeader("retry-after", "60");
      return send(res, 429, { error: "Rate limit exceeded" });
    }
    const url=new URL(req.url,"http://localhost");
    if (req.method==="GET" && url.pathname==="/health") return send(res,200,{ok:true,service:"personal-ai-core-ccn",version:"0.1.0"});
    if (req.method==="POST" && url.pathname==="/ccn/v1/participants/register") {
      const body=await readJson(req);
      if (!secretEqual(body.enrollmentKey,enrollmentSecret)) return send(res,403,{error:"Invalid enrollment key"});
      if (body.enabled !== true || body.termsVersion !== termsVersion) return send(res,400,{error:"Explicit opt-in and current terms acceptance are required"});
      if (!["desktop","laptop","mobile","server"].includes(body.deviceKind)) return send(res,400,{error:"Invalid deviceKind"});
      const id="ccn_"+randomUUID().replaceAll("-","");
      const token=randomBytes(32).toString("base64url");
      await pool.query("INSERT INTO ccn_participants(id,token_hash,device_kind,label,consent_enabled,terms_version) VALUES($1,$2,$3,$4,true,$5)",
        [id,hash(token),body.deviceKind,String(body.label||"").slice(0,100),termsVersion]);
      return send(res,201,{participantId:id,workerToken:token,termsVersion});
    }
    if (req.method==="POST" && url.pathname==="/ccn/v1/admin/tasks") {
      if (!secretEqual(req.headers["x-ccn-admin-secret"],adminSecret)) return send(res,403,{error:"Forbidden"});
      const body=await readJson(req);
      if (!allowedKinds.has(body.kind) || !body.payload || typeof body.payload!=="object" || Array.isArray(body.payload)) return send(res,400,{error:"Unsupported task or invalid payload"});
      const maxRuntimeSeconds=Number(body.maxRuntimeSeconds||30);
      const ttlSeconds=Number(body.ttlSeconds||900);
      if (!Number.isInteger(maxRuntimeSeconds)||maxRuntimeSeconds<1||maxRuntimeSeconds>30||!Number.isInteger(ttlSeconds)||ttlSeconds<30||ttlSeconds>86400) return send(res,400,{error:"Invalid task limits"});
      const payloadText=JSON.stringify(body.payload);
      if (Buffer.byteLength(payloadText)>256*1024) return send(res,413,{error:"Payload too large"});
      const id="task_"+randomUUID().replaceAll("-","");
      const digest=hash(payloadText);
      await pool.query("INSERT INTO ccn_tasks(id,kind,payload_text,payload_sha256,max_runtime_seconds,expires_at) VALUES($1,$2,$3,$4,$5,now()+($6 * interval '1 second'))",
        [id,body.kind,payloadText,digest,maxRuntimeSeconds,ttlSeconds]);
      return send(res,201,{taskId:id,payloadSha256:digest});
    }
    if (req.method==="GET" && url.pathname.startsWith("/ccn/v1/tasks/") && url.pathname.endsWith("/payload")) {
      const p=await participant(req); if (!p?.consent_enabled) return send(res,401,{error:"Unauthorized or consent revoked"});
      const id=decodeURIComponent(url.pathname.split("/")[4]||"");
      const {rows}=await pool.query("SELECT t.payload_text FROM ccn_tasks t JOIN ccn_leases l ON l.task_id=t.id WHERE t.id=$1 AND l.participant_id=$2 AND l.expires_at>now() AND l.consumed_at IS NULL AND t.status='leased'",[id,p.id]);
      if (!rows[0]) return send(res,404,{error:"Payload unavailable"});
      res.writeHead(200,{"content-type":"application/json; charset=utf-8","cache-control":"no-store"}); return res.end(rows[0].payload_text);
    }
    const p=await participant(req);
    if (!p) return send(res,401,{error:"Unauthorized"});
    if (req.method==="POST" && url.pathname==="/ccn/v1/participants/me/revoke") {
      await pool.query("UPDATE ccn_participants SET consent_enabled=false,revoked_at=now() WHERE id=$1",[p.id]);
      await pool.query("UPDATE ccn_tasks SET status='queued' WHERE id IN (SELECT task_id FROM ccn_leases WHERE participant_id=$1 AND consumed_at IS NULL) AND status='leased'",[p.id]);
      await pool.query("DELETE FROM ccn_leases WHERE participant_id=$1 AND consumed_at IS NULL",[p.id]);
      return send(res,200,{ok:true,consentEnabled:false});
    }
    if (req.method==="POST" && url.pathname==="/ccn/v1/workers/heartbeat") {
      const body=await readJson(req);
      if (body.participantId!==p.id || !p.consent_enabled || !validSnapshot(body.snapshot)) return send(res,403,{error:"Consent or snapshot invalid"});
      await pool.query("UPDATE ccn_participants SET last_seen_at=now(),last_snapshot=$2::jsonb WHERE id=$1 AND consent_enabled=true",[p.id,JSON.stringify(body.snapshot)]);
      return send(res,200,{ok:true});
    }
    if (req.method==="POST" && url.pathname==="/ccn/v1/tasks/lease") {
      const body=await readJson(req);
      if (body.participantId!==p.id || !p.consent_enabled || !validSnapshot(body.snapshot) || !Array.isArray(body.capabilities)) return send(res,403,{error:"Consent or worker state invalid"});
      if (body.snapshot.cpuUsagePercent>80 || body.snapshot.memoryAvailableMb<512 || body.snapshot.foregroundActive!==true) return send(res,200,{task:null,lease:null});
      const caps=body.capabilities.filter(k=>allowedKinds.has(k));
      if (!caps.length) return send(res,200,{task:null,lease:null});
      const client=await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("DELETE FROM ccn_leases WHERE expires_at<=now() OR consumed_at IS NOT NULL");
        await client.query("UPDATE ccn_tasks SET status='queued' WHERE status='leased' AND id NOT IN (SELECT task_id FROM ccn_leases) AND expires_at>now()");
        const {rows}=await client.query("SELECT id,kind,payload_sha256,max_runtime_seconds,expires_at FROM ccn_tasks WHERE status='queued' AND expires_at>now() AND kind=ANY($1::text[]) AND EXISTS (SELECT 1 FROM ccn_participants cp WHERE cp.id=$2 AND cp.consent_enabled=true AND cp.revoked_at IS NULL) ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1",[caps,p.id]);
        if (!rows[0]) { await client.query("COMMIT"); return send(res,200,{task:null,lease:null}); }
        const task=rows[0]; const leaseToken=randomBytes(32).toString("base64url");
        const leaseExpires=new Date(Math.min(Date.now()+30000,Date.parse(task.expires_at))).toISOString();
        await client.query("UPDATE ccn_tasks SET status='leased' WHERE id=$1",[task.id]);
        await client.query("INSERT INTO ccn_leases(task_id,participant_id,lease_token_hash,expires_at) VALUES($1,$2,$3,$4)",[task.id,p.id,hash(leaseToken),leaseExpires]);
        await client.query("COMMIT");
        return send(res,200,{task:{id:task.id,kind:task.kind,payloadUrl:`/ccn/v1/tasks/${encodeURIComponent(task.id)}/payload`,payloadSha256:task.payload_sha256,expiresAt:task.expires_at},lease:{taskId:task.id,participantId:p.id,leaseToken,expiresAt:leaseExpires,maxRuntimeSeconds:task.max_runtime_seconds}});
      } catch(e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
    }
    const resultMatch=/^\/ccn\/v1\/tasks\/([^/]+)\/result$/.exec(url.pathname);
    if (req.method==="POST" && resultMatch) {
      const body=await readJson(req); const taskId=decodeURIComponent(resultMatch[1]);
      if (body.participantId!==p.id || typeof body.leaseToken!=="string" || !body.result || typeof body.result!=="object" || Array.isArray(body.result)) return send(res,400,{error:"Invalid result"});
      const resultText=JSON.stringify(body.result);
      if (Buffer.byteLength(resultText)>64*1024 || body.resultSha256!==hash(resultText)) return send(res,400,{error:"Result size or digest invalid"});
      const client=await pool.connect();
      try {
        await client.query("BEGIN");
        const {rows}=await client.query("SELECT l.task_id FROM ccn_leases l JOIN ccn_tasks t ON t.id=l.task_id WHERE l.task_id=$1 AND l.participant_id=$2 AND l.lease_token_hash=$3 AND l.expires_at>now() AND l.consumed_at IS NULL AND t.status='leased' AND t.expires_at>now() AND EXISTS (SELECT 1 FROM ccn_participants cp WHERE cp.id=$2 AND cp.consent_enabled=true AND cp.revoked_at IS NULL) FOR UPDATE",[taskId,p.id,hash(body.leaseToken)]);
        if (!rows[0] || !p.consent_enabled) { await client.query("ROLLBACK"); return send(res,403,{error:"Lease invalid, expired, or consent revoked"}); }
        await client.query("INSERT INTO ccn_results(task_id,participant_id,result,result_sha256) VALUES($1,$2,$3::jsonb,$4)",[taskId,p.id,resultText,body.resultSha256]);
        await client.query("UPDATE ccn_leases SET consumed_at=now() WHERE task_id=$1",[taskId]);
        await client.query("UPDATE ccn_tasks SET status='completed' WHERE id=$1",[taskId]);
        await client.query("COMMIT"); return send(res,200,{ok:true,taskId});
      } catch(e) { await client.query("ROLLBACK"); throw e; } finally { client.release(); }
    }
    return send(res,404,{error:"Not found"});
  } catch(error) {
    console.error("[ccn]",error?.message||error);
    return send(res,error.status||500,{error:error.status?error.message:"Internal server error"});
  }
});
server.listen(port,"0.0.0.0",()=>console.log(`CCN coordinator listening on :${port}`));
for (const signal of ["SIGINT","SIGTERM"]) process.on(signal,()=>server.close(async()=>{await pool.end();process.exit(0);}));
