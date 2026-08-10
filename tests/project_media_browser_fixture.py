from __future__ import annotations

import json
from typing import Final, Literal, TypedDict


class UsageFixture(TypedDict):
    sequenceKey: str
    sequenceID: str
    sequenceName: str
    trackType: Literal["video", "audio"]
    trackIndex: int
    trackName: str
    clipIndex: int
    timelineStart: float
    timelineEnd: float


class MediaFixture(TypedDict, total=False):
    projectItemId: str
    name: str
    binPath: str
    mediaPath: str
    extension: str
    mediaClass: str
    status: str
    durationSeconds: float | None
    durationSource: str
    usages: list[UsageFixture]
LONG_NAME: Final = "인터뷰 " + "한글素材·프로젝트·긴이름·" * 16 + ".mp4"
LIBRARY_VIDEO_EXTENSIONS: Final = frozenset((
    "mp4", "mov", "m4v", "avi", "mxf", "mkv", "webm", "3gp", "3g2", "mpg", "mpeg", "mpe",
    "m1v", "m2v", "m2p", "m2t", "m2ts", "mts", "ts", "wmv", "asf", "dv", "vob", "mod", "tod",
    "ogv", "ogm", "r3d", "braw", "crm", "ari", "arx", "insv", "360", "lrv",
))
LIBRARY_IMAGE_EXTENSIONS: Final = frozenset((
    "png", "jpg", "jpeg", "gif", "webp", "tif", "tiff", "bmp", "psd", "ai", "eps", "svg", "exr", "dpx", "apng",
))
LIBRARY_AUDIO_EXTENSIONS: Final = frozenset(("wav", "mp3", "aif", "aiff", "m4a", "aac", "flac", "ogg", "oga", "wma", "ac3", "mp2", "mpa"))
LIBRARY_PROJECT_EXTENSIONS: Final = frozenset(("mogrt", "prproj", "aep", "aepx", "aet", "ffx", "prfpset", "prpreset", "sqpreset", "srt", "vtt"))
LIBRARY_OTHER_EXTENSIONS: Final = frozenset(("jsx", "jsxbin", "json", "mgjson", "csv", "tsv", "txt", "c4d", "pdf", "ttf", "otf", "ttc", "otc", "woff", "woff2", "eot"))
LIBRARY_PROJECT_MEDIA_EXTENSIONS: Final = LIBRARY_VIDEO_EXTENSIONS | LIBRARY_IMAGE_EXTENSIONS | LIBRARY_AUDIO_EXTENSIONS | LIBRARY_PROJECT_EXTENSIONS | LIBRARY_OTHER_EXTENSIONS
BASE_EXTENSIONS: Final = frozenset(("mp4", "mov", "mxf", "psd", "jpg", "png", "ai"))
MUTATED_EXTENSIONS: Final = tuple(sorted(LIBRARY_PROJECT_MEDIA_EXTENSIONS - BASE_EXTENSIONS))


def media_class_for_extension(extension: str) -> str:
    if extension in LIBRARY_VIDEO_EXTENSIONS:
        return "video"
    if extension in LIBRARY_IMAGE_EXTENSIONS:
        return "image"
    if extension in LIBRARY_AUDIO_EXTENSIONS:
        return "audio"
    if extension in LIBRARY_PROJECT_EXTENSIONS:
        return "project"
    return "other"

