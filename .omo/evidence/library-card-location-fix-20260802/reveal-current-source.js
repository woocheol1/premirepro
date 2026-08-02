"use strict";

const fs = require("node:fs");
const path = require("node:path");
const childProcess = require("node:child_process");

const target = process.argv[2];
const source = fs.readFileSync("client/index.js", "utf8");
const start = source.indexOf("  function revealPathInExplorer");
const end = source.indexOf("\n  function requireAudioAnalyzer", start);

if (!target || start < 0 || end < 0) {
  throw new Error("revealPathInExplorer source or target path is missing");
}

const functionSource = source.slice(start, end);
const reveal = new Function(
  "node",
  "process",
  "errorMessage",
  functionSource + "; return revealPathInExplorer;"
)({ available: true, childProcess, path }, process, (error) => String(error && error.message || error));

reveal(target, (message, isError) => {
  process.stdout.write(JSON.stringify({
    message,
    isError: Boolean(isError),
    source: "client/index.js:revealPathInExplorer",
    target
  }));
});
