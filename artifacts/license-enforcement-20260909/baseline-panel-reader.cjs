"use strict";
// Read-only baseline comparison: test code stays current; tracked surface files read from HEAD.
const fs = require("node:fs");
const path = require("node:path");
const cp = require("node:child_process");
const repo = path.resolve(__dirname, "..", "..");
const snapshots = new Map();
for (const file of ["client/index.js", "client/index.html", "client/styles.css", "host/index.jsx"]) {
  snapshots.set(path.join(repo, file).toLowerCase(), cp.execFileSync("git", ["show", "HEAD:" + file], { cwd: repo, maxBuffer: 20 * 1024 * 1024 }));
}
const read = fs.readFileSync;
fs.readFileSync = function (file, options) {
  const snapshot = typeof file === "string" && snapshots.get(path.resolve(file).toLowerCase());
  if (!snapshot) return read.call(fs, file, options);
  const encoding = typeof options === "string" ? options : options && options.encoding;
  return encoding ? snapshot.toString(encoding) : Buffer.from(snapshot);
};
