"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {loadLicenseConfig} = require("../bridge/license/license-config");
const {createLicenseManager} = require("../bridge/license/license-manager");
const {createMemoryLicenseStore} = require("../bridge/license/license-store");
const {LicenseNetworkError} = require("../bridge/license/license-errors");
const DAY = 86400000;
test("startup verifies once and tasks never refresh automatically, including after 24 hours", async () => {
  let now = Date.parse("2026-09-09T00:00:00Z");
  let requests = 0;
  const session = {sessionToken:"test-token",deviceId:"pc",deviceName:"Test PC",expiresAt:null,
    offlineGraceEndsAt:new Date(now+3*DAY).toISOString(),lastVerifiedAt:new Date(now).toISOString(),lastObservedAt:new Date(now).toISOString()};
  const backend = {configured:true,verify:async()=>{requests++; return {valid:true,deviceId:"pc",expiresAt:null,offlineGraceEndsAt:new Date(now+3*DAY).toISOString()};}};
  const manager = createLicenseManager({config:loadLicenseConfig({}),backend,store:createMemoryLicenseStore({deviceHash:"a".repeat(64),session}),clock:()=>now});
  await manager.verify();
  for (const delta of [60000,300000,3600000,DAY-1]) {
    now=Date.parse("2026-09-09T00:00:00Z")+delta;
    await manager.assertAllowed();
  }
  assert.equal(requests,1);
  now++;
  await manager.assertAllowed();
  assert.equal(requests,1);
  backend.verify=async()=>{requests++;throw new LicenseNetworkError();};
  now+=DAY;
  assert.equal((await manager.verify()).state,"ACTIVE_OFFLINE");
  const checkpoint=requests;
  await manager.assertAllowed();
  assert.equal(requests,checkpoint);
  now+=2*DAY;
  await assert.rejects(manager.assertAllowed(),error=>error.license.state==="OFFLINE_EXPIRED");
});
test("panel verifies only on startup without a timer or focus and visibility polling", async () => {
  const requests=[],listeners={},timers=[];
  const root={
    document:{readyState:"complete",hidden:false,getElementById:()=>null,addEventListener:(name,fn)=>{listeners[name]=fn;}},
    addEventListener:(name,fn)=>{listeners[name]=fn;},
    setInterval:(fn,delay)=>{timers.push({fn,delay});},
    TFAgentLicenseBridge:{request:async(route)=>{requests.push(route);return {status:{state:"ACTIVE_ONLINE",allowed:true}};}},
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,"../client/license-settings.js"),"utf8"),{window:root});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(requests.filter(r=>r==="/api/license/verify").length,1);
  assert.equal(timers.length,0);
  assert.equal(listeners.focus,undefined);
  assert.equal(listeners.visibilitychange,undefined);
  assert.equal(listeners.online,undefined);
});
