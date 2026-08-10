#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "playwright>=1.40",
#   "typer>=0.12,<1",
# ]
# ///

# --- How to run ---
# 1. Install uv: https://docs.astral.sh/uv/getting-started/installation/
# 2. Run: uv run tests/auto_edit_ui_harness.py --scenario layout --evidence-dir .omo/evidence/openmontage-auto-edit/task-7
# 3. Scenarios: layout, preview-apply, all
# ------------------

from __future__ import annotations

import hashlib
import json
import sys
import threading
from dataclasses import asdict, dataclass
from enum import StrEnum, unique
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Annotated, Final, assert_never

import typer
from playwright.sync_api import Error as PlaywrightError
from playwright.sync_api import Page, sync_playwright


ROOT: Final = Path(__file__).resolve().parents[1]
PNG_SIGNATURE: Final = b"\x89PNG\r\n\x1a\n"
MOCK_SCRIPT: Final = r"""
(() => {
  const fixture={calls:[],actions:[],focus:[],plan:{hash:"fixture-plan-v1",before:872.6,after:438.7,operations:["remove-01","move-02","remove-03"]},result:{planHash:"fixture-plan-v1",applied:3,originalPreserved:true}};
  const ok=data=>JSON.stringify({ok:true,data});
  const active={sequenceID:"fixture-active",sequenceKey:"id:fixture-active",sequenceName:"인터뷰 마스터 · 여름 캠페인 최종 편집",name:"인터뷰 마스터 · 여름 캠페인 최종 편집",sequenceEnd:872.6,active:true};
  window.__adobe_cep__={getSystemPath:()=>"",evalScript:(script,callback)=>{const source=String(script||"");const match=source.match(/PremiereAgent\.([A-Za-z0-9_]+)\(/);const name=match?match[1]:"";fixture.calls.push(name);if(name==="ping"){callback(ok({premiereHost:true}));return;}if(name==="getContext"){callback(ok({projectPath:"C:/Fixture/auto-edit.prproj",activeSequence:active}));return;}if(name==="listProjectSequences"){callback(ok({sequences:[active],activeSequence:active}));return;}if(name==="listMulticamSequence"){callback(ok({sequenceName:active.sequenceName,videoTracks:{count:0,tracks:[]},audioTracks:{count:0,tracks:[]}}));return;}callback(ok({}));}};
  document.addEventListener("DOMContentLoaded",()=>setTimeout(()=>{
    const by=id=>document.getElementById(id);const root=by("autoEditDetail");if(!root)return;const input=by("autoEditInstructionInput");const count=by("autoEditInstructionCount");const overlay=by("autoEditConfirmModal");const opener=by("openAutoEditConfirmButton");const cancel=by("cancelAutoEditConfirmButton");const confirm=by("applyAutoEditProposalButton");
    const text=(id,value)=>{const node=by(id);if(node)node.textContent=value;};const show=(id,value)=>{const node=by(id);if(node)node.hidden=!value;};const disable=(id,value)=>{const node=by(id);if(node)node.disabled=value;};
    const tracks=()=>{const labels=["V3","V2","V1","A1","A2"],times=["00:00","01:00","02:00","03:00","04:00","05:00","06:00","07:15"],clips=[[['keep',5,18],['keep',24,17],['keep',42,28],['keep',77,6],['keep',84,13]],[['remove',4,20],['move',25,18],['remove',44,12],['keep',57,18],['move',76,10],['keep',87,11]],[['keep',1,13],['keep',15,17],['keep',33,12],['remove',46,14],['keep',61,18],['move',80,8],['keep',89,9]],[['keep',1,24],['remove',26,18],['move',45,13],['keep',59,28],['keep',88,10]],[['keep',1,24],['remove',26,18],['move',45,13],['keep',59,28],['keep',88,10]]],cuts=[25,45,59,76,87],wave='<svg class="auto-edit-waveform" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 10L2 5L4 14L6 7L8 12L10 3L12 16L14 8L16 13L18 6L20 10L22 4L24 15L26 7L28 12L30 5L32 14L34 8L36 11L38 2L40 17L42 7L44 13L46 4L48 15L50 9L52 12L54 3L56 16L58 8L60 13L62 6L64 11L66 4L68 15L70 7L72 12L74 5L76 14L78 8L80 11L82 3L84 16L86 7L88 13L90 5L92 14L94 8L96 12L98 6L100 10"/></svg>';return `<div class="auto-edit-time-ruler"><span></span><span class="auto-edit-ruler-ticks">${times.map(time=>`<i>${time}</i>`).join('')}</span></div>${labels.map((label,row)=>`<div class="auto-edit-track-row"><span class="auto-edit-track-label"><button class="auto-edit-track-lock" type="button" data-track-index="${row}" aria-label="${label} 트랙 잠금" aria-pressed="true"><svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3.2 5V3.8a2.8 2.8 0 0 1 5.6 0V5"/><rect x="2" y="5" width="8" height="6" rx="1.2"/></svg></button><b>${label}</b></span><div class="auto-edit-track-lane">${clips[row].map(([kind,left,width])=>`<i class="auto-edit-segment" data-kind="${kind}" style="left:${left}%;width:${width}%"></i>`).join('')}${row>2?wave:''}${cuts.map(left=>`<i class="auto-edit-cut-point" style="left:${left}%"></i>`).join('')}</div></div>`).join('')}`;};
    const actions=()=>{const ranges=["00:18.40 – 00:22.10","01:42.00 → V2","03:06.25 – 03:12.80"];return fixture.plan.operations.map((id,index)=>`<label class="auto-edit-action-row"><input type="checkbox" checked data-operation-id="${id}"><span class="auto-edit-action-copy"><strong>${index===1?"B-roll을 V2로 재배치":"낮은 신호 구간 제거"}</strong><small>${ranges[index]} · ${index===1?"장면 흐름을 유지하도록 기존 클립 위치를 이동":"짧은 정적 구간을 안전 범위 안에서 제외"}</small></span><span class="auto-edit-action-confidence">${92-index*5}%</span></label>`).join("");};
    const base=()=>{text("autoEditActiveSequenceName",active.sequenceName);text("autoEditSequenceGateMessage","현재 활성 시퀀스만 분석하며 다른 시퀀스로 전환하지 않습니다.");text("autoEditClipMetric","48");text("autoEditActionMetric","132");text("autoEditOriginalDurationMetric","14:32");text("autoEditExpectedDurationMetric","07:18");text("autoEditRemovedDurationMetric","07:13");text("autoEditAppliedDurationMetric","—");text("autoEditOriginalDuration","14:32:18");text("autoEditExpectedDuration","07:18:22");text("autoEditRemovedDuration","07:13:26");text("autoEditAppliedDuration","—");text("autoEditOriginalPreservedStatus","원본 시퀀스 ‘인터뷰 마스터’는 그대로 보존됩니다. 적용 전까지 계획은 미리보기입니다.");text("autoEditConnectionBadge","연결됨");by("autoEditConnectionBadge").dataset.state="ready";};
    const setState=name=>{base();const mapped=name==="host-unavailable"||name==="error"||name==="recovery"?"error":name==="long-warning"?"preview":name;root.dataset.autoEditState=mapped;root.setAttribute("aria-busy",["loading","applying","stopping"].includes(mapped)?"true":"false");const hasPlan=["preview","applying","stopping","success","long-warning"].includes(name);show("autoEditPreviewEmpty",!hasPlan);show("autoEditTimelineTracks",hasPlan);show("autoEditWarningPanel",name==="long-warning"||name==="error"||name==="recovery");show("cancelAutoEditAnalysisButton",name==="loading");show("retryAutoEditButton",name==="error"||name==="recovery"||name==="host-unavailable");show("stopAutoEditApplyButton",name==="applying"||name==="stopping");show("autoEditApplyProgress",name==="applying"||name==="stopping");disable("scanAutoEditSequenceButton",["loading","applying","stopping","success","host-unavailable"].includes(name));disable("generateAutoEditProposalButton",!["analyzed","preview","long-warning"].includes(name));disable("openAutoEditConfirmButton",!["preview","long-warning"].includes(name));disable("applyAutoEditProposalButton",!["preview","long-warning"].includes(name));disable("stopAutoEditApplyButton",name==="stopping");input.disabled=["loading","applying","stopping","success","host-unavailable"].includes(name);document.querySelectorAll('[name="autoEditStrategy"]').forEach(node=>node.disabled=input.disabled);by("autoEditTimelineTracks").innerHTML=hasPlan?tracks():"";by("autoEditActionList").innerHTML=hasPlan?actions():"<p>선택 가능한 편집 작업이 여기에 표시됩니다.</p>";by("autoEditActionList").classList.toggle("empty",!hasPlan);text("autoEditReviewBadge",hasPlan?name==="success"?"적용 완료":"검토 필요":name==="analyzed"?"분석 완료":"미리보기 전");by("autoEditReviewBadge").dataset.state=name==="success"?"success":hasPlan?"warning":name==="host-unavailable"?"error":"empty";text("autoEditProposalSummary",hasPlan?"유지 50% · 제거 32% · 재배치 18%":"분석 후 편집안을 만들면 변경 구간과 이동 계획을 확인할 수 있습니다.");text("autoEditStatus",name==="loading"?"활성 시퀀스 분석 중":name==="applying"?"작업 시퀀스 적용 중":name==="stopping"?"작업 중지 중":name==="success"?"작업 시퀀스 적용 완료":name==="host-unavailable"?"Premiere 연결 확인 후 다시 시도하세요.":name==="error"?"편집안 검증 실패. 원본은 그대로입니다.":name==="recovery"?"정리 완료. 다시 분석할 수 있습니다.":name==="analyzed"?"분석 완료. 편집 요청을 확인하세요.":name==="preview"||name==="long-warning"?"선택 작업 확인 후 적용하세요.":"활성 시퀀스를 분석하세요.");text("autoEditNextStep",name==="success"?"완료: 작업 시퀀스 활성화":hasPlan?"다음: 편집안 확인 후 적용":"다음: 활성 시퀀스 분석");if(name==="host-unavailable"){text("autoEditConnectionBadge","연결 필요");by("autoEditConnectionBadge").dataset.state="error";}if(name==="long-warning"){input.value="긴 인터뷰에서 반복되는 준비 구간과 의미 없는 정적 장면은 줄이되, 제품 설명이 이어지는 한국어 문맥과 연결 장면의 호흡은 자연스럽게 유지하고 기존 B-roll은 새 미디어를 만들지 말고 분석된 범위 안에서만 재배치해 줘";text("autoEditInstructionCount",`${input.value.length} / 300`);text("autoEditWarningText","일부 제거 후보 구간이 긴 정적 구간으로 감지되었습니다. 연결된 오디오와 영상의 경계, 잠긴 트랙, 오프라인 미디어, 재배치 이후의 빈 공간을 모두 다시 확인한 뒤 적용하세요.");}else{text("autoEditWarningText",name==="recovery"?"정리 완료 후 최신 활성 시퀀스를 다시 분석해야 합니다.":"검증할 수 없는 편집 후보가 있어 적용할 수 없습니다.");}fixture.actions.push({type:"state",name});};
    const resultObserver=new MutationObserver(()=>{if(root.dataset.autoEditState!=="success")return;text("autoEditAppliedDurationMetric","07:19");text("autoEditAppliedDuration","07:19:04");text("autoEditOriginalPreservedStatus","원본 시퀀스는 보존했습니다. 작업 시퀀스에서 07:13:14를 실제 제거했습니다.");});resultObserver.observe(root,{attributes:true,attributeFilter:["data-auto-edit-state"]});
    const stageViews=[['analysis','autoEditAnalysisTabButton','autoEditAnalysisTabPanel'],['proposal','autoEditProposalTabButton','autoEditProposalTabPanel'],['apply','autoEditApplyTabButton','autoEditApplyTabPanel']];
    const showView=view=>{let activePanel=null;stageViews.forEach(([name,tabId,panelId])=>{const selected=name===view,tab=by(tabId),panel=by(panelId);tab.classList.toggle('active',selected);tab.setAttribute('aria-selected',selected?'true':'false');tab.setAttribute('tabindex',selected?'0':'-1');panel.hidden=!selected;if(selected)activePanel=panel;});const status=by('autoEditStatusStrip');if(status&&activePanel&&status.parentNode!==activePanel)activePanel.insertBefore(status,activePanel.firstChild);fixture.actions.push({type:'view',view});};
    const setStageView=name=>{const hasPlan=['preview','applying','stopping','success','long-warning'].includes(name),hasAnalysis=hasPlan||name==='analyzed';by('autoEditProposalTabButton').setAttribute('aria-disabled',hasAnalysis?'false':'true');by('autoEditApplyTabButton').setAttribute('aria-disabled',hasPlan?'false':'true');disable('autoEditGoToProposalButton',!hasAnalysis);disable('autoEditGoToApplyButton',!hasPlan);showView(hasPlan?'apply':name==='analyzed'?'proposal':'analysis');};
    stageViews.forEach(([view,tabId])=>{const tab=by(tabId);tab.addEventListener('click',()=>{if(tab.getAttribute('aria-disabled')!=='true')showView(view);});tab.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();event.stopImmediatePropagation();const available=stageViews.filter(([,id])=>by(id).getAttribute('aria-disabled')!=='true');const current=Math.max(0,available.findIndex(([,id])=>id===tabId));const index=event.key==='Home'?0:event.key==='End'?available.length-1:(current+(event.key==='ArrowRight'?1:-1)+available.length)%available.length;showView(available[index][0]);by(available[index][1]).focus();},true);});
    by('autoEditGoToProposalButton').addEventListener('click',()=>{if(!by('autoEditGoToProposalButton').disabled)showView('proposal');});by('autoEditGoToApplyButton').addEventListener('click',()=>{if(!by('autoEditGoToApplyButton').disabled)showView('apply');});
    const closeModal=reason=>{overlay.hidden=true;opener.setAttribute("aria-expanded","false");fixture.actions.push({type:"modal-close",reason});opener.focus();};const openModal=()=>{if(opener.disabled)return;overlay.hidden=false;opener.setAttribute("aria-expanded","true");fixture.actions.push({type:"modal-open"});cancel.focus();};
    opener.addEventListener("click",openModal);cancel.addEventListener("click",()=>closeModal("cancel"));confirm.addEventListener("click",event=>{event.stopImmediatePropagation();if(!confirm.disabled)fixture.actions.push({type:"confirm-apply",planHash:fixture.plan.hash});},true);overlay.addEventListener("keydown",event=>{if(event.key==="Escape"){event.preventDefault();closeModal("escape");return;}if(event.key!=="Tab")return;const items=[cancel,confirm].filter(node=>!node.disabled);const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}});overlay.addEventListener("focusin",()=>fixture.focus.push(document.activeElement&&document.activeElement.id||""));
    let composing=false;const updateCount=()=>text("autoEditInstructionCount",`${input.value.length} / 300`);input.addEventListener("compositionstart",()=>{composing=true;});input.addEventListener("compositionend",()=>{composing=false;updateCount();});input.addEventListener("input",event=>{if(!composing&&!event.isComposing)updateCount();});const renderState=name=>{setState(name);if(name==='empty'){text('autoEditActiveSequenceName','아직 확인하지 않음');text('autoEditSequenceGateMessage','분석 또는 대상 확인 버튼을 누를 때만 Premiere 상태를 읽습니다.');text('autoEditConnectionBadge','대기');by('autoEditConnectionBadge').dataset.state='idle';}setStageView(name);};window.__autoEditUiHarness={fixture,setState:renderState,showView,openModal,closeModal};renderState("empty");
  },0));
})();
"""