FIXTURES: Final[list[MediaFixture]] = [
    {"projectItemId": "int-mp4-short", "name": "인터뷰 오프닝.mp4", "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰 오프닝.mp4", "extension": "mp4", "mediaClass": "image", "status": "online", "durationSeconds": 5.0, "durationSource": "source-range", "usages": [
        {"sequenceKey": "id:sequence-main", "sequenceID": "sequence-main", "sequenceName": "메인 편집", "trackType": "video", "trackIndex": 0, "trackName": "V1", "clipIndex": 2, "timelineStart": 12.25, "timelineEnd": 17.25},
        {"sequenceKey": "id:sequence-main", "sequenceID": "sequence-main", "sequenceName": "메인 편집", "trackType": "video", "trackIndex": 0, "trackName": "V1", "clipIndex": 3, "timelineStart": 20.0, "timelineEnd": 25.0},
        {"sequenceKey": "id:sequence-short", "sequenceID": "sequence-short", "sequenceName": "숏폼", "trackType": "audio", "trackIndex": 1, "trackName": "대사", "clipIndex": 0, "timelineStart": 3.5, "timelineEnd": 8.5},
    ]},
    {"projectItemId": "int-mov-long", "name": "인터뷰 메인.MOV", "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰 메인.MOV", "extension": "mov", "mediaClass": "video", "status": "offline", "durationSeconds": 42.0, "durationSource": "source-range"},
    {"projectItemId": "dup-mxf", "name": "A-roll.MXF", "binPath": "한국어/소스", "mediaPath": "C:/Fixture/shared/duplicate.mov", "extension": "mxf", "mediaClass": "video", "status": "online", "durationSeconds": 18.0, "durationSource": "source-range"},
    {"projectItemId": "dup-mov", "name": "B-roll.MOV", "binPath": "한국어/소스", "mediaPath": "C:/Fixture/shared/duplicate.mov", "extension": "mov", "mediaClass": "video", "status": "unknown", "durationSeconds": 30.0, "durationSource": "source-range"},
    {"projectItemId": "travel-mp4", "name": "풍경.mp4", "binPath": "Footage/Travel", "mediaPath": "C:/Fixture/Footage/Travel/풍경.mp4", "extension": "mp4", "mediaClass": "video", "status": "online", "durationSeconds": 12.0, "durationSource": "source-range"},
    {"projectItemId": "null-mxf", "name": "인터뷰 보너스.MXF", "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰 보너스.MXF", "extension": "mxf", "mediaClass": "video", "status": "unknown", "durationSeconds": None, "durationSource": ""},
    {"projectItemId": "cjk-long", "name": LONG_NAME, "binPath": "한국어/인터뷰", "mediaPath": "C:/Fixture/한국어/인터뷰/" + LONG_NAME, "extension": "mp4", "mediaClass": "video", "status": "offline", "durationSeconds": 55.0, "durationSource": "source-range"},
    {"projectItemId": "design-psd", "name": "썸네일 원본.PSD", "binPath": "디자인/썸네일", "mediaPath": "C:/Fixture/디자인/썸네일 원본.PSD", "extension": "psd", "mediaClass": "image", "status": "online", "durationSeconds": None, "durationSource": ""},
    {"projectItemId": "design-jpg", "name": "참고 사진.jpg", "binPath": "디자인/참고", "mediaPath": "C:/Fixture/디자인/참고 사진.jpg", "extension": "jpg", "mediaClass": "image", "status": "online", "durationSeconds": None, "durationSource": ""},
    {"projectItemId": "design-png", "name": "로고.png", "binPath": "디자인/브랜드", "mediaPath": "http://127.0.0.1:5173/image.png", "extension": "png", "mediaClass": "image", "status": "online", "durationSeconds": None, "durationSource": ""},
    {"projectItemId": "design-ai", "name": "벡터 소스.ai", "binPath": "디자인/브랜드", "mediaPath": "C:/Fixture/디자인/벡터 소스.ai", "extension": "ai", "mediaClass": "image", "status": "online", "durationSeconds": None, "durationSource": ""},
]
MUTATED_FIXTURES: Final[list[MediaFixture]] = [
    {**item, "binPath": "Moved/Updated Bin"} if item.get("projectItemId") == "int-mp4-short" else dict(item)
    for item in FIXTURES
] + [
    {"projectItemId": f"mut-{extension}", "name": f"Library sample.{extension}", "binPath": "Library/Formats", "mediaPath": f"C:/Fixture/Library/sample.{extension}", "extension": extension, "mediaClass": media_class_for_extension(extension), "status": "online", "durationSeconds": 60.0 + index if extension in LIBRARY_VIDEO_EXTENSIONS else None, "durationSource": "source-range" if extension in LIBRARY_VIDEO_EXTENSIONS else ""}
    for index, extension in enumerate(MUTATED_EXTENSIONS)
]


