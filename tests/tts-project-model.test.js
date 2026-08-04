"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const projectModel = require("../client/tts-project-model.js");

test("Given a saved Premiere project, When its TTS workspace is resolved, Then files and history live beside that project", () => {
  const workspace = projectModel.resolveProjectWorkspace(
    "D:\\Work\\Client A\\edit.prproj",
    path.win32
  );

  assert.deepEqual(workspace, {
    projectPath: "D:\\Work\\Client A\\edit.prproj",
    projectDirectory: "D:\\Work\\Client A",
    outputDirectory: "D:\\Work\\Client A\\TF agent TTS",
    resultsFilePath: "D:\\Work\\Client A\\TF agent TTS\\tts-results.json"
  });
});

test("Given an unsaved project, When its TTS workspace is resolved, Then generation is blocked instead of falling back globally", () => {
  assert.throws(
    () => projectModel.resolveProjectWorkspace("", path.win32),
    /프로젝트를 먼저 저장/
  );
});