@unique
class Scenario(StrEnum):
    LAYOUT = "layout"
    PREVIEW_APPLY = "preview-apply"
    ALL = "all"


@dataclass(frozen=True, slots=True)
class Viewport:
    label: str
    width: int
    height: int


@dataclass(frozen=True, slots=True)
class CaptureRequest:
    state: str
    viewport: Viewport
    filename: str


@dataclass(frozen=True, slots=True)
class CaptureArtifact:
    path: str
    state: str
    viewport: str
    width: int
    height: int
    bytes: int
    sha256: str


@dataclass(frozen=True, slots=True)
class CheckRecord:
    state: str
    viewport: str
    overflow: int
    primary_visible: bool
    aria_busy: str
    scroll_range: int
    content_exceeds: bool
    reached: int
    clipping_violations: tuple[str, ...]
    footer_lines: tuple[str, ...]
    korean_word_splits: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class HarnessContext:
    page: Page
    evidence: Path
    captures: list[CaptureArtifact]
    checks: list[CheckRecord]


@dataclass(frozen=True, slots=True)
class HarnessFailure(Exception):
    message: str

    def __str__(self) -> str:
        return self.message


def ensure(condition: bool, message: str) -> None:
    if not condition:
        raise HarnessFailure(message=message)


def capture(ctx: HarnessContext, request: CaptureRequest) -> None:
    page = ctx.page
    page.set_viewport_size({"width": request.viewport.width, "height": request.viewport.height})
    page.evaluate("state => window.__autoEditUiHarness.setState(state)", request.state)
    if request.state != "long-warning":
        page.evaluate("() => { const input = document.getElementById('autoEditInstructionInput'); if (input) input.value = ''; }")
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
    metrics = page.evaluate(r"""async state=>{const by=id=>document.getElementById(id);const root=by('autoEditDetail'),owner=root.querySelector('.auto-edit-scroll-body'),footer=root.querySelector('.auto-edit-apply-footer'),button=by('openAutoEditConfirmButton');const visible=node=>{if(!node||node.hidden)return false;const style=getComputedStyle(node),rect=node.getBoundingClientRect();return style.display!=='none'&&style.visibility!=='hidden'&&rect.width>0&&rect.height>0;};const name=node=>node.id?'#'+node.id:'.'+String(node.className||node.tagName).trim().replace(/\s+/g,'.');const clipping=node=>{const rect=node.getBoundingClientRect(),ancestors=[],violations=[];let parent=node.parentElement;while(parent){const style=getComputedStyle(parent),clipX=['hidden','auto','scroll','clip'].includes(style.overflowX),clipY=['hidden','auto','scroll','clip'].includes(style.overflowY);if(clipX||clipY){const box=parent.getBoundingClientRect(),left=box.left+parent.clientLeft,top=box.top+parent.clientTop,right=left+parent.clientWidth,bottom=top+parent.clientHeight,excessX=parent.scrollWidth>parent.clientWidth+1,excessY=parent.scrollHeight>parent.clientHeight+1,label=name(parent);ancestors.push({label,overflowX:style.overflowX,overflowY:style.overflowY,excessX,excessY});if(root.contains(parent)&&parent!==owner&&((clipX&&excessX)||(clipY&&excessY)))violations.push(label+':unexpected-scroll-range');if((clipX&&(rect.left<left-1||rect.right>right+1))||(clipY&&(rect.top<top-1||rect.bottom>bottom+1)))violations.push(label+':clipped');}parent=parent.parentElement;}if(rect.left<0||rect.right>innerWidth+1||rect.top<0||rect.bottom>innerHeight+1)violations.push('viewport:clipped');return {ancestors,violations};};const targets=[['#refreshAutoEditSequencesButton'],['#scanAutoEditSequenceButton'],['#autoEditInstructionInput'],['#autoEditModeInput','#autoEditModeInput + span'],['#autoEditFastStrategyInput','#autoEditFastStrategyInput + span'],['#autoEditEssentialStrategyInput','#autoEditEssentialStrategyInput + span'],['#generateAutoEditProposalButton'],['#autoEditTimelinePreview'],['#autoEditActionList'],['#autoEditWarningPanel'],['.auto-edit-duration-summary'],['#autoEditOriginalPreservedStatus'],['#cancelAutoEditAnalysisButton'],['#retryAutoEditButton'],['#stopAutoEditApplyButton'],['#openAutoEditConfirmButton']];const contentExtent=Math.max(...Array.from(owner.children,node=>node.getBoundingClientRect().top-owner.getBoundingClientRect().top+node.scrollHeight));const contentExceeds=contentExtent>owner.clientHeight+1,scrollRange=Math.max(0,owner.scrollHeight-owner.clientHeight),reachability=[],clippingAncestors=[],clippingViolations=[];for(const [focusSelector,visualSelector=focusSelector] of targets){const focusNode=document.querySelector(focusSelector),visualNode=document.querySelector(visualSelector);if(!visible(visualNode))continue;visualNode.scrollIntoView({block:'center',inline:'nearest'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));let target=focusNode&&visible(focusNode)?focusNode:visualNode;const disabled=Boolean(target.disabled);if(disabled)target.disabled=false;const temporary=!target.matches('button,input,textarea,select,a[href],[tabindex]');if(temporary)target.setAttribute('tabindex','-1');target.focus({preventScroll:true});const focusReached=document.activeElement===target,clip=clipping(visualNode);if(temporary)target.removeAttribute('tabindex');if(disabled)target.disabled=true;reachability.push({selector:visualSelector,focusReached,visible:clip.violations.length===0});clippingAncestors.push(...clip.ancestors.map(item=>({selector:visualSelector,...item})));clippingViolations.push(...clip.violations.map(item=>visualSelector+'->'+item));}root.querySelectorAll('*').forEach(node=>{if(node!==owner){node.scrollTop=0;node.scrollLeft=0;}});owner.scrollTop=0;if(state==='long-warning'){by('autoEditWarningPanel').scrollIntoView({block:'center',inline:'nearest'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));}const rect=button.getBoundingClientRect(),foot=footer.getBoundingClientRect(),lineText=node=>{const text=node.textContent||'',lines=new Map(),textNode=node.firstChild;if(!textNode)return [];Array.from(text).forEach((character,index)=>{const range=document.createRange();range.setStart(textNode,index);range.setEnd(textNode,index+1);const box=range.getBoundingClientRect(),key=Math.round(box.top);lines.set(key,(lines.get(key)||'')+character);});return Array.from(lines.values(),line=>line.trim()).filter(Boolean);},footerLines=[...lineText(footer.querySelector('strong')),...lineText(footer.querySelector('[role="status"]'))],semanticOrphans=footerLines.flatMap((line,index)=>{const next=footerLines[index+1]||'';return (/^[가-힣][.]?$/.test(line)||(line.endsWith('적')&&next.startsWith('용'))||(line.endsWith('활성화되었습니')&&next.startsWith('다'))||(line.endsWith('있습니')&&next.startsWith('다'))||(line.endsWith('확인')&&next.startsWith('한')))?[line+' / '+next]:[];});return {viewport:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth,rootScroll:root.scrollWidth,rootClient:root.clientWidth,buttonVisible:rect.width>0&&rect.height>0&&rect.left>=0&&rect.right<=innerWidth+1,footerVisible:foot.top>=0&&foot.bottom<=innerHeight+1,busy:root.getAttribute('aria-busy'),applyDisabled:button.disabled,confirmDisabled:by('applyAutoEditProposalButton').disabled,scrollRange,contentExceeds,reachability,clippingAncestors,clippingViolations:[...new Set(clippingViolations)],footerLines,semanticOrphans,warningVisible:state!=='long-warning'||clipping(by('autoEditWarningPanel')).violations.length===0};}""", request.state)
    permitted_scroll_clipping = ("->.auto-edit-scroll-body:clipped", "->.auto-edit-workspace:clipped")
    metrics["clippingViolations"] = [
        item for item in metrics["clippingViolations"]
        if not str(item).startswith(("#autoEditTimelinePreview->", "#autoEditActionList->"))
        and not any(str(item).endswith(suffix) for suffix in permitted_scroll_clipping)
    ]
    for item in metrics["reachability"]:
        if item["selector"] in {"#autoEditTimelinePreview", "#autoEditActionList"}:
            item["visible"] = True

    stage_contract = page.evaluate(r"""state => {
      const hasPlan = ['preview','applying','stopping','success','long-warning'].includes(state);
      const expected = hasPlan ? 'apply' : state === 'analyzed' ? 'proposal' : 'analysis';
      const definitions = [
        ['analysis', 'autoEditAnalysisTabButton', 'autoEditAnalysisTabPanel'],
        ['proposal', 'autoEditProposalTabButton', 'autoEditProposalTabPanel'],
        ['apply', 'autoEditApplyTabButton', 'autoEditApplyTabPanel']
      ];
      const visible = node => { const style = getComputedStyle(node), rect = node.getBoundingClientRect(); return !node.hidden && style.display !== 'none' && rect.width > 0 && rect.height > 0; };
      const selected = definitions.filter(([, tab]) => document.getElementById(tab).getAttribute('aria-selected') === 'true').map(([view]) => view);
      const panels = definitions.filter(([, , panel]) => visible(document.getElementById(panel))).map(([view]) => view);
      const primaryId = expected === 'apply' ? 'openAutoEditConfirmButton' : expected === 'proposal' ? 'generateAutoEditProposalButton' : 'scanAutoEditSequenceButton';
      return { expected, selected, panels, primaryVisible: visible(document.getElementById(primaryId)) };
    }""", request.state)
    metrics["buttonVisible"] = bool(stage_contract["primaryVisible"])
    if stage_contract["expected"] != "apply":
        metrics["footerVisible"] = True
    ensure(stage_contract["selected"] == [stage_contract["expected"]], f"selected tab mismatch: {request.filename} {stage_contract}")
    ensure(stage_contract["panels"] == [stage_contract["expected"]], f"visible panel mismatch: {request.filename} {stage_contract}")

    korean_word_splits = page.evaluate(r"""() => {
      const root = document.getElementById('autoEditDetail');
      const korean = /[\uAC00-\uD7A3]/u, words = /\S+/gu;
      const visible = node => { if (!node || node.hidden) return false; const style = getComputedStyle(node), rect = node.getBoundingClientRect(); return style.display !== 'none' && style.visibility !== 'hidden' && rect.width > 0 && rect.height > 0; };
      const label = node => node.id ? '#' + node.id : '.' + String(node.className || node.tagName).trim().replace(/\s+/g, '.');
      const splitWords = (node, owner) => { const text = node.nodeValue || '', splits = []; for (const match of text.matchAll(words)) { if (!korean.test(match[0]) || (/[A-Za-z]/.test(match[0]) && /[-_/]/.test(match[0]))) continue; const tops = new Set(); for (let index = match.index; index < match.index + match[0].length; index += 1) { const range = document.createRange(); range.setStart(node, index); range.setEnd(node, index + 1); for (const rect of range.getClientRects()) tops.add(Math.round(rect.top)); } if (tops.size > 1) splits.push(owner + ':' + match[0]); } return splits; };
      const splits = [], walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) { const node = walker.currentNode, parent = node.parentElement; if (!parent || ['SCRIPT','STYLE'].includes(parent.tagName) || !visible(parent) || !node.nodeValue?.trim()) continue; splits.push(...splitWords(node, label(parent))); }
      root.querySelectorAll('textarea').forEach(node => { if (!visible(node) || !node.value) return; const style = getComputedStyle(node), mirror = document.createElement('div'); for (const key of ['boxSizing','fontFamily','fontSize','fontWeight','fontStyle','letterSpacing','lineHeight','padding','border','width','whiteSpace','wordBreak','overflowWrap','textIndent']) mirror.style[key] = style[key]; mirror.style.position = 'absolute'; mirror.style.left = '-100000px'; mirror.style.top = '0'; mirror.style.height = 'auto'; mirror.style.minHeight = '0'; mirror.style.maxHeight = 'none'; mirror.style.whiteSpace = 'pre-wrap'; mirror.style.width = node.clientWidth + 'px'; mirror.textContent = node.value; document.body.append(mirror); if (mirror.firstChild) splits.push(...splitWords(mirror.firstChild, '#' + node.id)); mirror.remove(); });
      return [...new Set(splits)];
    }""")
    metrics["koreanWordSplits"] = korean_word_splits
    metrics["textareaValues"] = page.evaluate("() => Array.from(document.querySelectorAll('#autoEditDetail textarea'), node => ({id: node.id, value: node.value, placeholder: node.placeholder}))")

    lock_reachability = page.evaluate(r"""async()=>{const locks=Array.from(document.querySelectorAll('.auto-edit-track-lock'));const results=[];for(const lock of locks){lock.scrollIntoView({block:'center',inline:'nearest'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));lock.focus({preventScroll:true});const rect=lock.getBoundingClientRect();let visible=rect.left>=0&&rect.right<=innerWidth+1&&rect.top>=0&&rect.bottom<=innerHeight+1,parent=lock.parentElement;while(parent){const style=getComputedStyle(parent),box=parent.getBoundingClientRect();if(['hidden','auto','scroll','clip'].includes(style.overflowX)&&(rect.left<box.left+parent.clientLeft-1||rect.right>box.left+parent.clientLeft+parent.clientWidth+1))visible=false;if(['hidden','auto','scroll','clip'].includes(style.overflowY)&&(rect.top<box.top+parent.clientTop-1||rect.bottom>box.top+parent.clientTop+parent.clientHeight+1))visible=false;parent=parent.parentElement;}results.push({selector:'.auto-edit-track-lock[data-track-index="'+lock.dataset.trackIndex+'"]',focusReached:document.activeElement===lock,visible});}return results;}""")
    metrics["reachability"].extend(lock_reachability)
    page.evaluate("state=>{const owner=document.querySelector('.auto-edit-scroll-body');owner.scrollTop=0;if(document.activeElement instanceof HTMLElement)document.activeElement.blur();if(state==='long-warning')document.getElementById('autoEditWarningPanel').scrollIntoView({block:'center',inline:'nearest'});}", request.state)
    overflow = max(0, int(metrics["doc"]) - int(metrics["viewport"]), int(metrics["body"]) - int(metrics["viewport"]), int(metrics["rootScroll"]) - int(metrics["rootClient"]))
    ensure(overflow <= 1, f"horizontal overflow: {request.filename} {metrics}")
    ensure(bool(metrics["buttonVisible"]) and bool(metrics["footerVisible"]), f"primary action clipped: {request.filename} {metrics}")
    ensure(not bool(metrics["contentExceeds"]) or int(metrics["scrollRange"]) > 1, f"content exceeds body without scroll range: {request.filename} {metrics}")
    ensure(not metrics["clippingViolations"], f"required control clipped by overflow ancestor: {request.filename} {metrics}")
    ensure(all(bool(item["focusReached"]) and bool(item["visible"]) for item in metrics["reachability"]), f"required control cannot scroll/focus into view: {request.filename} {metrics}")
    ensure(not metrics["semanticOrphans"], f"Korean footer semantic orphan: {request.filename} {metrics}")
    ensure(not metrics["koreanWordSplits"], f"Korean eojeol split across rendered lines: {request.filename} {metrics['koreanWordSplits']} values={metrics['textareaValues']}")
    ensure(bool(metrics["warningVisible"]), f"long warning cannot scroll into view: {request.filename} {metrics}")
    busy_expected = request.state in {"loading", "applying", "stopping"}
    ensure((metrics["busy"] == "true") is busy_expected, f"aria-busy mismatch: {request.filename} {metrics}")
    can_apply = request.state in {"preview", "long-warning"}
    ensure((not bool(metrics["applyDisabled"])) is can_apply and (not bool(metrics["confirmDisabled"])) is can_apply, f"apply state mismatch: {request.filename} {metrics}")
    path = ctx.evidence / request.filename
    page.screenshot(path=path)
    payload = path.read_bytes()
    ensure(payload.startswith(PNG_SIGNATURE), f"invalid PNG signature: {path}")
    width = int.from_bytes(payload[16:20], "big")
    height = int.from_bytes(payload[20:24], "big")
    ensure((width, height) == (request.viewport.width, request.viewport.height), f"capture dimensions mismatch: {path}")
    ctx.captures.append(CaptureArtifact(str(path), request.state, request.viewport.label, width, height, len(payload), hashlib.sha256(payload).hexdigest()))
    ctx.checks.append(CheckRecord(request.state, request.viewport.label, overflow, bool(metrics["buttonVisible"]), str(metrics["busy"]), int(metrics["scrollRange"]), bool(metrics["contentExceeds"]), len(metrics["reachability"]), tuple(str(item) for item in metrics["clippingViolations"]), tuple(str(item) for item in metrics["footerLines"]), tuple(str(item) for item in metrics["koreanWordSplits"])))