def cep_script() -> str:
    state = 'selectProjectMediaCalls:0,selectedProjectItemId:""'
    usage_state = 'selectProjectMediaCalls:0,openProjectSequenceCalls:0,seekTimelineCalls:0,selectedProjectItemId:"",lastOpenedSequenceKey:"",lastSeekTime:null'
    usage_handlers = ' if(name==="openProjectSequence"){const request=payload(source);state.openProjectSequenceCalls+=1;state.lastOpenedSequenceKey=request.sequenceKey||"";return ok({type:"openProjectSequence",sequenceKey:request.sequenceKey,sequenceID:request.sequenceID});} if(name==="seekTimeline"){const request=payload(source);state.seekTimelineCalls+=1;state.lastSeekTime=request.time;return ok({type:"seekTimeline",sequenceKey:request.sequenceKey,time:request.time});}'
    return _base_cep_script().replace(state, usage_state).replace(' if(name!=="listProjectMedia")', usage_handlers + ' if(name!=="listProjectMedia")')


def _legacy_base_cep_script() -> str:
    fixture_json = json.dumps(FIXTURES, ensure_ascii=False)
    mutated_json = json.dumps(MUTATED_FIXTURES, ensure_ascii=False)
    return f"""(() => {{ const fixtures={fixture_json}; const mutated={mutated_json}; const state={{mode:"happy",delay:0,selectError:false,calls:[],scripts:[],listProjectMediaCalls:0,selectProjectMediaCalls:0,selectedProjectItemId:""}}; const ok=data=>JSON.stringify({{ok:true,data}}), payload=source=>{{try{{const raw=source.slice(source.indexOf("(")+1,-1);return JSON.parse(JSON.parse(raw));}}catch(_){{return {{}};}}}}, result=(name,mode,source)=>{{ if(name==="selectProjectMediaItem"){{const request=payload(source), item=[...fixtures,...mutated].find(value=>value.projectItemId===request.projectItemId); state.selectProjectMediaCalls+=1; state.selectedProjectItemId=request.projectItemId||""; if(state.selectError) return JSON.stringify({{ok:false,error:"Fixture selection error: Project panel unavailable"}}); return item?ok({{type:"selectProjectMediaItem",projectItemId:item.projectItemId,name:item.name,binPath:item.binPath,revealed:true}}):JSON.stringify({{ok:false,error:"Fixture item not found"}});}} if(name!=="listProjectMedia") return ok(name==="ping"?{{premiereHost:true}}:name==="listMulticamSequence"?{{sequenceName:"Fixture",videoTracks:{{count:0,tracks:[]}},audioTracks:{{count:0,tracks:[]}}}}:{{}}); if(mode==="error") return JSON.stringify({{ok:false,error:"Fixture host error: Premiere connection lost"}}); const items=mode==="mutated"?mutated:(mode==="mixed"||mode==="happy"?fixtures:[]); return ok({{type:"listProjectMedia",hasProject:mode!=="emptyProject",projectName:mode!=="emptyProject"?"Fixture Project":"",projectPath:"C:/Fixture/fixture.prproj",projectSignature:"fixture-signature",truncated:false,items}}); }}; window.__projectMediaHarness={{state,setMode:mode=>state.mode=mode,setDelay:delay=>state.delay=delay,setSelectError:value=>state.selectError=!!value}}; window.__adobe_cep__={{getSystemPath:()=>"",evalScript:(script,callback)=>{{const source=String(script||""); const match=source.match(/PremiereAgent\\.([A-Za-z0-9_]+)\\(/); const name=match?match[1]:""; state.scripts.push(source); state.calls.push(name); if(name==="listProjectMedia") state.listProjectMediaCalls+=1; const value=result(name,state.mode,source); const delay=name==="listProjectMedia"?state.delay:0; if(delay) setTimeout(()=>callback(value),delay); else callback(value);}}}}; }})();"""


def _base_cep_script() -> str:
    script = _legacy_base_cep_script().replace("revealed:true", "prepared:true")
    confirmation = ' if(name==="confirmProjectMediaItemSelection"){const request=payload(source);return ok({type:"confirmProjectMediaItemSelection",projectItemId:request.projectItemId,selected:request.projectItemId===state.selectedProjectItemId});}'
    return script.replace(' if(name!=="listProjectMedia")', confirmation + ' if(name!=="listProjectMedia")')
