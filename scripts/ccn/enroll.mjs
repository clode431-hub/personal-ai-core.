#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { writeFile, chmod } from "node:fs/promises";
import { resolve } from "node:path";

const rl=createInterface({input:stdin,output:stdout});
const ask=(q)=>rl.question(q);
try {
  console.log("\nPERSONAL AI CORE — CCN Companion enrollment");
  console.log("This device will connect to a CCN coordinator and may run bounded CPU tasks.");
  console.log("Current prototype: GPU disabled; worker checks CPU and free memory before requesting work.");
  console.log("Important: the current worker does not yet enforce a strict 5% CPU ceiling or 256 MiB process limit.");
  const accepted=(await ask("\nDo you explicitly agree to participate under these prototype conditions? Type YES: ")).trim();
  if (accepted!=="YES") throw new Error("Enrollment cancelled; no participant was registered.");
  const coordinator=(await ask("Coordinator HTTPS URL: ")).trim().replace(/\/$/,"");
  const base=new URL(coordinator);
  if (base.protocol!=="https:") throw new Error("Coordinator URL must use HTTPS.");
  const enrollmentKey=(await ask("One-time enrollment key: ")).trim();
  const deviceKind=(await ask("Device type (desktop/laptop/mobile/server): ")).trim();
  if (!["desktop","laptop","mobile","server"].includes(deviceKind)) throw new Error("Unsupported device type.");
  const label=(await ask("Device label (optional): ")).trim().slice(0,100);
  const termsVersion=process.env.CCN_TERMS_VERSION||"ccn-terms-v1";
  const response=await fetch(new URL("/ccn/v1/participants/register",base),{
    method:"POST",headers:{"content-type":"application/json","accept":"application/json"},
    body:JSON.stringify({enrollmentKey,deviceKind,label,enabled:true,termsVersion}),
    signal:AbortSignal.timeout(15000)
  });
  const result=await response.json().catch(()=>({}));
  if (!response.ok) throw new Error(result.error||`Registration failed: HTTP ${response.status}`);
  const configPath=resolve(process.env.CCN_CONSENT_FILE||"./ccn-consent.json");
  await writeFile(configPath,JSON.stringify({participantId:result.participantId,enabled:true,acceptedTermsVersion:result.termsVersion},null,2)+"\n",{mode:0o600,flag:"wx"});
  await chmod(configPath,0o600);
  console.log("\nRegistration successful.");
  console.log("Participant ID:",result.participantId);
  console.log("Worker token (shown once; store in your OS secret manager):");
  console.log(result.workerToken);
  console.log("\nSave the token as CCN_WORKER_TOKEN and set CCN_COORDINATOR_URL and CCN_PARTICIPANT_ID.");
  console.log("Then start with: npm run ccn:worker");
  console.log("To stop locally, set enabled:false in",configPath);
  console.log("To revoke server-side, POST /ccn/v1/participants/me/revoke with this worker token.");
} finally {
  rl.close();
}