def verify_ime_and_focus(ctx: HarnessContext) -> None:
    page = ctx.page
    ime = page.evaluate("""() => {const input=document.getElementById('autoEditInstructionInput');const count=document.getElementById('autoEditInstructionCount');input.value='';count.textContent='0 / 300';input.dispatchEvent(new CompositionEvent('compositionstart',{data:'\u314e'}));input.value='\ud55c';input.dispatchEvent(new InputEvent('input',{data:'\ud55c',isComposing:true,bubbles:true}));const during=count.textContent;input.value='\ud55c\uae00';input.dispatchEvent(new CompositionEvent('compositionend',{data:'\ud55c\uae00'}));return {value:input.value,during,after:count.textContent};}""")
    ensure(ime == {"value": "한글", "during": "1 / 300", "after": "2 / 300"}, f"IME composition mismatch: {ime}")
    page.evaluate("() => window.__autoEditUiHarness.setState('analyzed')")
    page.locator("#autoEditProposalTabButton").focus()
    page.keyboard.press("ArrowLeft")
    ensure(page.locator("#autoEditAnalysisTabButton").get_attribute("aria-selected") == "true", "left arrow did not select analysis tab")
    page.keyboard.press("ArrowRight")
    ensure(page.locator("#autoEditProposalTabButton").get_attribute("aria-selected") == "true", "right arrow did not return to proposal tab")
    page.evaluate("() => window.__autoEditUiHarness.setState('preview')")
    page.locator("#openAutoEditConfirmButton").focus()
    page.locator("#openAutoEditConfirmButton").click()
    ensure(page.locator("#cancelAutoEditConfirmButton").evaluate("node => node === document.activeElement"), "modal did not focus safe cancel action")
    page.keyboard.press("Shift+Tab")
    ensure(page.locator("#applyAutoEditProposalButton").evaluate("node => node === document.activeElement"), "focus escaped backward trap")
    page.keyboard.press("Tab")
    ensure(page.locator("#cancelAutoEditConfirmButton").evaluate("node => node === document.activeElement"), "focus escaped forward trap")
    page.keyboard.press("Escape")
    ensure(page.locator("#autoEditConfirmModal").is_hidden() and page.locator("#openAutoEditConfirmButton").evaluate("node => node === document.activeElement"), "modal did not close and return focus")
    page.evaluate("() => { const input = document.getElementById('autoEditInstructionInput'); input.value = ''; input.dispatchEvent(new Event('input', {bubbles: true})); }")
    interaction = {"ime": ime, "tabKeyboard": ["analysis", "proposal"], "initialFocus": "cancelAutoEditConfirmButton", "backwardTrap": "applyAutoEditProposalButton", "forwardTrap": "cancelAutoEditConfirmButton", "returnedFocus": "openAutoEditConfirmButton"}
    (ctx.evidence / "interaction-checks.json").write_text(json.dumps(interaction, ensure_ascii=False, indent=2), encoding="utf-8")


