"use strict";
const fs = require("node:fs"), os = require("node:os"), path = require("node:path"), vm = require("node:vm"), net = require("node:net");
const installed = path.join(process.env.APPDATA, "Adobe", "CEP", "extensions", "com.dnal.premiereagent");
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "tf-installed-license-probe-"));
const watchdog = setTimeout(() => { console.error("Probe timed out"); process.exit(1); }, 25000);
(async () => {
  const port = await new Promise((resolve, reject) => { const server=net.createServer(); server.on("error",reject); server.listen(0,"127.0.0.1",()=>{const port=server.address().port;server.close(()=>resolve(port));}); });
  process.env.APPDATA = profile;
  process.env.PREMIERE_AGENT_PORT = String(port);
  const window = { document: { location: { pathname: "/" + path.join(installed,"client","index.html").split(path.sep).join("/") } } };
  const context = vm.createContext({ window, require, process, Buffer, setTimeout, clearTimeout, console });
  vm.runInContext(fs.readFileSync(path.join(installed,"client","license-bridge-client.js"),"utf8"), context);
  try {
    const result = await window.TFAgentLicenseBridge.request("/api/license/status", { method: "GET" });
    const health = await window.TFAgentLicenseBridge.request("/api/health", { method: "GET" });
    const report = { ok: result.ok, state: result.status.state, allowed: result.status.allowed, protocol: health.licenseProtocolVersion, installedEntry: health.extensionRoot === installed, isolatedProfile: true };
    console.log(JSON.stringify(report));
    if (report.ok !== true || report.state !== "UNLINKED" || report.allowed !== false || report.protocol !== 1 || !report.installedEntry) throw new Error("Installed license client did not become ready");
    clearTimeout(watchdog); process.exit(0);
  } catch (error) {
    console.log(JSON.stringify({ ok: false, error: error.code || error.name, isolatedProfile: true }));
    clearTimeout(watchdog); process.exit(1);
  }
})().catch(error=>{console.error(error.code||error.name);process.exit(1);});
