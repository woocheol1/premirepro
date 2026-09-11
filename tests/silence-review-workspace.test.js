"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require(path.join(process.env.GSTACK_SKILLS_ROOT || path.join(require("node:os").homedir(), ".agents/skills"), "gstack/node_modules/playwright"));
const root = path.resolve(__dirname, "..");

test("fullscreen keeps live silence controls, bounds the list, and restores accessible focus", async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const width of [375, 768, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      const html = fs.readFileSync(path.join(root, "client/index.html"), "utf8");
      const review = html.slice(html.indexOf('<section id="silenceReviewBlock"'), html.indexOf('\n                </div>', html.indexOf('<section id="silenceReviewBlock"')));
      const dockStart = html.indexOf('<div id="silenceActions"');
      const dock = html.slice(dockStart, html.indexOf('\n            </div>', dockStart));
      await page.setContent('<main id="background"><button id="opener">전체화면</button>' + review + dock + '<button id="after">끝</button></main><aside id="previouslyHidden" aria-hidden="false" inert="saved"></aside>');
      await page.addStyleTag({ path: path.join(root, "client/styles.css") });
      await page.addStyleTag({ path: path.join(root, "client/silence-review-workspace.css") });
      await page.addScriptTag({ path: path.join(root, "client/silence-review-workspace.js") });
      await page.evaluate(() => {
        const review = document.getElementById("silenceReviewBlock"), dock = document.getElementById("silenceActions"), button = document.getElementById("opener");
        review.classList.remove("silence-review-collapsed"); review.classList.add("has-ranges");
        const list = document.getElementById("silenceRangeList"); list.classList.remove("empty");
        document.getElementById("silenceRangeKeep").hidden = false;
        list.innerHTML = Array.from({ length: 40 }, (_, i) => '<div class="silence-row silence-range-row" tabindex="0"><input type="checkbox" aria-label="유지 ' + i + '"><div class="silence-row-main"><strong>3:02.3 - 3:04.2</strong><span>1.9초</span><div class="silence-row-context"><span>앞 서로 다른 자막을 확인합니다</span><span>뒤 이어지는 자막입니다</span></div></div><span>제거</span></div>').join("");
        window.originalReview = review; window.originalDock = dock; window.applied = 0;
        document.getElementById("applySilenceButton").addEventListener("click", () => window.applied++);
        window.workspace = TFAgentSilenceReviewWorkspace.create({reviewBlock:review,commandDock:dock,openButton:button,document});
        button.addEventListener("click", () => workspace.open());
      });
      await page.locator("#opener").click();
      await page.locator("#silenceRangeList input").first().check();
      await page.locator("#applySilenceButton").click();
      assert.deepEqual(await page.evaluate(() => ({same:document.getElementById("silenceReviewBlock") === originalReview && document.getElementById("silenceActions") === originalDock,applied,open:workspace.isOpen(),inert:document.getElementById("background").hasAttribute("inert")})), {same:true,applied:1,open:true,inert:true});
      const geometry = await page.evaluate(() => {
        const list=document.getElementById("silenceRangeList"), rect=list.getBoundingClientRect(), dock=document.getElementById("silenceActions").getBoundingClientRect();
        return {scrolls:list.scrollHeight > list.clientHeight, listBottom:rect.bottom,dockTop:dock.top,dockBottom:dock.bottom, width:document.documentElement.scrollWidth};
      });
      assert.ok(geometry.scrolls, `${width}: list must scroll`);
      assert.ok(geometry.listBottom <= geometry.dockTop, `${width}: list must not overlap dock`);
      assert.ok(geometry.dockBottom <= 800 && geometry.width <= width, `${width}: viewport bounds`);
      await page.locator("#closeSilenceReviewFullscreenButton").focus();
      await page.keyboard.press("Shift+Tab");
      assert.equal(await page.evaluate(() => document.activeElement.id), "applySilenceButton");
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.id), "closeSilenceReviewFullscreenButton");
      await page.evaluate(() => {document.getElementById("silenceRangeList").scrollTop=100;});
      await page.keyboard.press("Escape");
      assert.deepEqual(await page.evaluate(() => ({open:workspace.isOpen(),checked:document.querySelector("#silenceRangeList input").checked,parent:originalReview.parentNode.id,dockParent:originalDock.parentNode.id,focus:document.activeElement.id,inert:document.getElementById("background").hasAttribute("inert"),prior:[document.getElementById("previouslyHidden").getAttribute("aria-hidden"),document.getElementById("previouslyHidden").getAttribute("inert")]})), {open:false,checked:true,parent:"background",dockParent:"background",focus:"opener",inert:false,prior:["false","saved"]});
      await page.locator("#opener").click();
      await page.evaluate(() => window.dispatchEvent(new Event("tf-agent:license-required")));
      assert.equal(await page.evaluate(() => workspace.isOpen()), false);
      await page.evaluate(() => workspace.destroy());
      assert.equal(await page.locator("#silenceReviewFullscreen").count(), 0);
      await page.close();
    }
  } finally { await browser.close(); }
});