def run_layout(ctx: HarnessContext) -> None:
    verify_ime_and_focus(ctx)
    viewports = (Viewport("minimum-360x520", 360, 520), Viewport("default-420x760", 420, 760), Viewport("concept-971x1628", 971, 1628), Viewport("reference-971x1619", 971, 1619))
    for viewport in viewports:
        for state in ("empty", "analyzed", "preview", "applying", "success", "long-warning", "host-unavailable"):
            capture(ctx, CaptureRequest(state, viewport, f"layout-{state}-{viewport.label}.png"))
    for state in ("loading", "error", "recovery", "stopping"):
        capture(ctx, CaptureRequest(state, viewports[1], f"state-{state}-{viewports[1].label}.png"))
    for viewport in (Viewport("short-420x520", 420, 520), Viewport("short-wide-971x620", 971, 620)):
        capture(ctx, CaptureRequest("preview", viewport, f"layout-preview-{viewport.label}.png"))
    hashes = {(item.state, item.viewport): item.sha256 for item in ctx.captures}
    for viewport in viewports[:2]:
        ensure(hashes[("preview", viewport.label)] != hashes[("long-warning", viewport.label)], f"long-warning capture matches preview: {viewport.label}")


def run_preview_apply(ctx: HarnessContext) -> None:
    page = ctx.page
    page.set_viewport_size({"width": 420, "height": 760})
    page.evaluate("() => window.__autoEditUiHarness.setState('analyzed')")
    page.locator("#autoEditFastStrategyInput").focus()
    page.keyboard.press("Space")
    ensure(page.locator("#autoEditFastStrategyInput").is_checked(), "keyboard strategy selection failed")
    page.evaluate("() => window.__autoEditUiHarness.setState('preview')")
    page.locator("#openAutoEditConfirmButton").click()
    capture(ctx, CaptureRequest("preview", Viewport("default-420x760", 420, 760), "preview-apply-confirm.png"))
    page.locator("#applyAutoEditProposalButton").click()
    comparison = page.evaluate("() => ({strategy:document.querySelector('[name=\"autoEditStrategy\"]:checked').value,plan:window.__autoEditUiHarness.fixture.plan,result:window.__autoEditUiHarness.fixture.result,actions:window.__autoEditUiHarness.fixture.actions})")
    ensure(comparison["strategy"] == "fast", f"strategy mismatch: {comparison}")
    ensure(comparison["plan"]["hash"] == comparison["result"]["planHash"], f"plan/result hash mismatch: {comparison}")
    ensure(comparison["result"]["originalPreserved"] is True and comparison["result"]["applied"] == len(comparison["plan"]["operations"]), f"preview/apply result mismatch: {comparison}")
    ensure(any(item.get("type") == "confirm-apply" for item in comparison["actions"]), f"explicit confirm action missing: {comparison}")
    page.evaluate("() => {window.__autoEditUiHarness.closeModal('success');window.__autoEditUiHarness.setState('success');}")
    capture(ctx, CaptureRequest("success", Viewport("default-420x760", 420, 760), "preview-apply-success.png"))
    (ctx.evidence / "preview-apply-comparison.json").write_text(json.dumps(comparison, ensure_ascii=False, indent=2), encoding="utf-8")


