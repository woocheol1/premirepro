# Codex CLI Sidebar Indicator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Codex CLI가 핵심 실행 조건인 왼쪽 사이드 탭을 색상으로 구분하고 툴팁 최상단에 `GPT 연결 필요`를 표시한다.

**Architecture:** 기존 `.tool-nav-button`과 단일 `wireToolNavTooltips()` 구조를 유지한다. 필수 여부는 `data-codex-required="true"` 하나로 표현하고, CSS와 툴팁이 같은 속성을 읽어 시각 상태와 안내 문구가 어긋나지 않게 한다.

**Tech Stack:** CEP HTML, CSS custom properties, ES5-compatible browser JavaScript, Node.js built-in test runner

---

### Task 1: Codex 필수 탭 계약을 테스트로 고정

**Files:**
- Modify: `tests/tool-sidebar-order.test.js`

- [ ] **Step 1: 실패하는 회귀 테스트 작성**

```js
test("tool sidebar identifies only core Codex tabs and explains the requirement first", () => {
  const html = fs.readFileSync(path.join(repoRoot, "client", "index.html"), "utf8");
  const js = fs.readFileSync(path.join(repoRoot, "client", "index.js"), "utf8");
  const css = fs.readFileSync(path.join(repoRoot, "client", "styles.css"), "utf8");
  const requiredIds = Array.from(
    html.matchAll(/<button id="([^"]+)"[^>]*data-codex-required="true"[^>]*>/g),
    (match) => match[1]
  );

  assert.deepEqual(requiredIds, [
    "frameAiToolButton",
    "autoEditToolButton",
    "videoAnalysisToolButton"
  ]);
  assert.match(css, /\.tool-nav-button\[data-codex-required="true"\]/);
  assert.match(js, /button\.getAttribute\("data-codex-required"\) === "true"/);
  assert.match(js, /requirement\.className = "tool-nav-tooltip-requirement"/);
  assert.ok(
    js.indexOf('requirement.className = "tool-nav-tooltip-requirement"') <
      js.indexOf('title.className = "tool-nav-tooltip-title"'),
    "the GPT requirement must be rendered before the tab title"
  );
});
```

- [ ] **Step 2: 테스트가 기능 부재로 실패하는지 확인**

Run: `node --test tests/tool-sidebar-order.test.js`

Expected: 새 테스트가 `data-codex-required` 속성 부재로 FAIL한다.

### Task 2: 탭 상태와 툴팁 구현

**Files:**
- Modify: `DESIGN.md:30`
- Modify: `client/index.html:74-94`
- Modify: `client/i18n.js:20-35,171-186,322-337`
- Modify: `client/index.js:3229-3253`
- Modify: `client/styles.css:1-30,1685-1770`
- Test: `tests/tool-sidebar-order.test.js`

- [ ] **Step 1: 필수 탭에 단일 의미 속성 추가**

`frameAiToolButton`, `autoEditToolButton`, `videoAnalysisToolButton`의 여는 태그에만 다음 속성을 추가한다.

```html
data-codex-required="true"
```

- [ ] **Step 2: 다국어 안내 문구 추가**

각 locale의 `nav.*` 메시지 묶음에 같은 키를 추가한다.

```js
"nav.codexRequired": "GPT 연결 필요"
"nav.codexRequired": "GPT connection required"
"nav.codexRequired": "GPT接続が必要"
```

- [ ] **Step 3: 공용 툴팁 최상단에 요구사항 렌더링**

`showTooltip(button)`이 제목을 만들기 전에 의미 속성을 읽고 안내 노드를 추가한다.

```js
var codexRequired = button && button.getAttribute("data-codex-required") === "true";
var requirement;

if (codexRequired) {
  requirement = document.createElement("span");
  requirement.className = "tool-nav-tooltip-requirement";
  requirement.textContent = window.TFAgentI18n && typeof window.TFAgentI18n.translate === "function"
    ? window.TFAgentI18n.translate("nav.codexRequired")
    : "GPT 연결 필요";
  tooltip.appendChild(requirement);
}
```

- [ ] **Step 4: 기존 토큰을 확장해 색상 구분 적용**

`:root`에 Codex 탭 전용 의미 토큰을 추가하고 필수 탭 선택자와 툴팁 안내 클래스에서 재사용한다.

```css
--codex-required: var(--cyan);
--codex-required-border: rgba(86, 199, 216, 0.46);
--codex-required-surface: rgba(86, 199, 216, 0.08);

.tool-nav-button[data-codex-required="true"] {
  box-shadow: inset 3px 0 0 var(--codex-required);
}

.tool-nav-button[data-codex-required="true"]:not(.active) {
  border-color: var(--codex-required-border);
  background: var(--codex-required-surface);
}

.tool-nav-tooltip-requirement {
  display: block;
  margin-bottom: 4px;
  color: var(--codex-required);
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.02em;
}

.tool-nav-tooltip-description {
  word-break: keep-all;
  overflow-wrap: break-word;
}
```

- [ ] **Step 5: 디자인 시스템 계약 갱신**

`DESIGN.md`의 공용 사이드바 툴팁 규칙 다음에 필수 탭 세 개, 청록 의미 색상, 활성 상태 우선순위, `GPT 연결 필요` 우선 렌더링을 기록한다.

- [ ] **Step 6: 대상 테스트와 문법 검사 실행**

Run: `node --check client/index.js && node --check client/i18n.js && node --test tests/tool-sidebar-order.test.js tests/panel-regressions.test.js`

Expected: 문법 검사와 모든 대상 테스트 PASS.

- [ ] **Step 7: 구현 커밋**

```bash
git add DESIGN.md client/index.html client/i18n.js client/index.js client/styles.css tests/tool-sidebar-order.test.js
git commit -m "feat: distinguish Codex-required sidebar tabs"
```

### Task 3: 실제 화면 검증

**Files:**
- Verify: `client/index.html`
- Verify: `client/styles.css`
- Verify: `client/index.js`

- [ ] **Step 1: 브라우저에서 펼친 사이드바 확인**

Frame AI와 영상 분석에 청록 구분색이 보이고, 로컬 탭에는 같은 구분색이 없는지 확인한다. 숨겨진 자동 편집은 DOM 계약만 확인한다.

- [ ] **Step 2: 호버와 키보드 포커스 확인**

Frame AI와 영상 분석의 툴팁이 `GPT 연결 필요 → 탭 이름 → 설명` 순서인지 확인하고, 로컬 탭은 기존 `탭 이름 → 설명` 구조인지 확인한다.

- [ ] **Step 3: 접힌 사이드바와 활성 상태 확인**

접힌 상태에서도 Codex 필수 탭의 청록 인셋이 남고, 선택된 탭의 주황 활성 테두리·아이콘이 시각적 우선순위를 갖는지 확인한다.

- [ ] **Step 4: 최종 변경 검증**

Run: `git diff --check -- DESIGN.md client/index.html client/i18n.js client/index.js client/styles.css tests/tool-sidebar-order.test.js`

Expected: 출력 없이 exit code 0.
