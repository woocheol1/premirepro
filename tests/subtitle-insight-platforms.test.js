const test = require("node:test");
const assert = require("node:assert/strict");

const subtitleCodexModel = require("../client/subtitle-codex-model.js");

test("subtitle insight prompt requests platform-specific social formats from timed captions", () => {
  const prompt = subtitleCodexModel.buildSubtitleInsightPrompt([
    { index: 1, start: 0, end: 2, text: "Hook: automate captions in Premiere" },
    { index: 2, start: 8, end: 13, text: "Show the setup and repeated workflow keywords" },
    { index: 3, start: 31, end: 35, text: "Ask viewers to save the workflow" }
  ], {
    sequenceName: "Social Formats",
    sourceLabel: "active sequence captions"
  });

  assert.match(prompt, /platformOutputs/);
  assert.match(prompt, /titleCandidatesByIntent/);
  assert.match(prompt, /youtube/);
  assert.match(prompt, /shorts/);
  assert.match(prompt, /instagram/);
  assert.match(prompt, /tiktok/);
  assert.match(prompt, /first 1-2 lines/i);
  assert.match(prompt, /up to 5 focused hashtags/i);
  assert.match(prompt, /hook.*first 3 seconds/i);
  assert.match(prompt, /chapters/);
  assert.match(prompt, /captionText/);
  assert.match(prompt, /Hook: automate captions in Premiere/);
});

test("subtitle insight validation normalizes platform outputs and title intent groups", () => {
  const output = JSON.stringify({
    commonMessage: "Premiere caption automation saves edit time.",
    titleCandidatesByIntent: {
      informational: ["Premiere caption automation workflow"],
      curiosity: ["Most editors miss this caption shortcut"],
      problemSolving: ["How to cut subtitle work in half"],
      strongHook: ["Stop rebuilding captions manually"],
      searchKeyword: ["Premiere Pro caption automation tutorial"]
    },
    recommendedTitles: ["Premiere caption automation workflow"],
    descriptionSummary: "A practical workflow for turning captions into reusable publishing assets.",
    keywords: ["Premiere Pro", "captions", "automation"],
    keyPoints: ["Show setup", "Explain workflow", "Invite saves"],
    platformOutputs: {
      youtube: {
        title: "Premiere caption automation workflow",
        description: "Automate captions faster.\n\nSetup, workflow, and export steps.",
        hashtags: ["#PremierePro", "#VideoEditing"],
        cta: "Subscribe for editing workflows.",
        formatGuide: "Hook first, then summary, points, CTA, and chapters.",
        chapters: ["00:00 Hook", "00:08 Setup"]
      },
      shorts: {
        title: "Stop rebuilding captions manually",
        description: "One Premiere caption workflow to save time.",
        hashtags: ["#Shorts", "#PremierePro"],
        cta: "Save this workflow.",
        formatGuide: "Short hook with clear payoff."
      },
      instagram: {
        caption: "Save this Premiere caption workflow for your next edit.",
        hashtags: ["#PremierePro", "#VideoEditing", "#CreatorWorkflow"],
        cta: "Save and share with an editor.",
        formatGuide: "Short hook, natural caption, focused hashtags."
      },
      tiktok: {
        caption: "Premiere captions just got faster. Try this workflow.",
        hashtags: ["#PremierePro", "#VideoEditing", "#EditorTok"],
        cta: "Comment if you want the checklist.",
        formatGuide: "Fast hook, searchable caption, focused tags.",
        searchKeywords: ["premiere captions", "video editing workflow"]
      }
    }
  });

  const result = subtitleCodexModel.validateSubtitleInsightAnalysis(output);

  assert.equal(result.commonMessage, "Premiere caption automation saves edit time.");
  assert.deepEqual(result.titleCandidatesByIntent.informational, ["Premiere caption automation workflow"]);
  assert.deepEqual(result.titleCandidatesByIntent.strongHook, ["Stop rebuilding captions manually"]);
  assert.equal(result.platformOutputs.youtube.title, "Premiere caption automation workflow");
  assert.match(result.platformOutputs.youtube.description, /Automate captions faster/);
  assert.deepEqual(result.platformOutputs.youtube.chapters, ["00:00 Hook", "00:08 Setup"]);
  assert.equal(result.platformOutputs.instagram.caption, "Save this Premiere caption workflow for your next edit.");
  assert.deepEqual(result.platformOutputs.instagram.hashtags, ["#PremierePro", "#VideoEditing", "#CreatorWorkflow"]);
  assert.equal(result.platformOutputs.tiktok.caption, "Premiere captions just got faster. Try this workflow.");
  assert.deepEqual(result.platformOutputs.tiktok.searchKeywords, ["premiere captions", "video editing workflow"]);
});