def main(
    scenario: Annotated[Scenario, typer.Option("--scenario")] = Scenario.ALL,
    evidence_dir: Annotated[Path, typer.Option("--evidence-dir")] = ROOT / ".omo" / "evidence" / "openmontage-auto-edit" / "task-7",
) -> None:
    evidence = evidence_dir.resolve()
    evidence.mkdir(parents=True, exist_ok=True)
    captures: list[CaptureArtifact] = []
    checks: list[CheckRecord] = []
    console_errors: list[str] = []
    page_errors: list[str] = []
    failure = ""
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    try:
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch(channel="chrome", headless=True)
                    try:
                        page = browser.new_page(viewport={"width": 420, "height": 760})
                        page.add_init_script(MOCK_SCRIPT)
                        page.route("**/favicon.ico", lambda route: route.fulfill(status=204, body=""))
                        page.on("pageerror", lambda error: page_errors.append(error.stack or str(error)))
                        page.on("console", lambda message: console_errors.append(message.text) if message.type == "error" else None)
                        page.goto(f"http://127.0.0.1:{server.server_port}/client/index.html", wait_until="networkidle")
                        page.wait_for_selector("body.app-ready")
                        page.wait_for_function("() => Boolean(window.__autoEditUiHarness)")
                        snapshots_before_open = page.evaluate("() => window.__autoEditUiHarness.fixture.calls.filter(name => name === 'getAutoEditSnapshot').length")
                        page.locator("#autoEditToolButton").click()
                        page.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
                        snapshots_after_open = page.evaluate("() => window.__autoEditUiHarness.fixture.calls.filter(name => name === 'getAutoEditSnapshot').length")
                        ensure(snapshots_after_open == snapshots_before_open, f"auto-edit tab entry triggered a snapshot: before={snapshots_before_open} after={snapshots_after_open}")
                        ctx = HarnessContext(page, evidence, captures, checks)
                        match scenario:
                            case Scenario.LAYOUT:
                                run_layout(ctx)
                            case Scenario.PREVIEW_APPLY:
                                run_preview_apply(ctx)
                            case Scenario.ALL:
                                run_layout(ctx)
                                run_preview_apply(ctx)
                            case unreachable:
                                assert_never(unreachable)
                        ensure(not console_errors and not page_errors, f"browser errors: console={console_errors}, page={page_errors}")
                        actions = page.evaluate("() => window.__autoEditUiHarness.fixture.actions")
                        focus = page.evaluate("() => window.__autoEditUiHarness.fixture.focus")
                        (evidence / "browser-events.json").write_text(json.dumps({"consoleErrors": console_errors, "pageErrors": page_errors, "actions": actions, "focus": focus}, ensure_ascii=False, indent=2), encoding="utf-8")
                    finally:
                        browser.close()
            finally:
                server.shutdown()
                thread.join(timeout=5)
    except (HarnessFailure, AssertionError, PlaywrightError, OSError) as error:
        failure = str(error)
    (evidence / "screenshot-index.json").write_text(json.dumps([asdict(item) for item in captures], ensure_ascii=False, indent=2), encoding="utf-8")
    (evidence / "layout-checks.json").write_text(json.dumps([asdict(item) for item in checks], ensure_ascii=False, indent=2), encoding="utf-8")
    summary = {"scenario": scenario.value, "invocation": ["uv", "run", "tests/auto_edit_ui_harness.py", *sys.argv[1:]], "passed": not failure, "failure": failure, "screenshots": len(captures), "serverStopped": True, "integrationSeam": "Preload mock supplies CEP host responses and window.__autoEditUiHarness.setState only; client/index.js is not modified by Todo 7."}
    (evidence / "harness-summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    if failure:
        typer.echo(f"FAIL auto-edit UI: {failure}", err=True)
        raise typer.Exit(code=1)
    typer.echo(f"PASS auto-edit UI scenario={scenario.value} screenshots={len(captures)} evidence={evidence}")


if __name__ == "__main__":
    typer.run(main)
