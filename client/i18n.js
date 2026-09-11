(function (root, factory) {
  "use strict";
  var api = factory(root);
  if (root) { root.TFAgentI18n = api; }
  if (typeof module === "object" && module.exports) { module.exports = api; }
})(typeof window !== "undefined" ? window : globalThis, function (root) {
  "use strict";

  var DEFAULT_LOCALE = "ko";
  var STORAGE_KEY = "premiereAgent.uiLanguage";
  var SUPPORTED_LOCALES = ["ko", "en", "ja"];
  var currentLocale = DEFAULT_LOCALE;
  var observer = null;

  // allow: SIZE_OK — locale dictionaries are a pure data table kept together for CEP script loading.
  var MESSAGES = {
    ko: {
      "boot.loading.title": "TF agent 로딩 중",
      "boot.loading.message": "패널 UI를 초기화하고 있습니다.",
      "errors.panelScriptTitle": "패널 스크립트 오류",
      "errors.panelAsyncTitle": "패널 비동기 오류",
      "errors.initializationTitle": "TF agent 초기화 실패",
      "errors.panelScript": "패널 스크립트 오류: {detail}",
      "errors.panelAsync": "패널 비동기 오류: {detail}",
      "errors.initialization": "TF agent 초기화 실패: {detail}",
      "fallback.probe": "기본 언어 대체",
      "nav.aria": "기능 목록",
      "nav.collapse": "기능 메뉴 접기",
      "nav.codexRequired": "GPT 연결 필요",
      "nav.frameAi.description": "현재 프레임을 AI 이미지로 생성해 프로젝트와 타임라인에 추가합니다.",
      "nav.zoomIn.title": "줌/인",
      "nav.zoomIn.subtitle": "화면 타깃",
      "nav.zoomIn.description": "화면에서 영역을 지정해 선택 클립에 줌과 패닝 키프레임을 적용합니다.",
      "nav.autoEdit.title": "자동 편집",
      "nav.autoEdit.description": "시퀀스를 분석하고 Codex 기반 자동 편집안을 생성·적용합니다.",
      "nav.silence.title": "무음 제거",
      "nav.silence.subtitle": "첫 기능",
      "nav.silence.description": "오디오의 무음 구간을 찾아 타임라인에서 자동으로 제거합니다.",
      "nav.subtitle.title": "자막",
      "nav.subtitle.description": "WhisperX로 음성을 전사하고 자막을 보정·내보냅니다.",
      "nav.multicam.title": "멀티캠",
      "nav.multicam.subtitle": "트랙 자동 전환",
      "nav.multicam.description": "미리 동기화된 카메라와 마이크 트랙을 분석해 화자별 영상 컷을 만듭니다.",
      "nav.projectMedia.title": "프로젝트 미디어",
      "nav.projectMedia.subtitle": "탐색·필터",
      "nav.projectMedia.description": "Premiere 프로젝트의 영상·이미지·디자인 미디어를 검색하고 위치, 상태, 확장자별로 필터링합니다.",
      "nav.tts.subtitle": "GPU 음성",
      "nav.tts.description": "GPU 음성 엔진과 외부 제공자로 텍스트 음성을 생성합니다.",
      "nav.utility.title": "유틸리티",
      "nav.utility.subtitle": "정리 도구",
      "nav.utility.description": "프로젝트 폴더 정리, 오디오 변환, 이미지 누끼, 클립 확대/축소 도구를 엽니다.",
      "nav.library.title": "라이브러리",
      "nav.library.subtitle": "자산",
      "nav.library.description": "로컬 폴더의 영상·이미지·오디오 자산을 검색하고 추가합니다.",
      "nav.videoAnalysis.title": "분석",
      "nav.videoAnalysis.subtitle": "영상 의미",
      "nav.videoAnalysis.description": "영상 파일과 폴더를 프레임 단위로 분석하고 의미 장면을 바로 재생합니다.",
      "videoAnalysis.title": "분석",
      "videoAnalysis.description": "영상의 장면과 의미를 찾고 원하는 구간을 바로 재생합니다.",
      "videoAnalysis.concurrency": "동시 작업 3",
      "videoAnalysis.addFile": "파일 추가",
      "videoAnalysis.addFiles": "영상 파일 추가",
      "videoAnalysis.addFolder": "폴더 선택",
      "videoAnalysis.start": "분석 시작",
      "videoAnalysis.list": "분석 목록",
      "videoAnalysis.clear": "목록 비우기",
      "videoAnalysis.empty.title": "분석할 영상을 추가하세요",
      "videoAnalysis.empty.description": "파일 한 개, 여러 파일 또는 폴더를 선택할 수 있습니다.",
      "videoAnalysis.preview": "미리보기",
      "videoAnalysis.preview.empty": "재생할 영상이 없습니다",
      "videoAnalysis.preview.help": "목록에서 검증된 영상을 선택하세요.",
      "videoAnalysis.playScene": "선택 구간 재생",
      "videoAnalysis.selectedScene": "선택 장면",
      "videoAnalysis.scene.empty": "아직 선택한 장면이 없습니다",
      "videoAnalysis.scene.help": "분석이 끝나면 타임라인의 장면 블록을 선택하세요.",
      "videoAnalysis.playRange": "이 구간 재생",
      "videoAnalysis.summary": "전체 요약",
      "videoAnalysis.timeline": "분석 타임라인",
      "videoAnalysis.readonly": "클릭·드래그 탐색",
      "videoAnalysis.fit": "맞춤",
      "videoAnalysis.timeline.empty": "분석 타임라인이 비어 있습니다",
      "videoAnalysis.timeline.help": "영상 분석이 완료되면 프레임, 장면, 음성 트랙이 표시됩니다.",
      "videoAnalysis.cancel": "작업 취소",
      "videoAnalysis.export": "결과 내보내기",
      "nav.media.title": "사진/미디어",
      "nav.media.subtitle": "검색",
      "nav.media.description": "사진과 미디어를 검색하고 타임라인용 파일로 저장합니다.",
      "nav.effect.title": "효과",
      "nav.effect.subtitle": "효과·프리셋",
      "nav.effect.description": "Premiere 효과와 프리셋을 검색하고 선택한 클립에 적용합니다.",
      "nav.paste.subtitle": "최근 스크린샷 선택",
      "nav.paste.label": "최근 스크린샷 선택",
      "nav.paste.description": "최근 스크린샷을 선택해 현재 타임라인에 추가합니다.",
      "nav.settings.title": "설정",
      "nav.settings.description": "TF agent의 연결, 음성, 미디어 설정을 엽니다.",
      "settings.title": "설정",
      "settings.intro": "계정, Codex CLI, Paste, 미디어와 클라우드 TTS API를 관리합니다.",
      "settings.close": "닫기",
      "settings.tabs.aria": "설정 범주",
      "settings.tabs.setup": "설치 상태",
      "settings.tabs.general": "기본 설정",
      "settings.tabs.account": "계정",
      "settings.tabs.api": "API 연결",
      "settings.license.heading": "Trend Finder 계정",
      "settings.license.intro": "최초 사용 시 인터넷 연결이 필요합니다. 사이트에서 만든 10분용 연결 코드로 현재 PC를 연결하세요. 이메일과 비밀번호는 플러그인에 입력하지 않습니다.",
      "settings.license.pairingCode": "연결 코드",
      "settings.license.pairingPlaceholder": "사이트에서 발급한 연결 코드",
      "settings.license.pairingHelp": "연결 코드는 10분 동안 한 번만 사용할 수 있으며 제출 후 입력창에서 즉시 지워집니다.",
      "settings.license.deviceName": "현재 PC 이름",
      "settings.license.devicePlaceholder": "예: 회사 편집실",
      "settings.license.deviceHelp": "사이트의 기기 관리 화면에서 알아볼 수 있는 이름을 사용하세요.",
      "settings.license.pair": "현재 PC 연결",
      "settings.license.refresh": "지금 다시 확인",
      "settings.license.checking": "확인 중…",
      "settings.license.checked": "확인 완료됨",
      "settings.license.disconnect": "연결 해제",
      "settings.license.expiresAt": "이용 만료",
      "settings.license.lastVerifiedAt": "마지막 온라인 확인",
      "settings.license.offlineGraceEndsAt": "오프라인 사용 종료",
      "settings.license.openAccount": "연결 코드 발급 · 기기 관리",
      "settings.license.enforcement.on": "라이선스 확인이 유료 기능 실행에 적용됩니다.",
      "settings.license.enforcement.off": "현재 준비 단계에서는 기존 기능을 잠그지 않습니다.",
      "settings.license.codeRequired": "연결 코드를 입력하세요.",
      "settings.license.disconnectConfirm": "이 PC의 저장된 연결을 해제할까요? 웹의 등록 기기는 유지됩니다. 기기 슬롯을 비우려면 웹에서 기기 관리를 사용하세요.",
      "settings.license.state.BOOTING": "확인 중",
      "settings.license.state.BACKEND_UNCONFIGURED": "서버 준비 중",
      "settings.license.state.UNLINKED": "연결 안 됨",
      "settings.license.state.PAIRING": "연결 중",
      "settings.license.state.ACTIVE_ONLINE": "온라인 연결됨",
      "settings.license.state.ACTIVE_OFFLINE": "오프라인 임시 사용",
      "settings.license.state.ENTITLEMENT_REQUIRED": "이용 권한 필요",
      "settings.license.state.NOT_STARTED": "이용 시작 전",
      "settings.license.state.EXPIRED": "이용 기간 만료",
      "settings.license.state.SUSPENDED": "이용 중지",
      "settings.license.state.REVOKED": "기기 연결 해제",
      "settings.license.state.DEVICE_LIMIT": "PC 한도 도달",
      "settings.license.state.REPLACEMENT_LIMIT": "교체 한도 도달",
      "settings.license.state.SESSION_EXPIRED": "세션 만료",
      "settings.license.state.OFFLINE_EXPIRED": "오프라인 기간 만료",
      "settings.license.state.CLOCK_INVALID": "시스템 시간 확인 필요",
      "settings.license.state.SECURE_STORAGE_UNAVAILABLE": "보안 저장소 사용 불가",
      "settings.license.state.SERVICE_ERROR": "확인 실패",
      "settings.license.message.BOOTING": "저장된 라이선스 상태를 확인하고 있습니다.",
      "settings.license.message.BACKEND_UNCONFIGURED": "라이선스 서버 연결을 준비 중입니다.",
      "settings.license.message.UNLINKED": "Trend Finder 사이트에서 만든 연결 코드로 이 PC를 연결하세요.",
      "settings.license.message.ACTIVE_ONLINE": "온라인 라이선스 확인이 완료되었습니다.",
      "settings.license.message.ACTIVE_OFFLINE": "인터넷 연결 실패로 임시 사용 중입니다. 표시된 종료 시각 전에 온라인 확인이 필요합니다.",
      "settings.license.message.ENTITLEMENT_REQUIRED": "Premiere 플러그인 이용 권한이 필요합니다.",
      "settings.license.message.NOT_STARTED": "제품 이용 시작일 전입니다.",
      "settings.license.message.EXPIRED": "제품 이용 기간이 만료되었습니다.",
      "settings.license.message.SUSPENDED": "제품 이용이 일시 중지되었습니다. 관리자에게 문의하세요.",
      "settings.license.message.REVOKED": "현재 PC의 제품 이용 권한이 해제되었습니다.",
      "settings.license.message.DEVICE_LIMIT": "활성 PC 한도에 도달했습니다. 웹에서 기존 PC를 해제하세요.",
      "settings.license.message.REPLACEMENT_LIMIT": "최근 30일 PC 교체 한도에 도달했습니다.",
      "settings.license.message.SESSION_EXPIRED": "연결 세션이 만료되었습니다. 새 연결 코드를 발급하세요.",
      "settings.license.message.OFFLINE_EXPIRED": "오프라인 사용 가능 시간이 끝났습니다. 인터넷에 연결해 다시 확인하세요.",
      "settings.license.message.CLOCK_INVALID": "시스템 시간이 이전 확인 시각보다 뒤로 이동했습니다. 온라인 확인이 필요합니다.",
      "settings.license.message.SECURE_STORAGE_UNAVAILABLE": "이 운영체제에서 안전한 라이선스 저장소를 사용할 수 없습니다.",
      "settings.license.message.SERVICE_ERROR": "라이선스 상태를 확인하지 못했습니다. 잠시 후 다시 시도하세요.",
      "settings.codex.heading": "Codex CLI",
      "settings.codex.intro": "설치된 Codex CLI와 로그인 연결 상태를 확인합니다. 계정 정보는 표시하거나 저장하지 않습니다.",
      "settings.codex.check": "연결 상태 확인",
      "settings.codex.idle": "확인 전",
      "settings.codex.checking": "확인 중",
      "settings.codex.connected": "연결됨",
      "settings.codex.notInstalled": "설치되지 않음",
      "settings.codex.loginRequired": "로그인 필요",
      "settings.codex.failed": "확인 실패",
      "settings.language.heading": "인터페이스 언어",
      "settings.language.label": "UI 언어",
      "settings.language.help": "선택한 언어는 즉시 적용되고 이 PC에 저장됩니다.",
      "settings.language.applied": "언어가 적용되었습니다.",
      "settings.paste.heading": "Paste",
      "settings.paste.limit.label": "스크린샷 표시 개수",
      "settings.paste.limit.help": "Paste를 열 때 최신순으로 표시할 스크린샷 개수입니다. 최대 10개까지 선택할 수 있습니다.",
      "settings.media.heading": "사진/미디어 API",
      "settings.tts.heading": "클라우드 TTS API",
      "settings.tts.intro": "Typecast와 ElevenLabs 키를 이 PC의 CEP 로컬 설정에 저장하고, 공식 음성 목록 API로 실제 연결을 확인합니다.",
      "settings.key.placeholder": "저장된 키 유지 또는 새 키 입력",
      "settings.save": "저장",
      "settings.delete": "삭제",
      "settings.test": "연결 테스트",
      "settings.testAll": "전체 연결 테스트",
      "settings.testTypecast": "Typecast 연결 확인",
      "settings.testElevenLabs": "ElevenLabs 연결 확인",
      "settings.manageKey": "키 발급/관리",
      "settings.manageKey.pexels": "Pexels API 키 발급 및 관리 페이지 열기",
      "settings.manageKey.pixabay": "Pixabay API 키 발급 및 관리 페이지 열기",
      "settings.manageKey.typecast": "Typecast API 키 발급 및 관리 페이지 열기",
      "settings.manageKey.elevenlabs": "ElevenLabs API 키 발급 및 관리 페이지 열기",
      "settings.media.privacy": "API 키는 로컬 설정에 저장되며 로그에 전체 값이 표시되지 않습니다.",
      "settings.media.saved": "사진/미디어 API 키 설정을 저장했습니다.",
      "settings.media.deleted": "사진/미디어 API 키를 삭제했습니다.",
      "settings.media.saveFailed": "API 키 저장에 실패했습니다: {detail}",
      "settings.connection.noStoredKeys": "테스트할 API 키가 없습니다. 먼저 키를 저장하세요.",
      "settings.connection.checking": "연결 테스트 중입니다.",
      "settings.connection.partialFailed": "연결 테스트 일부 실패: {detail}",
      "settings.connection.success": "연결 테스트 성공: {detail}",
      "settings.tts.ready": "키를 입력한 뒤 저장하거나 연결 테스트를 실행하세요.",
      "settings.tts.saved": "클라우드 TTS API 키를 저장했습니다.",
      "settings.tts.deleted": "클라우드 TTS API 키를 삭제했습니다.",
      "settings.tts.noKeys": "테스트할 API 키가 없습니다. 먼저 키를 입력하세요.",
      "settings.tts.checkFailed": "연결 확인 실패: {detail}",
      "settings.tts.checkSucceeded": "연결 확인 성공: {detail}",
      "settings.tts.providerNoKey": "API 키가 없습니다.",
      "settings.tts.authenticationFailed": "API 키가 유효하지 않습니다.",
      "settings.tts.permissionDenied": "API 키 권한 또는 IP 허용 목록을 확인하세요.",
      "settings.tts.rateLimited": "요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.",
      "settings.tts.providerUnavailable": "서비스가 일시적으로 응답하지 않습니다.",
      "settings.tts.requestTimeout": "연결 시간이 초과되었습니다.",
      "settings.tts.networkError": "네트워크 연결을 확인하세요.",
      "settings.tts.invalidResponse": "서비스 응답을 확인하지 못했습니다.",
      "settings.tts.runtimeUnavailable": "CEP 네트워크 런타임을 사용할 수 없습니다.",
      "settings.tts.connectionFailed": "연결에 실패했습니다.",
      "settings.tts.voiceCount": "{count}개",
      "status.unconfigured": "미설정",
      "status.disconnected": "미연결",
      "status.checkRequired": "확인 필요",
      "status.noKey": "키 없음",
      "status.checking": "확인 중",
      "status.connecting": "연결 중",
      "status.connected": "연결됨",
      "status.connectionFailed": "연결 실패",
      "status.stored": "저장됨"
    },
    en: {
      "boot.loading.title": "Loading TF agent",
      "boot.loading.message": "Initializing the panel UI.",
      "errors.panelScriptTitle": "Panel script error",
      "errors.panelAsyncTitle": "Panel async error",
      "errors.initializationTitle": "TF agent initialization failed",
      "errors.panelScript": "Panel script error: {detail}",
      "errors.panelAsync": "Panel async error: {detail}",
      "errors.initialization": "TF agent initialization failed: {detail}",
      "nav.aria": "Tools",
      "nav.collapse": "Collapse tools menu",
      "nav.codexRequired": "GPT connection required",
      "nav.frameAi.description": "Generate an AI image from the current frame and add it to the project and timeline.",
      "nav.zoomIn.title": "Zoom/In",
      "nav.zoomIn.subtitle": "Frame target",
      "nav.zoomIn.description": "Draw a target on the frame and apply zoom and pan keyframes to the selected clip.",
      "nav.autoEdit.title": "Auto edit",
      "nav.autoEdit.description": "Analyze the sequence and generate and apply a Codex-assisted edit plan.",
      "nav.silence.title": "Silence removal",
      "nav.silence.subtitle": "Primary tool",
      "nav.silence.description": "Find silent audio ranges and remove them from the timeline automatically.",
      "nav.subtitle.title": "Subtitles",
      "nav.subtitle.description": "Transcribe speech with WhisperX, then correct and export subtitles.",
      "nav.multicam.title": "Speaker Camera Cuts",
      "nav.multicam.subtitle": "Track switching",
      "nav.multicam.description": "Analyze pre-aligned camera and microphone tracks to create speaker-driven video cuts.",
      "nav.projectMedia.title": "Project media",
      "nav.projectMedia.subtitle": "Browse and filter",
      "nav.projectMedia.description": "Search Premiere project media and filter by location, status, and extension.",
      "nav.tts.subtitle": "GPU voices",
      "nav.tts.description": "Generate speech with the GPU voice engine or external providers.",
      "nav.utility.title": "Utilities",
      "nav.utility.subtitle": "Organization tools",
      "nav.utility.description": "Open folder organization, audio conversion, image cutout, and clip zoom tools.",
      "nav.library.title": "Library",
      "nav.library.subtitle": "Assets",
      "nav.library.description": "Browse and add video, image, and audio assets from local folders.",
      "nav.videoAnalysis.title": "Analysis",
      "nav.videoAnalysis.subtitle": "Video meaning",
      "nav.videoAnalysis.description": "Analyze video files and folders frame by frame, then play detected semantic scenes.",
      "videoAnalysis.title": "Analysis",
      "videoAnalysis.description": "Find scenes and meaning in video, then play any detected range.",
      "videoAnalysis.concurrency": "3 concurrent jobs",
      "videoAnalysis.addFile": "Add file",
      "videoAnalysis.addFiles": "Add video files",
      "videoAnalysis.addFolder": "Choose folder",
      "videoAnalysis.start": "Start analysis",
      "videoAnalysis.list": "Analysis queue",
      "videoAnalysis.clear": "Clear queue",
      "videoAnalysis.empty.title": "Add videos to analyze",
      "videoAnalysis.empty.description": "Choose one file, multiple files, or an entire folder.",
      "videoAnalysis.preview": "Preview",
      "videoAnalysis.preview.empty": "No video to play",
      "videoAnalysis.preview.help": "Select a verified video from the queue.",
      "videoAnalysis.playScene": "Play selected range",
      "videoAnalysis.selectedScene": "Selected scene",
      "videoAnalysis.scene.empty": "No scene selected",
      "videoAnalysis.scene.help": "Select a scene block on the timeline after analysis.",
      "videoAnalysis.playRange": "Play this range",
      "videoAnalysis.summary": "Full summary",
      "videoAnalysis.timeline": "Analysis timeline",
      "videoAnalysis.readonly": "Click or drag to seek",
      "videoAnalysis.fit": "Fit",
      "videoAnalysis.timeline.empty": "The analysis timeline is empty",
      "videoAnalysis.timeline.help": "Frames, scenes, and audio appear after analysis completes.",
      "videoAnalysis.cancel": "Cancel job",
      "videoAnalysis.export": "Export results",
      "nav.media.title": "Photos/media",
      "nav.media.subtitle": "Search",
      "nav.media.description": "Search photos and media and save files for the timeline.",
      "nav.effect.title": "Effects",
      "nav.effect.subtitle": "Effects and presets",
      "nav.effect.description": "Search Premiere effects and presets and apply them to selected clips.",
      "nav.paste.subtitle": "Recent screenshots",
      "nav.paste.label": "Select a recent screenshot",
      "nav.paste.description": "Select a recent screenshot and add it to the current timeline.",
      "nav.settings.title": "Settings",
      "nav.settings.description": "Open TF agent connection, voice, and media settings.",
      "settings.title": "Settings",
      "settings.intro": "Manage your account, Codex CLI, Paste, media, and cloud TTS APIs.",
      "settings.close": "Close",
      "settings.tabs.aria": "Settings categories",
      "settings.tabs.setup": "Installation",
      "settings.tabs.general": "General",
      "settings.tabs.account": "Account",
      "settings.tabs.api": "API access",
      "settings.license.heading": "Trend Finder account",
      "settings.license.intro": "Internet access is required for first use. Connect this PC with a 10-minute code from the site. Do not enter your email or password in the plugin.",
      "settings.license.pairingCode": "Connection code",
      "settings.license.pairingPlaceholder": "Code issued by the site",
      "settings.license.pairingHelp": "The code works once for 10 minutes and is cleared from this field after submission.",
      "settings.license.deviceName": "This PC name",
      "settings.license.devicePlaceholder": "For example, Editing room PC",
      "settings.license.deviceHelp": "Use a name you can recognize on the website's device page.",
      "settings.license.pair": "Connect this PC",
      "settings.license.refresh": "Check again",
      "settings.license.checking": "Checking…",
      "settings.license.checked": "Check complete",
      "settings.license.disconnect": "Disconnect",
      "settings.license.expiresAt": "Access expires",
      "settings.license.lastVerifiedAt": "Last online check",
      "settings.license.offlineGraceEndsAt": "Offline access ends",
      "settings.license.openAccount": "Get connection code · Manage devices",
      "settings.license.enforcement.on": "License checks are applied when paid features run.",
      "settings.license.enforcement.off": "Existing features remain unlocked during this preparation stage.",
      "settings.license.codeRequired": "Enter a connection code.",
      "settings.license.disconnectConfirm": "Remove the saved connection from this PC? The device remains registered on the website. Use web device management to free its slot.",
      "settings.license.state.BOOTING": "Checking",
      "settings.license.state.BACKEND_UNCONFIGURED": "Server pending",
      "settings.license.state.UNLINKED": "Not connected",
      "settings.license.state.PAIRING": "Connecting",
      "settings.license.state.ACTIVE_ONLINE": "Connected online",
      "settings.license.state.ACTIVE_OFFLINE": "Temporary offline access",
      "settings.license.state.ENTITLEMENT_REQUIRED": "Access required",
      "settings.license.state.NOT_STARTED": "Not started",
      "settings.license.state.EXPIRED": "Expired",
      "settings.license.state.SUSPENDED": "Suspended",
      "settings.license.state.REVOKED": "Device revoked",
      "settings.license.state.DEVICE_LIMIT": "PC limit reached",
      "settings.license.state.REPLACEMENT_LIMIT": "Replacement limit reached",
      "settings.license.state.SESSION_EXPIRED": "Session expired",
      "settings.license.state.OFFLINE_EXPIRED": "Offline access expired",
      "settings.license.state.CLOCK_INVALID": "Check system time",
      "settings.license.state.SECURE_STORAGE_UNAVAILABLE": "Secure storage unavailable",
      "settings.license.state.SERVICE_ERROR": "Check failed",
      "settings.license.message.BOOTING": "Checking the saved license state.",
      "settings.license.message.BACKEND_UNCONFIGURED": "The license server connection is being prepared.",
      "settings.license.message.UNLINKED": "Create a connection code on the Trend Finder site, then connect this PC.",
      "settings.license.message.ACTIVE_ONLINE": "The online license check completed.",
      "settings.license.message.ACTIVE_OFFLINE": "Temporary access is allowed after a network failure. Reconnect before the displayed deadline.",
      "settings.license.message.ENTITLEMENT_REQUIRED": "Premiere plugin access is required.",
      "settings.license.message.NOT_STARTED": "Your access period has not started.",
      "settings.license.message.EXPIRED": "Your access period has expired.",
      "settings.license.message.SUSPENDED": "Access is suspended. Contact an administrator.",
      "settings.license.message.REVOKED": "Access for this PC was revoked.",
      "settings.license.message.DEVICE_LIMIT": "The active PC limit was reached. Remove an existing PC on the website.",
      "settings.license.message.REPLACEMENT_LIMIT": "The five-replacement limit for the last 30 days was reached.",
      "settings.license.message.SESSION_EXPIRED": "The connection session expired. Create a new code.",
      "settings.license.message.OFFLINE_EXPIRED": "Offline access ended. Connect to the internet and check again.",
      "settings.license.message.CLOCK_INVALID": "The system clock moved behind the last check. An online check is required.",
      "settings.license.message.SECURE_STORAGE_UNAVAILABLE": "Secure license storage is unavailable on this operating system.",
      "settings.license.message.SERVICE_ERROR": "The license state could not be checked. Try again shortly.",
      "settings.codex.heading": "Codex CLI",
      "settings.codex.intro": "Check the installed Codex CLI and its login connection. Account details are never displayed or stored.",
      "settings.codex.check": "Check connection",
      "settings.codex.idle": "Not checked",
      "settings.codex.checking": "Checking",
      "settings.codex.connected": "Connected",
      "settings.codex.notInstalled": "Not installed",
      "settings.codex.loginRequired": "Login required",
      "settings.codex.failed": "Check failed",
      "settings.language.heading": "Interface language",
      "settings.language.label": "UI language",
      "settings.language.help": "Your selection is applied immediately and saved on this PC.",
      "settings.language.applied": "Language applied.",
      "settings.paste.heading": "Paste",
      "settings.paste.limit.label": "Screenshots shown",
      "settings.paste.limit.help": "Choose how many recent screenshots Paste displays. You can select up to 10.",
      "settings.media.heading": "Photo/media APIs",
      "settings.tts.heading": "Cloud TTS APIs",
      "settings.tts.intro": "Store Typecast and ElevenLabs keys in local CEP settings on this PC and verify them against the official voice-list APIs.",
      "settings.key.placeholder": "Keep the saved key or enter a new one",
      "settings.save": "Save",
      "settings.delete": "Delete",
      "settings.test": "Test connection",
      "settings.testAll": "Test all connections",
      "settings.testTypecast": "Test Typecast",
      "settings.testElevenLabs": "Test ElevenLabs",
      "settings.manageKey": "Manage key",
      "settings.manageKey.pexels": "Open the Pexels API key management page",
      "settings.manageKey.pixabay": "Open the Pixabay API key management page",
      "settings.manageKey.typecast": "Open the Typecast API key management page",
      "settings.manageKey.elevenlabs": "Open the ElevenLabs API key management page",
      "settings.media.privacy": "API keys are stored locally and full values are never written to logs.",
      "settings.media.saved": "Photo/media API key settings saved.",
      "settings.media.deleted": "Photo/media API keys deleted.",
      "settings.media.saveFailed": "Failed to save API keys: {detail}",
      "settings.connection.noStoredKeys": "There are no API keys to test. Save a key first.",
      "settings.connection.checking": "Testing connections.",
      "settings.connection.partialFailed": "Some connection tests failed: {detail}",
      "settings.connection.success": "Connection test succeeded: {detail}",
      "settings.tts.ready": "Enter a key, then save it or test the connection.",
      "settings.tts.saved": "Cloud TTS API keys saved.",
      "settings.tts.deleted": "Cloud TTS API keys deleted.",
      "settings.tts.noKeys": "There are no API keys to test. Enter a key first.",
      "settings.tts.checkFailed": "Connection check failed: {detail}",
      "settings.tts.checkSucceeded": "Connection check succeeded: {detail}",
      "settings.tts.providerNoKey": "API key is missing.",
      "settings.tts.authenticationFailed": "The API key is invalid.",
      "settings.tts.permissionDenied": "Check the API key permissions or IP allowlist.",
      "settings.tts.rateLimited": "The request limit was exceeded. Try again later.",
      "settings.tts.providerUnavailable": "The service is temporarily unavailable.",
      "settings.tts.requestTimeout": "The connection timed out.",
      "settings.tts.networkError": "Check the network connection.",
      "settings.tts.invalidResponse": "The service response could not be verified.",
      "settings.tts.runtimeUnavailable": "The CEP network runtime is unavailable.",
      "settings.tts.connectionFailed": "The connection failed.",
      "settings.tts.voiceCount": "{count} voices",
      "status.unconfigured": "Not configured",
      "status.disconnected": "Disconnected",
      "status.checkRequired": "Check required",
      "status.noKey": "No key",
      "status.checking": "Checking",
      "status.connecting": "Connecting",
      "status.connected": "Connected",
      "status.connectionFailed": "Connection failed",
      "status.stored": "Stored"
    },
    ja: {
      "boot.loading.title": "TF agentを読み込み中",
      "boot.loading.message": "パネルUIを初期化しています。",
      "errors.panelScriptTitle": "パネルスクリプトエラー",
      "errors.panelAsyncTitle": "パネル非同期エラー",
      "errors.initializationTitle": "TF agentの初期化に失敗しました",
      "errors.panelScript": "パネルスクリプトエラー: {detail}",
      "errors.panelAsync": "パネル非同期エラー: {detail}",
      "errors.initialization": "TF agentの初期化に失敗しました: {detail}",
      "nav.aria": "機能一覧",
      "nav.collapse": "機能メニューを折りたたむ",
      "nav.codexRequired": "GPT接続が必要",
      "nav.frameAi.description": "現在のフレームからAI画像を生成し、プロジェクトとタイムラインに追加します。",
      "nav.zoomIn.title": "ズーム/イン",
      "nav.zoomIn.subtitle": "画面ターゲット",
      "nav.zoomIn.description": "画面上で範囲を指定し、選択したクリップにズームとパンのキーフレームを適用します。",
      "nav.autoEdit.title": "自動編集",
      "nav.autoEdit.description": "シーケンスを分析し、Codexベースの編集案を生成して適用します。",
      "nav.silence.title": "無音削除",
      "nav.silence.subtitle": "メイン機能",
      "nav.silence.description": "オーディオの無音区間を検出し、タイムラインから自動で削除します。",
      "nav.subtitle.title": "字幕",
      "nav.subtitle.description": "WhisperXで音声を文字起こしし、字幕を修正して書き出します。",
      "nav.multicam.title": "話者カメラカット",
      "nav.multicam.subtitle": "トラック自動切替",
      "nav.multicam.description": "同期済みのカメラとマイクトラックを分析し、話者別の映像カットを作成します。",
      "nav.projectMedia.title": "プロジェクトメディア",
      "nav.projectMedia.subtitle": "検索・フィルター",
      "nav.projectMedia.description": "Premiereプロジェクトのメディアを検索し、場所、状態、拡張子で絞り込みます。",
      "nav.tts.subtitle": "GPU音声",
      "nav.tts.description": "GPU音声エンジンまたは外部プロバイダーで音声を生成します。",
      "nav.utility.title": "ユーティリティ",
      "nav.utility.subtitle": "整理ツール",
      "nav.utility.description": "プロジェクトフォルダー整理、オーディオ変換、画像切り抜き、クリップ拡大縮小ツールを開きます。",
      "nav.library.title": "ライブラリ",
      "nav.library.subtitle": "アセット",
      "nav.library.description": "ローカルフォルダーの動画、画像、音声アセットを検索して追加します。",
      "nav.videoAnalysis.title": "分析",
      "nav.videoAnalysis.subtitle": "動画の意味",
      "nav.videoAnalysis.description": "動画ファイルやフォルダーをフレーム単位で分析し、検出した意味シーンを再生します。",
      "videoAnalysis.title": "分析",
      "videoAnalysis.description": "動画のシーンと意味を見つけ、任意の区間をすぐ再生します。",
      "videoAnalysis.concurrency": "同時ジョブ 3",
      "videoAnalysis.addFile": "ファイル追加",
      "videoAnalysis.addFiles": "動画ファイル追加",
      "videoAnalysis.addFolder": "フォルダー選択",
      "videoAnalysis.start": "分析開始",
      "videoAnalysis.list": "分析リスト",
      "videoAnalysis.clear": "リストを空にする",
      "videoAnalysis.empty.title": "分析する動画を追加してください",
      "videoAnalysis.empty.description": "1つのファイル、複数ファイル、またはフォルダーを選択できます。",
      "videoAnalysis.preview": "プレビュー",
      "videoAnalysis.preview.empty": "再生する動画がありません",
      "videoAnalysis.preview.help": "リストから確認済みの動画を選択してください。",
      "videoAnalysis.playScene": "選択区間を再生",
      "videoAnalysis.selectedScene": "選択シーン",
      "videoAnalysis.scene.empty": "シーンが選択されていません",
      "videoAnalysis.scene.help": "分析後にタイムラインのシーンブロックを選択してください。",
      "videoAnalysis.playRange": "この区間を再生",
      "videoAnalysis.summary": "全体要約",
      "videoAnalysis.timeline": "分析タイムライン",
      "videoAnalysis.readonly": "クリック・ドラッグで移動",
      "videoAnalysis.fit": "全体表示",
      "videoAnalysis.timeline.empty": "分析タイムラインは空です",
      "videoAnalysis.timeline.help": "分析が完了するとフレーム、シーン、音声トラックが表示されます。",
      "videoAnalysis.cancel": "ジョブをキャンセル",
      "videoAnalysis.export": "結果を書き出す",
      "nav.media.title": "写真・メディア",
      "nav.media.subtitle": "検索",
      "nav.media.description": "写真とメディアを検索し、タイムライン用ファイルとして保存します。",
      "nav.effect.title": "エフェクト",
      "nav.effect.subtitle": "エフェクト・プリセット",
      "nav.effect.description": "Premiereのエフェクトとプリセットを検索し、選択したクリップに適用します。",
      "nav.paste.subtitle": "最近のスクリーンショット",
      "nav.paste.label": "最近のスクリーンショットを選択",
      "nav.paste.description": "最近のスクリーンショットを選択して現在のタイムラインに追加します。",
      "nav.settings.title": "設定",
      "nav.settings.description": "TF agentの接続、音声、メディア設定を開きます。",
      "settings.title": "設定",
      "settings.intro": "アカウント、Codex CLI、Paste、メディア、クラウドTTS APIを管理します。",
      "settings.close": "閉じる",
      "settings.tabs.aria": "設定カテゴリ",
      "settings.tabs.setup": "インストール",
      "settings.tabs.general": "一般",
      "settings.tabs.account": "アカウント",
      "settings.tabs.api": "API接続",
      "settings.license.heading": "Trend Finderアカウント",
      "settings.license.intro": "初回利用にはインターネット接続が必要です。サイトで作成した10分間有効なコードでこのPCを接続します。メールアドレスとパスワードはプラグインに入力しません。",
      "settings.license.pairingCode": "接続コード",
      "settings.license.pairingPlaceholder": "サイトで発行された接続コード",
      "settings.license.pairingHelp": "コードは10分間に1回だけ使用でき、送信後すぐに入力欄から消去されます。",
      "settings.license.deviceName": "このPCの名前",
      "settings.license.devicePlaceholder": "例: 編集室PC",
      "settings.license.deviceHelp": "サイトのデバイス管理画面で識別できる名前を使用してください。",
      "settings.license.pair": "このPCを接続",
      "settings.license.refresh": "今すぐ再確認",
      "settings.license.checking": "確認中…",
      "settings.license.checked": "確認完了",
      "settings.license.disconnect": "接続解除",
      "settings.license.expiresAt": "利用期限",
      "settings.license.lastVerifiedAt": "最後のオンライン確認",
      "settings.license.offlineGraceEndsAt": "オフライン利用終了",
      "settings.license.openAccount": "接続コード発行・デバイス管理",
      "settings.license.enforcement.on": "有料機能の実行時にライセンス確認が適用されます。",
      "settings.license.enforcement.off": "準備段階では既存機能をロックしません。",
      "settings.license.codeRequired": "接続コードを入力してください。",
      "settings.license.disconnectConfirm": "このPCに保存された接続を解除しますか？ウェブの登録機器は残ります。登録枠を空けるにはウェブの機器管理を使用してください。",
      "settings.license.state.BOOTING": "確認中",
      "settings.license.state.BACKEND_UNCONFIGURED": "サーバー準備中",
      "settings.license.state.UNLINKED": "未接続",
      "settings.license.state.PAIRING": "接続中",
      "settings.license.state.ACTIVE_ONLINE": "オンライン接続済み",
      "settings.license.state.ACTIVE_OFFLINE": "一時オフライン利用",
      "settings.license.state.ENTITLEMENT_REQUIRED": "利用権限が必要",
      "settings.license.state.NOT_STARTED": "利用開始前",
      "settings.license.state.EXPIRED": "利用期限切れ",
      "settings.license.state.SUSPENDED": "利用停止",
      "settings.license.state.REVOKED": "デバイス接続解除",
      "settings.license.state.DEVICE_LIMIT": "PC上限に到達",
      "settings.license.state.REPLACEMENT_LIMIT": "交換上限に到達",
      "settings.license.state.SESSION_EXPIRED": "セッション期限切れ",
      "settings.license.state.OFFLINE_EXPIRED": "オフライン期限切れ",
      "settings.license.state.CLOCK_INVALID": "システム時刻を確認",
      "settings.license.state.SECURE_STORAGE_UNAVAILABLE": "安全な保存領域を利用不可",
      "settings.license.state.SERVICE_ERROR": "確認失敗",
      "settings.license.message.BOOTING": "保存されたライセンス状態を確認しています。",
      "settings.license.message.BACKEND_UNCONFIGURED": "ライセンスサーバーへの接続を準備中です。",
      "settings.license.message.UNLINKED": "Trend Finderサイトで接続コードを作成し、このPCを接続してください。",
      "settings.license.message.ACTIVE_ONLINE": "オンラインライセンス確認が完了しました。",
      "settings.license.message.ACTIVE_OFFLINE": "ネットワーク障害のため一時利用中です。表示された期限までにオンラインで再確認してください。",
      "settings.license.message.ENTITLEMENT_REQUIRED": "Premiereプラグインの利用権限が必要です。",
      "settings.license.message.NOT_STARTED": "利用開始日前です。",
      "settings.license.message.EXPIRED": "利用期間が終了しました。",
      "settings.license.message.SUSPENDED": "利用が一時停止されています。管理者にお問い合わせください。",
      "settings.license.message.REVOKED": "このPCの利用権限が解除されました。",
      "settings.license.message.DEVICE_LIMIT": "有効なPC数の上限に達しました。サイトで既存PCを解除してください。",
      "settings.license.message.REPLACEMENT_LIMIT": "過去30日間のPC交換上限5回に達しました。",
      "settings.license.message.SESSION_EXPIRED": "接続セッションの期限が切れました。新しいコードを発行してください。",
      "settings.license.message.OFFLINE_EXPIRED": "オフライン利用時間が終了しました。インターネットに接続して再確認してください。",
      "settings.license.message.CLOCK_INVALID": "システム時刻が前回の確認時刻より戻っています。オンライン確認が必要です。",
      "settings.license.message.SECURE_STORAGE_UNAVAILABLE": "このOSでは安全なライセンス保存領域を利用できません。",
      "settings.license.message.SERVICE_ERROR": "ライセンス状態を確認できませんでした。しばらくしてから再試行してください。",
      "settings.codex.heading": "Codex CLI",
      "settings.codex.intro": "インストール済みのCodex CLIとログイン接続状態を確認します。アカウント情報は表示・保存しません。",
      "settings.codex.check": "接続状態を確認",
      "settings.codex.idle": "未確認",
      "settings.codex.checking": "確認中",
      "settings.codex.connected": "接続済み",
      "settings.codex.notInstalled": "未インストール",
      "settings.codex.loginRequired": "ログインが必要",
      "settings.codex.failed": "確認失敗",
      "settings.language.heading": "インターフェース言語",
      "settings.language.label": "UI言語",
      "settings.language.help": "選択した言語はすぐに適用され、\u200bこのPCに保存されます。",
      "settings.language.applied": "言語を適用しました。",
      "settings.paste.heading": "Paste",
      "settings.paste.limit.label": "表示するスクリーンショット数",
      "settings.paste.limit.help": "Pasteを開いたときに新しい順で表示する件数です。最大10件まで選択できます。",
      "settings.media.heading": "写真・メディアAPI",
      "settings.tts.heading": "クラウドTTS API",
      "settings.tts.intro": "TypecastとElevenLabsのキーを\u200bこのPCのCEPローカル設定に保存し、\u200b公式の音声一覧APIで接続を確認します。",
      "settings.key.placeholder": "保存済みのキーを維持するか、新しいキーを入力",
      "settings.save": "保存",
      "settings.delete": "削除",
      "settings.test": "接続テスト",
      "settings.testAll": "すべての接続をテスト",
      "settings.testTypecast": "Typecastの接続を確認",
      "settings.testElevenLabs": "ElevenLabsの接続を確認",
      "settings.manageKey": "キー発行・管理",
      "settings.manageKey.pexels": "Pexels APIキーの発行・管理ページを開く",
      "settings.manageKey.pixabay": "Pixabay APIキーの発行・管理ページを開く",
      "settings.manageKey.typecast": "Typecast APIキーの発行・管理ページを開く",
      "settings.manageKey.elevenlabs": "ElevenLabs APIキーの発行・管理ページを開く",
      "settings.media.privacy": "APIキーはローカル設定に保存され、\u200b完全な値がログに表示されることはありません。",
      "settings.media.saved": "写真・メディアAPIキー設定を保存しました。",
      "settings.media.deleted": "写真・メディアAPIキーを削除しました。",
      "settings.media.saveFailed": "APIキーを保存できませんでした: {detail}",
      "settings.connection.noStoredKeys": "テストするAPIキーがありません。先にキーを保存してください。",
      "settings.connection.checking": "接続をテストしています。",
      "settings.connection.partialFailed": "一部の接続テストに失敗しました: {detail}",
      "settings.connection.success": "接続テストに成功しました: {detail}",
      "settings.tts.ready": "キーを入力してから、\u200b保存または接続テストを実行してください。",
      "settings.tts.saved": "クラウドTTS APIキーを保存しました。",
      "settings.tts.deleted": "クラウドTTS APIキーを削除しました。",
      "settings.tts.noKeys": "テストするAPIキーがありません。先にキーを入力してください。",
      "settings.tts.checkFailed": "接続確認に失敗しました: {detail}",
      "settings.tts.checkSucceeded": "接続確認に成功しました: {detail}",
      "settings.tts.providerNoKey": "APIキーがありません。",
      "settings.tts.authenticationFailed": "APIキーが無効です。",
      "settings.tts.permissionDenied": "APIキーの権限またはIP許可リストを確認してください。",
      "settings.tts.rateLimited": "リクエスト上限を超えました。しばらくしてから再試行してください。",
      "settings.tts.providerUnavailable": "サービスが一時的に応答していません。",
      "settings.tts.requestTimeout": "接続がタイムアウトしました。",
      "settings.tts.networkError": "ネットワーク接続を確認してください。",
      "settings.tts.invalidResponse": "サービスの応答を確認できませんでした。",
      "settings.tts.runtimeUnavailable": "CEPネットワークランタイムを使用できません。",
      "settings.tts.connectionFailed": "接続に失敗しました。",
      "settings.tts.voiceCount": "{count}件",
      "status.unconfigured": "未設定",
      "status.disconnected": "未接続",
      "status.checkRequired": "確認が必要",
      "status.noKey": "キーなし",
      "status.checking": "確認中",
      "status.connecting": "接続中",
      "status.connected": "接続済み",
      "status.connectionFailed": "接続失敗",
      "status.stored": "保存済み"
    }
  };

  var DYNAMIC_KEYS = {
    "미설정": "status.unconfigured",
    "미연결": "status.disconnected",
    "확인 필요": "status.checkRequired",
    "키 없음": "status.noKey",
    "확인 중": "status.checking",
    "연결 중": "status.connecting",
    "연결중": "status.connecting",
    "연결됨": "status.connected",
    "연결 실패": "status.connectionFailed",
    "저장됨": "status.stored",
    "TF agent 로딩 중": "boot.loading.title",
    "패널 UI를 초기화하고 있습니다.": "boot.loading.message",
    "패널 스크립트 오류": "errors.panelScriptTitle",
    "패널 비동기 오류": "errors.panelAsyncTitle",
    "TF agent 초기화 실패": "errors.initializationTitle"
  };

  var DYNAMIC_EXACT_KEYS = {
    "API 키는 로컬 설정에 저장되며 로그에 전체 값이 표시되지 않습니다.": "settings.media.privacy",
    "사진/미디어 API 키 설정을 저장했습니다.": "settings.media.saved",
    "사진/미디어 API 키를 삭제했습니다.": "settings.media.deleted",
    "테스트할 API 키가 없습니다. 먼저 키를 저장하세요.": "settings.connection.noStoredKeys",
    "연결 테스트 중입니다.": "settings.connection.checking",
    "키를 입력한 뒤 저장하거나 연결 테스트를 실행하세요.": "settings.tts.ready",
    "클라우드 TTS API 키를 저장했습니다.": "settings.tts.saved",
    "클라우드 TTS API 키를 삭제했습니다.": "settings.tts.deleted",
    "테스트할 API 키가 없습니다. 먼저 키를 입력하세요.": "settings.tts.noKeys"
  };

  var DYNAMIC_PREFIX_KEYS = {
    "API 키 저장에 실패했습니다: ": "settings.media.saveFailed",
    "연결 테스트 일부 실패: ": "settings.connection.partialFailed",
    "연결 테스트 성공: ": "settings.connection.success",
    "연결 확인 실패: ": "settings.tts.checkFailed",
    "연결 확인 성공: ": "settings.tts.checkSucceeded"
  };

  var DYNAMIC_DETAIL_KEYS = {
    "API 키가 없습니다.": "settings.tts.providerNoKey",
    "API 키가 유효하지 않습니다.": "settings.tts.authenticationFailed",
    "API 키 권한 또는 IP 허용 목록을 확인하세요.": "settings.tts.permissionDenied",
    "요청 한도를 초과했습니다. 잠시 후 다시 시도하세요.": "settings.tts.rateLimited",
    "서비스가 일시적으로 응답하지 않습니다.": "settings.tts.providerUnavailable",
    "연결 시간이 초과되었습니다.": "settings.tts.requestTimeout",
    "네트워크 연결을 확인하세요.": "settings.tts.networkError",
    "서비스 응답을 확인하지 못했습니다.": "settings.tts.invalidResponse",
    "CEP 네트워크 런타임을 사용할 수 없습니다.": "settings.tts.runtimeUnavailable",
    "연결에 실패했습니다.": "settings.tts.connectionFailed"
  };

  var LEGACY_ENTRIES = [
    ["shell.detail.aria", "세부 설정", "Tool details", "機能の詳細"],
    ["frame.panel.aria", "현재 프레임 AI 이미지", "Current frame AI image", "現在のフレームのAI画像"],
    ["frame.status.initial", "현재 프레임을 캡처하고 imagegen2 결과를 새 이미지 자산으로 추가합니다. 원본 클립은 덮어쓰지 않습니다.", "Capture the current frame and add the imagegen2 result as a new image asset. Source clips are never overwritten.", "現在のフレームを取得し、\u200bimagegen2の結果を\u200b新しい画像として追加します。\u200b元のクリップは上書きしません。"],
    ["frame.mode.safeAsset", "new image asset · not overwrite", "new image asset · no overwrite", "新規画像アセット・上書きなし", "새 이미지 자산 · 덮어쓰기 안 함"],
    ["frame.prompt.label", "이미지 수정 요청", "Image edit request", "画像編集の指示"],
    ["frame.prompt.placeholder", "예: 현재 장면을 더 영화적인 조명으로 바꾸고, 배경은 유지해줘.", "Example: Give the current scene more cinematic lighting while keeping the background.", "例: 背景はそのままに、現在のシーンをより映画的な照明にしてください。"],
    ["frame.reference.title", "인물 참고 이미지", "Character reference images", "人物の参考画像"],
    ["frame.reference.help", "파일명을 인물 ID로 사용해 얼굴·헤어·의상 일관성을 유지합니다.", "File names identify characters so faces, hair, and outfits stay consistent.", "ファイル名を人物IDとして顔・髪型・衣装の一貫性を保ちます。"],
    ["frame.reference.add", "참고 이미지 추가", "Add references", "参考画像を追加"],
    ["frame.reference.empty", "선택한 참고 이미지가 없습니다. 원본 프레임만으로도 생성할 수 있습니다.", "No reference images selected. You can still generate from the source frame.", "参考画像は選択されていません。元フレームだけでも生成できます。"],
    ["frame.aspect.label", "이미지 비율", "Image ratio", "画像比率"],
    ["frame.aspect.landscape", "가로형 (16:9)", "Landscape (16:9)", "横長 (16:9)"],
    ["frame.aspect.portrait", "세로형 (9:16)", "Portrait (9:16)", "縦長 (9:16)"],
    ["frame.concurrent", "동시 생성", "Generate concurrently", "同時生成"],
    ["frame.concurrent.count", "생성 수", "Image count", "生成数"],
    ["frame.count.one", "1장", "1 image", "1枚"],
    ["frame.count.many", "{count}장", "{count} images", "{count}枚"],
    ["frame.results.aria", "동시 생성 결과", "Concurrent generation results", "同時生成結果"],
    ["frame.generate", "AI 이미지 생성", "Generate AI image", "AI画像を生成"],
    ["frame.generate.disabled", "먼저 현재 프레임을 가져오세요.", "Capture the current frame first.", "先に現在のフレームを取得してください。"],
    ["frame.preview.aria", "프레임 AI 이미지 미리보기", "Frame AI image preview", "フレームAI画像のプレビュー"],
    ["frame.source.title", "원본 프레임", "Source frame", "元のフレーム"],
    ["frame.source.empty", "프레임 없음", "No frame", "フレームなし"],
    ["frame.source.help", "현재 프레임 가져오기를 누르면 여기에 표시됩니다.", "Select Capture frame to show it here.", "「フレームを取得」を押すと、ここに表示されます。"],
    ["frame.result.title", "생성 결과", "Generated result", "生成結果"],
    ["frame.result.empty", "결과 없음", "No result", "結果なし"],
    ["frame.result.help", "요청을 입력하고 AI 이미지 생성을 실행하세요.", "Enter a request and generate an AI image.", "指示を入力してAI画像を生成してください。"],
    ["frame.capture", "프레임 가져오기", "Capture frame", "フレームを取得"],
    ["frame.capture.title", "현재 playhead 프레임을 가져옵니다.", "Capture the frame at the current playhead.", "現在の再生ヘッド位置のフレームを取得します。"],
    ["frame.add", "타임라인에 추가", "Add to timeline", "タイムラインに追加"],
    ["frame.add.disabled", "검증된 imagegen2 결과가 필요합니다.", "A validated imagegen2 result is required.", "検証済みのimagegen2結果が必要です。"],
    ["frame.autoAdd", "결과가 준비되면 자동으로 타임라인에 추가", "Automatically add to the timeline when ready", "準備ができたら自動的にタイムラインへ追加"],
    ["auto.title", "자동 편집", "Auto edit", "自動編集"],
    ["auto.intro", "각 단계를 직접 실행하고 결과를 확인합니다.", "Run each step and review the result.", "各ステップを実行して結果を確認します。"],
    ["auto.target", "작업 대상", "Target", "作業対象"],
    ["auto.notChecked", "아직 확인하지 않음", "Not checked yet", "未確認"],
    ["auto.waiting", "대기", "Waiting", "待機"],
    ["auto.refresh", "대상 확인", "Check target", "対象を確認"],
    ["auto.refresh.aria", "활성 시퀀스 새로고침", "Refresh active sequence", "アクティブシーケンスを更新"],
    ["auto.stages.aria", "자동 편집 단계", "Auto edit stages", "自動編集のステップ"],
    ["auto.stage.analyze", "분석", "Analyze", "分析"],
    ["auto.stage.proposal", "편집안", "Edit plan", "編集案"],
    ["auto.stage.apply", "적용", "Apply", "適用"],
    ["auto.notRun", "아직 실행하지 않음", "Not run yet", "未実行"],
    ["auto.status.initial", "분석 버튼을 누를 때만 작업을 시작합니다.", "Work starts only when you select Analyze.", "「分析」を押したときだけ処理を開始します。"],
    ["auto.analysis.title", "시퀀스 분석", "Sequence analysis", "シーケンス分析"],
    ["auto.analysis.help", "버튼을 누르면 현재 활성 시퀀스를 확인하고 분석합니다.", "Select the button to inspect and analyze the active sequence.", "ボタンを押すと、現在のアクティブシーケンスを確認して分析します。"],
    ["auto.analysis.run", "현재 시퀀스 확인 및 분석", "Inspect and analyze current sequence", "現在のシーケンスを確認・分析"],
    ["auto.gate.help", "분석 또는 대상 확인 버튼을 누를 때만 Premiere 상태를 읽습니다.", "Premiere state is read only when you select Analyze or Check target.", "「分析」または「対象を確認」を押したときだけPremiereの状態を読み取ります。"],
    ["auto.summary.aria", "자동 편집 분석 요약", "Auto edit analysis summary", "自動編集の分析概要"],
    ["auto.metric.clips", "클립", "Clips", "クリップ"],
    ["auto.metric.candidates", "편집 후보", "Edit candidates", "編集候補"],
    ["auto.metric.original", "원본 길이", "Original duration", "元の長さ"],
    ["auto.metric.estimated", "예상 길이", "Estimated duration", "予想時間"],
    ["auto.metric.removal", "제거 예정", "Planned removal", "削除予定"],
    ["auto.metric.applied", "적용 결과", "Applied duration", "適用後の長さ"],
    ["auto.candidates.aria", "편집 후보 구성", "Edit candidate composition", "編集候補の構成"],
    ["auto.keep.percent", "유지 50%", "Keep 50%", "維持 50%"],
    ["auto.remove.percent", "제거 32%", "Remove 32%", "削除 32%"],
    ["auto.move.percent", "재배치 18%", "Reposition 18%", "再配置 18%"],
    ["auto.toProposal", "편집안 설정으로", "Open edit plan", "編集案の設定へ"],
    ["sequence.refresh", "시퀀스 목록 갱신", "Refresh sequence list", "シーケンス一覧を更新"],
    ["sequence.use", "이 시퀀스로 작업", "Use this sequence", "このシーケンスで作業"],
    ["sequence.empty.title", "‘시퀀스 목록 갱신’을 눌러 작업할 시퀀스를 불러오세요.", "Select Refresh sequence list to load a sequence.", "「シーケンス一覧を更新」を押して作業するシーケンスを読み込んでください。"],
    ["silence.sequence.aria", "무음 제거 작업 시퀀스", "Silence removal sequence", "無音削除の作業シーケンス"],
    ["subtitle.sequence.aria", "자막 작업 시퀀스", "Subtitle sequence", "字幕の作業シーケンス"],
    ["multicam.sequence.aria", "화자 카메라 컷 작업 시퀀스", "Speaker camera cut sequence", "話者カメラカットの作業シーケンス"],
    ["multicam.sequence.title", "선택한 시퀀스를 열고 화자 카메라 컷 트랙을 인식합니다.", "Open the selected sequence and detect its speaker camera cut tracks.", "選択したシーケンスを開き、話者カメラカットトラックを認識します。"],
    ["project.summary.aria", "프로젝트 미디어 요약", "Project media summary", "プロジェクトメディアの概要"],
    ["project.title", "프로젝트 미디어", "Project media", "プロジェクトメディア"],
    ["project.intro", "Premiere 프로젝트의 영상·이미지·디자인 항목과 소스 범위를 탐색합니다.", "Browse video, image, and design items in the Premiere project with their source ranges.", "Premiereプロジェクトの\u200b動画・画像・デザイン項目と\u200bソース範囲を確認します。"],
    ["project.counts.aria", "프로젝트 미디어 집계", "Project media totals", "プロジェクトメディアの集計"],
    ["project.total", "전체 미디어", "All media", "すべてのメディア"],
    ["project.extensions", "확장자", "Extensions", "拡張子"],
    ["project.offline", "오프라인", "Offline", "オフライン"],
    ["common.refresh", "새로고침", "Refresh", "更新"],
    ["project.refresh.title", "현재 Premiere 프로젝트 미디어를 다시 읽기", "Reload media from the current Premiere project", "現在のPremiereプロジェクトのメディアを再読み込み"],
    ["project.filters.aria", "프로젝트 미디어 필터와 정렬", "Project media filters and sorting", "プロジェクトメディアのフィルターと並べ替え"],
    ["project.search.label", "이름, 프로젝트 위치 또는 파일 경로 검색", "Search name, project location, or file path", "名前、プロジェクト内の場所、ファイルパスを検索"],
    ["project.search.placeholder", "프로젝트 미디어 검색", "Search project media", "プロジェクトメディアを検索"],
    ["project.extension.help", "확장자 필터 · 여러 개 선택 가능", "Extension filter · multiple selections allowed", "拡張子フィルター・複数選択可"],
    ["project.extension.none", "발견된 확장자 0개", "No extensions found", "拡張子は見つかりませんでした"],
    ["project.extension.all", "전체 확장자", "All extensions", "すべての拡張子"],
    ["common.zero.count", "0개", "0", "0件"],
    ["project.location", "프로젝트 위치", "Project location", "プロジェクト内の場所"],
    ["common.status", "상태", "Status", "状態"],
    ["common.sort", "정렬", "Sort", "並べ替え"],
    ["common.ascending", "오름차순", "Ascending", "昇順"],
    ["project.sort.aria", "정렬 방향: 오름차순", "Sort direction: ascending", "並べ替え方向: 昇順"],
    ["project.sort.title", "정렬 방향 바꾸기", "Change sort direction", "並べ替え方向を変更"],
    ["project.shown", "개 표시", " shown", "件表示"],
    ["common.resetFilters", "필터 초기화", "Reset filters", "フィルターをリセット"],
    ["project.noProject", "열린 Premiere 프로젝트가 없습니다.", "No Premiere project is open.", "開いているPremiereプロジェクトが\u200bありません。"],
    ["project.list.aria", "프로젝트 미디어 목록", "Project media list", "プロジェクトメディア一覧"],
    ["common.name", "이름", "Name", "名前"],
    ["common.format", "형식", "Format", "形式"],
    ["common.filePath", "파일 경로", "File path", "ファイルパス"],
    ["common.sourceRange", "소스 범위", "Source range", "ソース範囲"],
    ["common.location", "위치", "Location", "場所"],
    ["nav.collapse.title", "기능 메뉴 접기", "Collapse tools menu", "機能メニューを折りたたむ"],
    ["tts.providers.aria", "TTS 음성 공급자", "TTS voice providers", "TTS音声プロバイダー"],
    ["tts.provider.local", "로컬 GPU · 10개 음성", "Local GPU · 10 voices", "ローカルGPU・10音声"],
    ["tts.provider.cloud", "클라우드 음성 카탈로그", "Cloud voice catalog", "クラウド音声カタログ"],
    ["tts.provider.shared", "저장·공유 음성 카탈로그", "Saved and shared voice catalog", "保存・共有音声カタログ"],
    ["tts.engine.aria", "TTS 엔진 상태", "TTS engine status", "TTSエンジンの状態"],
    ["tts.engine.title", "TTS 엔진", "TTS engine", "TTSエンジン"],
    ["tts.engine.required", "TTS 엔진 준비 필요", "TTS engine setup required", "TTSエンジンの準備が必要"],
    ["tts.gpuOnly", "GPU 전용", "GPU only", "GPU専用"],
    ["tts.noCpu", "CPU fallback 없음", "No CPU fallback", "CPUフォールバックなし"],
    ["common.checkStatus", "상태 확인", "Check status", "状態を確認"],
    ["tts.install", "TTS 엔진 설치/복구", "Install or repair TTS engine", "TTSエンジンをインストール・修復"],
    ["tts.workflow.aria", "TTS 작업", "TTS workflow", "TTS作業"],
    ["tts.tab.voice", "음성", "Voice", "音声"],
    ["tts.tab.generate", "생성", "Generate", "生成"],
    ["tts.tab.results", "결과", "Results", "結果"],
    ["tts.selected.aria", "현재 선택 음성", "Selected voice", "現在選択中の音声"],
    ["tts.selected.label", "선택된 음성", "Selected voice", "選択中の音声"],
    ["tts.voice.seoyun", "서윤", "Seoyun", "ソユン"],
    ["tts.voice.femaleActor", "여자 성우", "Female voice actor", "女性声優"],
    ["tts.sample", "샘플 문구", "Sample text", "サンプルテキスト"],
    ["tts.selected.summary", "F1 · 서윤 · 여자 성우", "F1 · Seoyun · Female voice actor", "F1・ソユン・女性声優"],
    ["tts.preview", "미리듣기", "Preview", "試聴"],
    ["tts.quickChange", "빠른 음성 변경", "Quick voice change", "音声をすばやく変更"],
    ["tts.voiceList.open", "음성 목록", "Voice list", "音声一覧"],
    ["tts.catalog.aria", "TTS 음성 선택", "TTS voice selection", "TTS音声の選択"],
    ["tts.catalog.title", "음성 선택", "Select voice", "音声を選択"],
    ["tts.catalog.count", "표시 10 / 10개", "Showing 10 / 10", "10 / 10件を表示"],
    ["tts.search.label", "음성 검색", "Search voices", "音声を検索"],
    ["tts.search.placeholder", "음성 이름 또는 코드 검색", "Search voice name or code", "音声名またはコードを検索"],
    ["tts.filters.aria", "Supertonic 음성 필터", "Supertonic voice filters", "Supertonic音声フィルター"],
    ["common.all", "전체", "All", "すべて"],
    ["common.female", "여성", "Female", "女性"],
    ["common.male", "남성", "Male", "男性"],
    ["tts.catalog.status", "Supertonic 3 · 로컬 GPU", "Supertonic 3 · Local GPU", "Supertonic 3・ローカルGPU"],
    ["tts.list.aria", "TTS 음성 목록", "TTS voice list", "TTS音声一覧"],
    ["tts.voice.minseo", "민서", "Minseo", "ミンソ"],
    ["tts.voice.jia", "지아", "Jia", "ジア"],
    ["tts.voice.harin", "하린", "Harin", "ハリン"],
    ["tts.voice.naeun", "나은", "Naeun", "ナウン"],
    ["tts.voice.jihun", "지훈", "Jihun", "ジフン"],
    ["tts.voice.maleActor", "남자 성우", "Male voice actor", "男性声優"],
    ["tts.voice.dohyeon", "도현", "Dohyeon", "ドヒョン"],
    ["tts.voice.minjun", "민준", "Minjun", "ミンジュン"],
    ["tts.voice.seojun", "서준", "Seojun", "ソジュン"],
    ["tts.voice.hyeonu", "현우", "Hyeonu", "ヒョヌ"],
    ["utility.tabs.aria", "유틸리티 서브탭", "Utility subtabs", "ユーティリティのサブタブ"],
    ["utility.folder", "폴더 정리", "Organize folders", "フォルダー整理"],
    ["utility.zoom", "확대/축소", "Zoom / Pan", "拡大・縮小"],
    ["utility.zoom.description", "선택 클립 배율과 위치 조절", "Adjust selected clip scale and position", "選択クリップの倍率と位置を調整"],
    ["utility.audio", "오디오", "Audio", "オーディオ"],
    ["utility.folder.aria", "폴더 정리 프로젝트 상태", "Folder organization project status", "フォルダー整理のプロジェクト状態"],
    ["utility.folder.title", "프로젝트 폴더 정리", "Organize project folders", "プロジェクトフォルダーを整理"],
    ["utility.folder.intro", "프로젝트, 시퀀스, 영상 순서로 Project panel 항목을 미리 검토하고 정리합니다.", "Preview and organize Project panel items in project, sequence, and video order.", "プロジェクト、シーケンス、映像の順にProjectパネル項目をプレビューして整理します。"],
    ["utility.method", "정리 방식 안내", "Organization method", "整理方法の案内"],
    ["utility.scan", "프로젝트 스캔", "Scan project", "プロジェクトをスキャン"],
    ["common.project", "프로젝트", "Project", "プロジェクト"],
    ["common.waiting", "대기 중", "Waiting", "待機中"],
    ["utility.itemCount", "항목 수", "Items", "項目数"],
    ["utility.criteria", "정리 기준", "Organization rules", "整理基準"],
    ["utility.byExtension", "번호별", "Numbered", "番号順"],
    ["utility.lastResult", "마지막 결과", "Last result", "前回の結果"],
    ["utility.previewRequired", "미리보기 필요", "Preview required", "プレビューが必要"],
    ["utility.work.aria", "폴더 정리 작업", "Folder organization task", "フォルダー整理作業"],
    ["utility.previewResults", "미리보기 결과", "Preview results", "プレビュー結果"],
    ["utility.advanced.title", "번호별 폴더 정리 설정", "Numbered folder organization", "番号順フォルダー整理設定"],
    ["utility.advanced.intro", "사용 중인 종류만 우선순위대로 1번부터 연속 정리합니다.", "Number only the categories in use, continuously from 1 in priority order.", "使用中の種類だけを優先順に1番から連番で整理します。"],
    ["utility.defaultRule", "기본 기준 · 번호", "Default rule · number", "既定ルール・番号"],
    ["utility.folderName", "정리 폴더 이름", "Organization folder name", "整理フォルダー名"],
    ["utility.folderName.help", "번호별 하위 폴더를 담을 최상위 폴더입니다.", "Top-level folder containing numbered subfolders.", "番号順のサブフォルダーをまとめる最上位フォルダーです。"],
    ["utility.advanced.aria", "폴더 정리 고급 옵션", "Advanced folder organization options", "フォルダー整理の詳細オプション"],
    ["utility.reuse", "기존 정리 폴더 다시 사용", "Reuse existing organization folder", "既存の整理フォルダーを再利用"],
    ["utility.reuse.help", "반복 실행할 때 새 번호 폴더 대신 기존 폴더에 이어 정리합니다.", "Reuse the existing folder instead of creating another numbered folder.", "繰り返し実行するとき、新しい連番フォルダーではなく既存フォルダーに続けて整理します。"],
    ["utility.keepSequences", "시퀀스는 현재 위치 유지", "Keep sequences in place", "シーケンスは現在位置を維持"],
    ["utility.keepSequences.help", "편집 중인 시퀀스 구조는 건드리지 않고 미디어 항목만 정리합니다.", "Organize only media items without changing sequence structure.", "編集中のシーケンス構造は変更せず、メディア項目だけを整理します。"],
    ["utility.pathless", "경로 없는 항목은 현재 폴더명 사용", "Use current folder name for items without paths", "パスのない項目は現在のフォルダー名を使用"],
    ["utility.pathless.help", "경로 없음 표시 대신 Project panel의 상위 폴더명으로 분류합니다.", "Classify by the parent folder name in the Project panel instead of showing no path.", "「パスなし」ではなくProjectパネルの親フォルダー名で分類します。"],
    ["utility.keepFolders", "기존 Project 폴더도 함께 보관", "Keep existing Project folders", "既存のProjectフォルダーも保持"],
    ["utility.keepFolders.help", "루트의 기존 폴더를 정리 폴더 안의 ‘기존 폴더’로 모읍니다.", "Move existing root folders into Existing folders inside the organization folder.", "ルートの既存フォルダーを整理フォルダー内の「既存フォルダー」にまとめます。"],
    ["utility.removeEmptyFolders", "빈 폴더 제거", "Remove empty folders", "空のフォルダーを削除"],
    ["utility.removeEmptyFolders.help", "정리 적용 후 내용이 없는 Project 폴더를 하위 폴더부터 제거합니다.", "After organizing, remove empty Project folders from the deepest level first.", "整理後、空のProjectフォルダーを下位階層から削除します。"],
    ["utility.preview.aria", "폴더 정리 미리보기 실행", "Run folder organization preview", "フォルダー整理のプレビューを実行"],
    ["utility.preview", "정리 미리보기", "Preview organization", "整理をプレビュー"],
    ["utility.noMove", "프로젝트 파일은 이동하지 않습니다. Project panel 변경 계획만 먼저 만듭니다.", "Project files are not moved. Only a Project panel change plan is created first.", "プロジェクトファイルは移動しません。まずProjectパネルの変更計画だけを作成します。"],
    ["utility.scan.empty", "스캔 완료: 0개 항목", "Scan complete: 0 items", "スキャン完了: 0項目"],
    ["library.sources.aria", "소스 폴더 및 드라이브", "Source folders and drives", "ソースフォルダーとドライブ"],
    ["library.sourceSelect.aria", "라이브러리 소스 선택", "Library source selection", "ライブラリソースの選択"],
    ["library.sourceFolders", "소스 폴더", "Source folders", "ソースフォルダー"],
    ["library.folder.none", "연결된 폴더가 없습니다.", "No folders are connected.", "接続されたフォルダーはありません。"],
    ["library.drives", "드라이브", "Drives", "ドライブ"],
    ["common.none", "없음", "None", "なし"],
    ["library.drive.none", "사용 가능한 드라이브가 없습니다.", "No drives are available.", "使用可能なドライブはありません。"],
    ["library.nodeRequired", "CEP Node 파일 접근이 필요합니다.", "CEP Node file access is required.", "CEP Nodeのファイルアクセスが必要です。"],
    ["library.drives.aria", "이 컴퓨터의 드라이브 목록", "Drives on this computer", "このコンピューターのドライブ一覧"],
    ["library.resizer.aria", "폴더 패널 크기 조절", "Resize folder panel", "フォルダーパネルのサイズを調整"],
    ["library.files.aria", "라이브러리 파일", "Library files", "ライブラリファイル"],
    ["library.search.placeholder", "파일 제목 검색", "Search file titles", "ファイルタイトルを検索"],
    ["library.favorites", "즐겨찾기 보기", "Show favorites", "お気に入りを表示"],
    ["library.favorites.title", "즐겨찾기에 저장한 파일만 보기", "Show only favorited files", "お気に入りに保存したファイルだけを表示"],
    ["library.pin", "현재 폴더 등록", "Add current folder", "現在のフォルダーを登録"],
    ["library.pin.title", "등록되지 않은 현재 폴더에서 사용할 수 있습니다.", "Available when the current folder is not registered.", "現在のフォルダーが未登録の場合に使用できます。"],
    ["library.up", "상위", "Up", "上へ"],
    ["library.root", "루트", "Root", "ルート"],
    ["library.status.initial", "파일을 선택하면 Premiere 프로젝트에 추가할 수 있습니다.", "Select a file to add it to the Premiere project.", "ファイルを選択するとPremiereプロジェクトに追加できます。"],
    ["library.empty", "폴더를 연결하거나 선택하세요.", "Connect or select a folder.", "フォルダーを接続または選択してください。"],
    ["library.pagination.aria", "자산 페이지", "Asset pages", "アセットページ"],
    ["common.previous", "이전", "Previous", "前へ"],
    ["common.next", "다음", "Next", "次へ"],
    ["library.thumb.aria", "목록 미리보기 크기", "List preview size", "一覧プレビューのサイズ"],
    ["library.thumb.title", "현재 최대 220픽셀 · 더블클릭하면 기본 크기로 복원", "Current maximum 220 px · double-click to reset", "現在の最大値220ピクセル・ダブルクリックで既定値に戻す"],
    ["library.view.aria", "자산 보기 방식", "Asset view", "アセット表示方式"],
    ["common.card", "카드형", "Cards", "カード"],
    ["common.card.current", "현재 카드형 보기", "Current card view", "現在はカード表示"],
    ["common.list", "리스트형", "List", "リスト"],
    ["common.list.switch", "리스트형 보기로 전환", "Switch to list view", "リスト表示に切り替え"],
    ["media.search.aria", "미디어 검색", "Media search", "メディア検索"],
    ["media.view.aria", "사진/미디어 보기", "Photo/media view", "写真・メディア表示"],
    ["common.search", "검색", "Search", "検索"],
    ["media.archive", "보관함", "Archive", "アーカイブ"],
    ["media.type.aria", "미디어 타입", "Media type", "メディアタイプ"],
    ["media.photo", "사진", "Photos", "写真"],
    ["media.video", "동영상", "Videos", "動画"],
    ["media.sticker", "스티커", "Stickers", "ステッカー"],
    ["media.query", "검색어", "Search terms", "検索語"],
    ["media.query.placeholder", "예: 영상, 인터뷰, 도시", "Example: footage, interview, city", "例: 映像、インタビュー、都市"],
    ["media.source", "소스", "Source", "ソース"],
    ["media.status.noKey", "API 키를 설정한 뒤 미디어를 검색하세요.", "Set an API key, then search for media.", "APIキーを設定してからメディアを検索してください。"],
    ["media.archive.empty", "보관함 0개", "Archive 0", "アーカイブ 0件"],
    ["media.results.empty", "검색어와 API 키를 확인한 뒤 검색하세요.", "Check the search terms and API key, then search.", "検索語とAPIキーを確認してから検索してください。"],
    ["media.display.aria", "미디어 결과 표시 설정", "Media result display settings", "メディア結果の表示設定"],
    ["media.cardSize.aria", "미디어 카드 및 썸네일 크기", "Media card and thumbnail size", "メディアカードとサムネイルのサイズ"],
    ["media.cardSize.title", "현재 작게 184픽셀 · 더블클릭하면 기본 크기로 복원", "Current small size 184 px · double-click to reset", "現在は小サイズ184ピクセル・ダブルクリックで既定値に戻す"],
    ["media.viewMode.aria", "미디어 결과 보기 방식", "Media result view", "メディア結果の表示方式"],
    ["frame.progress", "생성 진행", "Generation progress", "生成の進行状況"],
    ["frame.progress.help", "AI 이미지 생성이 시작되면 여기에 진행 상태가 표시됩니다.", "Generation progress appears here when AI image generation starts.", "AI画像の生成を開始すると、ここに進行状況が表示されます。"],
    ["common.zoom", "확대 보기", "Zoom", "拡大表示"],
    ["auto.progress.aria", "자동 편집 진행률", "Auto edit progress", "自動編集の進行状況"],
    ["common.cancelWork", "작업 취소", "Cancel task", "作業をキャンセル"],
    ["common.retry", "다시 시도", "Try again", "再試行"],
    ["common.stopWork", "작업 중지", "Stop task", "作業を停止"],
    ["auto.request.title", "편집 요청", "Edit request", "編集リクエスト"],
    ["auto.request.intro", "원하는 흐름을 적거나 기본 전략을 선택하세요.", "Describe the flow you want or choose a preset strategy.", "希望する流れを入力するか、基本戦略を選択してください。"],
    ["auto.direction", "편집 방향", "Edit direction", "編集方針"],
    ["auto.direction.placeholder", "예: 불필요한 구간은 줄이고 핵심 장면이 자연스럽게 이어지도록 편집해 줘", "Example: Shorten unnecessary sections and connect key scenes naturally.", "例: 不要な区間を短くし、重要なシーンが自然につながるように編集してください。"],
    ["auto.strategy.aria", "자동 편집 전략", "Auto edit strategy", "自動編集の戦略"],
    ["auto.strategy.natural", "자연스럽게", "Natural", "自然に"],
    ["auto.strategy.natural.help", "연결감과 호흡 유지", "Preserve continuity and pacing", "つながりと間を維持"],
    ["auto.strategy.fast", "빠른 전개", "Fast pace", "テンポよく"],
    ["auto.strategy.fast.help", "저신호 구간을 더 압축", "Compress low-signal sections further", "情報量の少ない区間をさらに圧縮"],
    ["auto.strategy.core", "핵심만", "Highlights only", "要点のみ"],
    ["auto.strategy.core.help", "확실한 장면만 유지", "Keep only strong scenes", "明確なシーンだけを維持"],
    ["auto.strategy.help", "전략은 안전 제약 안에서 후보의 우선순위만 바꿉니다.", "Strategies only reprioritize candidates within the safety constraints.", "戦略は安全制約の範囲内で候補の優先順位だけを変更します。"],
    ["auto.proposal.create", "편집안 만들기", "Create edit plan", "編集案を作成"],
    ["auto.toApply", "적용 검토로", "Review application", "適用の確認へ"],
    ["auto.preview.title", "편집안 미리보기", "Edit plan preview", "編集案のプレビュー"],
    ["auto.preview.help", "분석 후 편집안을 만들면 변경 계획을 확인할 수 있습니다.", "Create an edit plan after analysis to review the proposed changes.", "分析後に編集案を作成すると、変更計画を確認できます。"],
    ["auto.beforePreview", "미리보기 전", "Not previewed", "プレビュー前"],
    ["auto.legend.aria", "미리보기 범례", "Preview legend", "プレビューの凡例"],
    ["common.keep", "유지", "Keep", "維持"],
    ["common.remove", "제거", "Remove", "削除"],
    ["common.reposition", "재배치", "Reposition", "再配置"],
    ["auto.transition", "전환 지점", "Transition points", "切り替え位置"],
    ["auto.preview.description", "원본을 바꾸지 않고 영상과 오디오 트랙의 유지, 제거, 재배치 구간을 보여 줍니다.", "Show kept, removed, and repositioned video and audio ranges without changing the source.", "元の素材を変更せず、映像と音声トラックの維持・削除・再配置区間を表示します。"],
    ["auto.noProposal", "아직 편집안이 없습니다", "No edit plan yet", "編集案はまだありません"],
    ["auto.noProposal.help", "활성 시퀀스를 분석하고 편집안을 만들어 주세요.", "Analyze the active sequence and create an edit plan.", "アクティブシーケンスを分析して編集案を作成してください。"],
    ["auto.tracks.aria", "편집 계획 트랙", "Edit plan tracks", "編集計画のトラック"],
    ["auto.tracks.empty", "분석 후 검증된 편집안을 만들면 작업이 표시됩니다.", "Tasks appear after a validated edit plan is created.", "分析後に検証済みの編集案を作成すると作業内容が表示されます。"],
    ["common.confirmRequired", "확인 필요", "Confirmation required", "確認が必要"],
    ["auto.duration.aria", "편집안 길이 요약", "Edit plan duration summary", "編集案の長さの概要"],
    ["auto.sourcePreserved", "원본 구조는 변경하지 않습니다. 구조 편집 계획은 후속 트랜잭션 적용 단계 전까지 미리보기로만 보존됩니다.", "The source structure is not changed. Structural edits remain a preview until the later transactional apply step.", "元の構造は変更しません。構造編集計画は後続のトランザクション適用までプレビューとしてのみ保持されます。"],
    ["auto.finalApply", "최종 적용", "Final apply", "最終適用"],
    ["auto.finalApply.help", "검증한 편집안을 별도 작업 시퀀스에만 반영합니다.", "Apply the validated plan only to a separate working sequence.", "検証済みの編集案を別の作業シーケンスにのみ適用します。"],
    ["auto.apply.open", "작업 시퀀스에 적용", "Apply to working sequence", "作業シーケンスに適用"],
    ["auto.confirm.title", "작업 시퀀스에 편집안을 적용할까요?", "Apply the edit plan to the working sequence?", "編集案を作業シーケンスに適用しますか？"],
    ["auto.confirm.description", "현재 원본은 변경하지 않습니다. 최신 시퀀스 상태를 다시 확인한 뒤 별도 작업 시퀀스에만 적용합니다.", "The current source is not changed. The latest sequence state is checked again before applying only to a separate working sequence.", "現在の元シーケンスは変更しません。最新状態を再確認してから、別の作業シーケンスにのみ適用します。"],
    ["auto.confirm.target", "적용 대상", "Apply target", "適用対象"],
    ["auto.activeSequence", "현재 활성 시퀀스", "Current active sequence", "現在のアクティブシーケンス"],
    ["auto.confirm.notReady", "편집안 검증이 완료되어야 적용할 수 있습니다.", "The edit plan must be validated before it can be applied.", "編集案の検証が完了すると適用できます。"],
    ["common.cancel", "취소", "Cancel", "キャンセル"],
    ["auto.confirm.apply", "확인하고 실제 적용", "Confirm and apply edits", "確認して実際に適用"],
    ["utility.apply.help", "생성 폴더와 이동 항목을 검토한 뒤 정리를 적용하세요.", "Review created folders and moved items before applying the organization plan.", "作成するフォルダーと移動項目を確認してから整理を適用してください。"],
    ["utility.noPreview", "아직 미리보기 결과가 없습니다.", "No preview results yet.", "プレビュー結果はまだありません。"],
    ["utility.previewResults.aria", "폴더 정리 미리보기 결과", "Folder organization preview results", "フォルダー整理のプレビュー結果"],
    ["utility.createdFolders", "생성할 폴더", "Folders to create", "作成するフォルダー"],
    ["utility.plannedMoves", "이동 예정 항목", "Items to move", "移動予定の項目"],
    ["utility.previewFirst", "정리 미리보기를 먼저 실행하세요.", "Run the organization preview first.", "先に整理プレビューを実行してください。"],
    ["utility.previewMoves.help", "정리 미리보기 이후 이동 예정 항목을 확인할 수 있습니다.", "Items to move appear after the organization preview.", "整理プレビュー後に移動予定の項目を確認できます。"],
    ["utility.apply.aria", "폴더 정리 적용", "Apply folder organization", "フォルダー整理を適用"],
    ["utility.apply", "검토한 정리 적용", "Apply reviewed plan", "確認済みの整理を適用"],
    ["utility.apply.guard", "미리보기와 현재 Project panel 상태가 일치할 때만 적용됩니다.", "The plan is applied only when the preview still matches the current Project panel.", "プレビューと現在のProjectパネルの状態が一致する場合のみ適用されます。"],
    ["chapter.panel.aria", "챕터 마커", "Chapter markers", "チャプターマーカー"],
    ["chapter.title", "챕터 마커", "Chapter markers", "チャプターマーカー"],
    ["chapter.intro", "자막 탭 결과 또는 타임라인 캡션을 분석해 핵심 구간 마커를 계획합니다.", "Analyze subtitle results or timeline captions to plan markers for key sections.", "字幕タブの結果またはタイムラインキャプションを分析して、重要区間のマーカーを計画します。"],
    ["common.activeSequence", "활성 시퀀스", "Active sequence", "アクティブシーケンス"],
    ["chapter.subtitleSource", "자막 출처", "Subtitle source", "字幕ソース"],
    ["common.notChecked", "확인 전", "Not checked", "未確認"],
    ["chapter.captionCount", "캡션 수", "Captions", "キャプション数"],
    ["chapter.analysisResult", "분석 결과", "Analysis result", "分析結果"],
    ["chapter.analysisRequired", "분석 필요", "Analysis required", "分析が必要"],
    ["chapter.options", "분석 옵션", "Analysis options", "分析オプション"],
    ["chapter.reviewOnly", "분석 결과는 먼저 리뷰 리스트로만 표시됩니다.", "Analysis results are shown in the review list first.", "分析結果はまずレビュー一覧にのみ表示されます。"],
    ["chapter.load.title", "1. 자막/캡션 불러오기", "1. Load subtitles or captions", "1. 字幕・キャプションを読み込む"],
    ["chapter.load.help", "자막 탭 현재 결과를 우선 사용하고, 없으면 Premiere 캡션 API를 시도합니다.", "Use the current subtitle result first, or try the Premiere caption API when unavailable.", "字幕タブの現在の結果を優先し、なければPremiereキャプションAPIを試します。"],
    ["chapter.scan", "자막/캡션 스캔", "Scan subtitles/captions", "字幕・キャプションをスキャン"],
    ["common.analysisRange", "분석 범위", "Analysis range", "分析範囲"],
    ["common.fullSequence", "전체 시퀀스", "Full sequence", "シーケンス全体"],
    ["common.selectionRange", "선택 구간", "Selected range", "選択範囲"],
    ["chapter.targetCount", "챕터 개수 목표", "Target chapter count", "チャプター数の目標"],
    ["common.auto", "자동", "Auto", "自動"],
    ["common.five", "5개", "5", "5件"],
    ["common.ten", "10개", "10", "10件"],
    ["common.fifteen", "15개", "15", "15件"],
    ["chapter.minGap", "최소 챕터 간격(초)", "Minimum chapter gap (seconds)", "最小チャプター間隔（秒）"],
    ["chapter.color", "마커 색상", "Marker color", "マーカー色"],
    ["common.default", "기본", "Default", "既定"],
    ["color.red", "빨강", "Red", "赤"],
    ["color.orange", "주황", "Orange", "オレンジ"],
    ["color.yellow", "노랑", "Yellow", "黄"],
    ["color.green", "초록", "Green", "緑"],
    ["color.blue", "파랑", "Blue", "青"],
    ["chapter.prefix", "제목 prefix", "Title prefix", "タイトルのプレフィックス"],
    ["chapter.includeDescription", "설명을 마커 comment에 포함", "Include description in marker comment", "説明をマーカーコメントに含める"],
    ["chapter.previewOnly", "적용 전 미리보기만 보기", "Preview before applying", "適用前にプレビューのみ表示"],
    ["chapter.analyze", "챕터 분석", "Analyze chapters", "チャプターを分析"],
    ["chapter.preview", "마커 미리보기", "Preview markers", "マーカーをプレビュー"],
    ["chapter.apply", "챕터 마커 적용", "Apply chapter markers", "チャプターマーカーを適用"],
    ["chapter.status.initial", "캡션을 스캔한 뒤 챕터 분석을 실행하세요.", "Scan captions, then run chapter analysis.", "キャプションをスキャンしてからチャプター分析を実行してください。"],
    ["chapter.review", "챕터 리뷰", "Chapter review", "チャプターレビュー"],
    ["chapter.review.help", "유지/제외를 선택하고 제목과 설명을 수정한 뒤 적용합니다.", "Choose items to keep or exclude, edit titles and descriptions, then apply.", "維持・除外を選択し、タイトルと説明を修正してから適用します。"],
    ["chapter.noResult", "아직 챕터 분석 결과가 없습니다.", "No chapter analysis results yet.", "チャプター分析の結果はまだありません。"],
    ["chapter.empty", "캡션 스캔 후 챕터 분석을 실행하면 여기에 리뷰 리스트가 표시됩니다.", "The review list appears here after caption scanning and chapter analysis.", "キャプションをスキャンしてチャプター分析を実行すると、ここにレビュー一覧が表示されます。"],
    ["subtitleRemoval.panel.aria", "자막제거", "Subtitle removal", "字幕除去"],
    ["subtitleRemoval.title", "자막 영역 제거", "Remove subtitle area", "字幕領域を除去"],
    ["subtitleRemoval.intro", "하드코딩 자막 영역을 FFmpeg delogo 보간 처리로 새 파일에 출력합니다.", "Use FFmpeg delogo interpolation to output a new file without the hardcoded subtitle area.", "FFmpegのdelogo補間処理でハードコード字幕領域を除去した新しいファイルを出力します。"],
    ["subtitleRemoval.scan", "클립 스캔", "Scan clips", "クリップをスキャン"],
    ["subtitleRemoval.candidates", "후보 클립", "Candidate clips", "候補クリップ"],
    ["subtitleRemoval.targets", "대상 클립", "Target clips", "対象クリップ"],
    ["subtitleRemoval.targets.help", "체크한 클립만 분석과 delogo 보간 처리 payload에 포함합니다.", "Only checked clips are included in the analysis and delogo payload.", "チェックしたクリップだけを分析とdelogo補間処理のペイロードに含めます。"],
    ["subtitleRemoval.analyze", "Codex 영역 분석", "Analyze area with Codex", "Codexで領域を分析"],
    ["subtitleRemoval.preview", "10초 미리보기", "10-second preview", "10秒プレビュー"],
    ["subtitleRemoval.apply", "자막 영역 제거 실행", "Remove subtitle area", "字幕領域の除去を実行"],
    ["subtitleRemoval.status.initial", "클립 스캔 후 자막 영역을 분석하거나 직접 입력하세요.", "Scan clips, then analyze or enter the subtitle area manually.", "クリップをスキャンしてから字幕領域を分析するか、手動で入力してください。"],
    ["subtitleRemoval.progress.aria", "자막제거 진행 단계", "Subtitle removal steps", "字幕除去の進行ステップ"],
    ["subtitleRemoval.noScan", "아직 스캔한 클립이 없습니다.", "No clips have been scanned yet.", "スキャン済みのクリップはまだありません。"],
    ["subtitleRemoval.clipList.empty", "활성 시퀀스의 비디오 클립을 불러오면 여기에 표시됩니다.", "Video clips from the active sequence appear here when loaded.", "アクティブシーケンスのビデオクリップを読み込むと、ここに表示されます。"],
    ["subtitleRemoval.manual", "수동 영역 / 결과", "Manual area / results", "手動領域・結果"],
    ["subtitleRemoval.manual.help", "입력한 좌표는 버튼을 눌러야 선택 클립의 수동 영역으로 확정됩니다.", "Select the button to confirm entered coordinates as the selected clip's manual area.", "入力した座標はボタンを押すと選択クリップの手動領域として確定されます。"],
    ["subtitleRemoval.show", "영역 확인용 show=1", "Use show=1 to check the area", "領域確認用 show=1"],
    ["subtitleRemoval.previewTen", "미리보기는 10초만 출력", "Limit preview output to 10 seconds", "プレビューは10秒のみ出力"],
    ["subtitleRemoval.manualApply", "선택 클립에 수동 영역 적용", "Apply manual area to selected clip", "選択クリップに手動領域を適用"],
    ["subtitleRemoval.noOutput", "출력 결과가 아직 없습니다.", "No output results yet.", "出力結果はまだありません。"],
    ["audio.speed.aria", "속도와 피치 설정", "Speed and pitch settings", "速度とピッチの設定"],
    ["audio.speed.title", "속도와 피치", "Speed and pitch", "速度とピッチ"],
    ["audio.speed.intro", "속도와 자동 피치값을 선택한 오디오 클립에 함께 적용합니다.", "Apply speed and automatic pitch correction to the selected audio clips.", "速度と自動ピッチ補正を選択したオーディオクリップに適用します。"],
    ["audio.autoPitch", "자동 피치", "Automatic pitch", "自動ピッチ"],
    ["audio.speedPercent", "속도 %", "Speed %", "速度 %"],
    ["audio.percentInput", "% 입력", "% input", "%入力"],
    ["audio.presets", "속도 프리셋", "Speed presets", "速度プリセット"],
    ["audio.presets.aria", "속도 프리셋", "Speed presets", "速度プリセット"],
    ["audio.apply", "선택 클립에 적용", "Apply to selected clips", "選択クリップに適用"],
    ["audio.pitch.aria", "피치값 계산 가이드", "Pitch calculation guide", "ピッチ値の計算ガイド"],
    ["audio.pitch.title", "피치값 안내", "Pitch value guide", "ピッチ値の案内"],
    ["audio.pitch.help", "선택한 속도에 맞춰 실제 적용될 Pitch Shifter 값을 보여줍니다.", "Show the Pitch Shifter value that will be applied for the selected speed.", "選択した速度に合わせて適用されるPitch Shifter値を表示します。"],
    ["common.copyValue", "값 복사", "Copy value", "値をコピー"],
    ["common.expand", "펼치기", "Expand", "展開"],
    ["audio.speed.bilingual", "Speed / 속도", "Speed", "Speed / 速度"],
    ["common.noChange", "변경 없음", "No change", "変更なし"],
    ["audio.pitch.bilingual", "Pitch / 피치", "Pitch", "Pitch / ピッチ"],
    ["audio.reference.aria", "기준 속도별 피치 보정값", "Pitch correction by reference speed", "基準速度別のピッチ補正値"],
    ["audio.koreanGuide", "한국어 안내", "Instructions", "使用方法"],
    ["audio.pitch.instructions", "Premiere Pro 타임라인에서 오디오 클립을 선택한 뒤 선택 클립에 적용을 누르세요. Pitch Shifter 효과와 위의 값이 자동으로 반영됩니다.", "Select an audio clip in the Premiere Pro timeline, then choose Apply to selected clips. Pitch Shifter and the value above are applied automatically.", "Premiere Proのタイムラインでオーディオクリップを選択し、選択クリップに適用を押してください。Pitch Shifterと上記の値が自動的に反映されます。"],
    ["audio.result.aria", "오디오 적용 결과", "Audio application results", "オーディオ適用結果"],
    ["audio.result.title", "적용 결과", "Application results", "適用結果"],
    ["audio.result.help", "클립별 성공, 건너뜀, 경고를 표시합니다.", "Show successes, skips, and warnings for each clip.", "クリップごとの成功、スキップ、警告を表示します。"],
    ["audio.result.empty", "아직 적용한 결과가 없습니다.", "No results have been applied yet.", "適用結果はまだありません。"],
    ["audio.status.initial", "타임라인에서 오디오 클립을 선택한 뒤 속도와 피치 값을 적용하세요.", "Select audio clips in the timeline, then apply the speed and pitch values.", "タイムラインでオーディオクリップを選択し、速度とピッチ値を適用してください。"],
    ["library.folderList.empty", "폴더를 연결하면 여기에 표시됩니다.", "Connected folders appear here.", "フォルダーを接続するとここに表示されます。"],
    ["library.folderList.aria", "소스 폴더 목록. 우측 폴더 카드를 끌어 놓아 추가할 수 있습니다.", "Source folders. Drag a folder card from the right to add it.", "ソースフォルダー一覧。右側のフォルダーカードをドラッグして追加できます。"],
    ["library.folderList.title", "우측 폴더 카드를 끌어 놓아 소스 폴더로 연결", "Drag a folder card from the right to connect it as a source folder", "右側のフォルダーカードをドラッグしてソースフォルダーに接続"],
    ["library.path.label", "폴더 경로 직접 연결", "Connect folder path directly", "フォルダーパスを直接接続"],
    ["library.path.placeholder", "예: D:\\PremiereAssets", "Example: D:\\PremiereAssets", "例: D:\\PremiereAssets"],
    ["common.connect", "연결", "Connect", "接続"],
    ["common.browse", "탐색", "Browse", "参照"],
    ["common.mode", "방식", "Mode", "方式"],
    ["library.folderView", "폴더보기", "Folder view", "フォルダー表示"],
    ["common.type", "유형", "Type", "種類"],
    ["common.footage", "영상", "Video", "映像"],
    ["common.image", "이미지", "Image", "画像"],
    ["common.other", "기타", "Other", "その他"],
    ["sequence.none", "시퀀스 목록 없음", "No sequences", "シーケンスなし"],
    ["subtitle.referenceScript.label", "참고 스크립트 사용", "Use reference script", "参照スクリプトを使う"],
    ["subtitle.referenceScript.help", "선택한 스크립트는 음성 인식 후 제안에만 사용됩니다.", "The selected script is used only for suggestions after transcription.", "選択したスクリプトは文字起こし後の提案にのみ使われます。"],
    ["subtitle.referenceScript.placeholder", "참고 스크립트를 붙여넣으세요", "Paste a reference script", "参照スクリプトを貼り付けてください"],
    ["subtitle.referenceScript.empty", "참고 스크립트를 입력하면 제안을 확인할 수 있습니다.", "Enter a reference script to see suggestions.", "参照スクリプトを入力すると提案を確認できます。"],
    ["subtitle.referenceScript.oversize", "참고 스크립트가 글자 수 제한을 초과했습니다.", "The reference script exceeds the character limit.", "参照スクリプトが文字数制限を超えています。"],
    ["subtitle.referenceScript.analyzerWarning", "참고 스크립트 분석을 건너뛰고 음성 인식 결과를 유지합니다.", "Reference analysis was skipped; audio-derived subtitles are unchanged.", "参照分析をスキップし、音声由来の字幕を維持します。"],
    ["subtitle.referenceScript.suggestion", "참고 스크립트 제안", "Reference script suggestions", "参照スクリプトの提案"],
    ["subtitle.referenceScript.apply", "적용", "Apply", "適用"],
    ["subtitle.referenceScript.ignore", "무시", "Ignore", "無視"],
    ["subtitle.referenceScript.clear", "비우기", "Clear", "クリア"],
    ["subtitle.workflow.aria", "자막 작업 단계", "Subtitle workflow", "字幕作業のステップ"],
    ["subtitle.create.title", "자막 만들기", "Create subtitles", "字幕を作成"],
    ["subtitle.create.subtitle", "구간·설정·생성", "Range · settings · generation", "範囲・設定・生成"],
    ["subtitle.review.title", "검수·보정", "Review and correct", "確認・修正"],
    ["subtitle.review.subtitle", "미리보기·보정·번역", "Preview · correct · translate", "プレビュー・修正・翻訳"],
    ["subtitle.delivery.title", "캡션·내보내기", "Captions and export", "キャプション・書き出し"],
    ["subtitle.delivery.subtitle", "트랙·SRT·백업", "Track · SRT · backup", "トラック・SRT・バックアップ"],
    ["subtitle.create.aria", "자막 만들기", "Create subtitles", "字幕を作成"],
    ["subtitle.ready.aria", "자막 생성 준비", "Subtitle generation setup", "字幕生成の準備"],
    ["subtitle.ready.help", "구간, 언어, 분리 방식을 정한 뒤 생성합니다.", "Choose a range, language, and split method, then generate.", "範囲、言語、分割方式を選んでから生成します。"],
    ["subtitle.install", "WhisperX 자동 설치/복구", "Install or repair WhisperX", "WhisperXを自動インストール・修復"],
    ["subtitle.install.waiting", "설치 대기", "Waiting to install", "インストール待機"],
    ["subtitle.install.help", "자동 설치/복구를 시작하면 현재 단계와 결과가 표시됩니다.", "Current steps and results appear when automatic installation or repair starts.", "自動インストール・修復を開始すると、現在のステップと結果が表示されます。"],
    ["subtitle.install.steps.aria", "WhisperX 설치 단계", "WhisperX installation steps", "WhisperXインストール手順"],
    ["common.verify", "검증", "Verify", "検証"],
    ["subtitle.range.aria", "자막 구간", "Subtitle range", "字幕範囲"],
    ["subtitle.range.title", "자막 구간", "Subtitle range", "字幕範囲"],
    ["subtitle.range.help", "현재 타임라인 선택 구간을 불러오세요.", "Load the current timeline selection.", "現在のタイムライン選択範囲を読み込んでください。"],
    ["subtitle.selection.loading", "현재 선택 클립 가져오는 중 · 선택한 범위를 고정합니다.", "Capturing selected clips · locking the selected range.", "選択クリップを取得中・選択した範囲を固定します。"],
    ["subtitle.range.empty", "자막을 만들 타임라인 구간을 선택하세요.", "Select a timeline range for subtitles.", "字幕を作成するタイムライン範囲を選択してください。"],
    ["subtitle.selected.title", "선택된 클립", "Selected clips", "選択クリップ"],
    ["subtitle.selected.help", "현재 선택 범위의 클립을 표시합니다.", "Show clips in the current selection.", "現在の選択範囲のクリップを表示します。"],
    ["subtitle.selected.empty", "현재 선택된 클립이 없습니다.", "No clips are selected.", "選択されているクリップはありません。"],
    ["subtitle.settings.aria", "자막 설정", "Subtitle settings", "字幕設定"],
    ["subtitle.language", "전사 언어", "Transcription language", "文字起こし言語"],
    ["language.detect", "자동 감지", "Auto-detect", "自動検出"],
    ["language.korean", "한국어", "Korean", "韓国語"],
    ["language.english", "영어", "English", "英語"],
    ["language.japanese", "일본어", "Japanese", "日本語"],
    ["language.chinese", "중국어", "Chinese", "中国語"],
    ["common.model", "모델", "Model", "モデル"],
    ["subtitle.splitMethod", "분리 방식", "Split method", "分割方式"],
    ["subtitle.split.semantic", "의미 단위", "Semantic units", "意味単位"],
    ["subtitle.split.sentence", "문장 단위", "Sentences", "文単位"],
    ["subtitle.split.punctuation", "문장부호 기준", "By punctuation", "句読点基準"],
    ["subtitle.maxChars", "최대 글자수", "Maximum characters", "最大文字数"],
    ["subtitle.punctuation.aria", "문장부호 기준", "Punctuation rules", "句読点ルール"],
    ["subtitle.breakPunctuation", "끊는 문장부호", "Break punctuation", "区切り記号"],
    ["subtitle.fillGaps", "자막 사이 빈 공간 채우기", "Fill gaps between subtitles", "字幕間の空白を埋める"],
    ["subtitle.generate", "자막 생성", "Generate subtitles", "字幕を生成"],
    ["subtitle.stopGeneration", "자막 생성 중지", "Stop subtitle generation", "字幕生成を停止"],
    ["subtitle.recognize", "시퀀스 캡션 인식", "Detect sequence captions", "シーケンスキャプションを認識"],
    ["subtitle.recognize.disabled", "자막을 먼저 생성한 뒤 시퀀스 캡션을 인식할 수 있습니다.", "Generate subtitles before detecting sequence captions.", "先に字幕を生成すると、シーケンスキャプションを認識できます。"],
    ["subtitle.progress.initial", "작업을 시작하면 단계가 표시됩니다.", "Steps appear when the task starts.", "作業を開始するとステップが表示されます。"],
    ["subtitle.progress.aria", "자막 생성 단계", "Subtitle generation steps", "字幕生成のステップ"],
    ["subtitle.step.range", "구간", "Range", "範囲"],
    ["subtitle.step.transcribe", "전사", "Transcribe", "文字起こし"],
    ["subtitle.step.clean", "정리", "Clean up", "整理"],
    ["subtitle.step.save", "저장", "Save", "保存"],
    ["subtitle.step.complete", "완료", "Complete", "完了"],
    ["subtitle.review.aria", "검수 및 보정", "Review and correction", "確認と修正"],
    ["subtitle.current.aria", "현재 자막 결과", "Current subtitle result", "現在の字幕結果"],
    ["subtitle.current.title", "현재 결과", "Current result", "現在の結果"],
    ["subtitle.current.help", "미리보기와 결과 작업을 함께 보며 검수하고, 필요한 정보는 탭으로 전환합니다.", "Review the preview and result actions together, then switch tabs for additional details.", "プレビューと結果操作を一緒に確認し、必要な情報はタブで切り替えます。"],
    ["subtitle.reviewNav.aria", "자막 검수", "Subtitle review", "字幕確認"],
    ["subtitle.generated", "생성 자막", "Generated subtitles", "生成字幕"],
    ["subtitle.words", "단어 목록", "Word list", "単語一覧"],
    ["subtitle.titleDescription", "제목/설명", "Title/description", "タイトル・説明"],
    ["subtitle.history.title", "시퀀스별 자막", "Subtitles by sequence", "シーケンス別字幕"],
    ["subtitle.preview.fullview", "전체보기", "Expand preview", "全体表示"],
    ["subtitle.preview.closeFullview", "전체보기 닫기", "Close expanded view", "全体表示を閉じる"],
    ["subtitle.preview.title", "결과 미리보기", "Result preview", "結果プレビュー"],
    ["subtitle.preview.empty", "생성된 SRT가 여기에 표시됩니다.", "Generated SRT appears here.", "生成されたSRTがここに表示されます。"],
    ["subtitle.preview.hint", "Enter: 커서 위치에서 분할 · Shift+Enter: 다음 자막과 병합", "Enter: split at cursor · Shift+Enter: merge with next subtitle", "Enter: カーソル位置で分割・Shift+Enter: 次の字幕と結合"],
    ["subtitle.diff", "보정 내용 보기", "View corrections", "修正内容を表示"],
    ["subtitle.variants.aria", "자막 미리보기 버전", "Subtitle preview version", "字幕プレビューのバージョン"],
    ["subtitle.original", "원본", "Original", "原文"],
    ["subtitle.corrected", "보정본", "Corrected", "修正版"],
    ["subtitle.translated", "번역본", "Translated", "翻訳版"],
    ["subtitle.bilingual", "이중 언어", "Bilingual", "二言語"],
    ["subtitle.mode.aria", "생성 자막 편집 모드", "Generated subtitle edit mode", "生成字幕の編集モード"],
    ["subtitle.mode", "편집 모드", "Edit mode", "編集モード"],
    ["common.normal", "일반", "Normal", "通常"],
    ["common.edit", "수정", "Edit", "修正"],
    ["subtitle.splitMerge", "분할·결합", "Split/merge", "分割・結合"],
    ["subtitle.preview.noResult", "아직 생성된 자막이 없습니다.", "No subtitles have been generated yet.", "生成された字幕はまだありません。"],
    ["subtitle.preview.aria", "자막 미리보기", "Subtitle preview", "字幕プレビュー"],
    ["subtitle.toDelivery", "3단계 캡션·내보내기로 이동", "Go to step 3, captions and export", "ステップ3「キャプション・書き出し」へ"],
    ["subtitle.nouns", "명사 목록", "Noun list", "名詞一覧"],
    ["subtitle.nouns.empty", "자막 생성 후 명사 목록이 표시됩니다.", "The noun list appears after subtitle generation.", "字幕生成後に名詞一覧が表示されます。"],
    ["subtitle.nouns.search", "명사 검색", "Search nouns", "名詞を検索"],
    ["common.count", "횟수", "Count", "回数"],
    ["subtitle.wordFilter.aria", "단어 반복 횟수 필터", "Word repetition filter", "単語の繰り返し回数フィルター"],
    ["count.twoPlus", "2회 이상", "2 or more", "2回以上"],
    ["count.threePlus", "3회 이상", "3 or more", "3回以上"],
    ["count.fivePlus", "5회 이상", "5 or more", "5回以上"],
    ["count.tenPlus", "10회 이상", "10 or more", "10回以上"],
    ["subtitle.insights.initial", "현재 결과를 분석하면 제목과 설명 핵심이 표시됩니다.", "Analyze the current result to show key title and description ideas.", "現在の結果を分析すると、タイトルと説明の要点が表示されます。"],
    ["subtitle.insights.analyze", "현재 결과 분석", "Analyze current result", "現在の結果を分析"],
    ["subtitle.insights.message", "분석 후 공통 핵심 메시지가 표시됩니다.", "A shared key message appears after analysis.", "分析後に共通の重要メッセージが表示されます。"],
    ["subtitle.insights.titles", "제목 리스트", "Title list", "タイトル一覧"],
    ["common.copy", "복사", "Copy", "コピー"],
    ["subtitle.insights.noTitles", "분석 결과가 없습니다.", "No analysis results.", "分析結果はありません。"],
    ["subtitle.insights.description", "설명 핵심", "Description highlights", "説明の要点"],
    ["subtitle.insights.description.empty", "설명 핵심이 여기에 표시됩니다.", "Description highlights appear here.", "説明の要点がここに表示されます。"],
    ["subtitle.insights.keywords.empty", "키워드가 여기에 표시됩니다.", "Keywords appear here.", "キーワードがここに表示されます。"],
    ["subtitle.platforms.aria", "플랫폼별 제목 설명", "Titles and descriptions by platform", "プラットフォーム別のタイトルと説明"],
    ["subtitle.platforms.empty", "플랫폼별 제목, 설명, 캡션, 해시태그가 여기에 표시됩니다.", "Platform-specific titles, descriptions, captions, and hashtags appear here.", "プラットフォーム別のタイトル、説明、キャプション、ハッシュタグがここに表示されます。"],
    ["subtitle.correction.aria", "자막 검수 및 보정", "Subtitle review and correction", "字幕の確認と修正"],
    ["subtitle.correction.help", "문맥 보정이나 번역이 필요할 때만 적용하세요.", "Apply only when contextual correction or translation is needed.", "文脈修正や翻訳が必要な場合のみ適用してください。"],
    ["subtitle.codex.unchecked", "Codex CLI 확인 전", "Codex CLI not checked", "Codex CLI未確認"],
    ["subtitle.polish.aria", "AI 다듬기", "AI refinement", "AI調整"],
    ["subtitle.similarTerms", "유사어·유의어 단어", "Similar and synonymous terms", "類似語・同義語"],
    ["subtitle.preferredTerms.help", "올바른 표기를 콤마로 구분하세요. 비슷하게 인식된 단어를 문맥에 맞을 때만 이 표기로 유도합니다.", "Separate preferred spellings with commas. Similar recognized words are changed only when context supports them.", "正しい表記をカンマで区切ってください。似て認識された単語は文脈に合う場合のみこの表記へ誘導します。"],
    ["subtitle.preferredTerms.placeholder", "뉴스, 제품, 행사", "news, product, event", "ニュース、製品、イベント"],
    ["subtitle.actions.aria", "자막 보정 및 번역 설정", "Subtitle correction and translation settings", "字幕修正・翻訳設定"],
    ["subtitle.correctionLanguage", "보정 언어", "Correction language", "修正言語"],
    ["subtitle.correctionLanguage.aria", "보정 언어", "Correction language", "修正言語"],
    ["language.chineseSimplified", "중국어 간체", "Simplified Chinese", "中国語（簡体字）"],
    ["language.spanish", "스페인어", "Spanish", "スペイン語"],
    ["subtitle.translationLanguage", "번역 언어", "Translation language", "翻訳言語"],
    ["subtitle.translationLanguage.aria", "번역 언어", "Translation language", "翻訳言語"],
    ["subtitle.correct", "보정 시작", "Start correction", "修正を開始"],
    ["subtitle.translate", "번역 시작", "Start translation", "翻訳を開始"],
    ["subtitle.fillers", "추임새 정리", "Clean filler words", "フィラーを整理"],
    ["subtitle.fillers.off", "추임새 정리 사용 안 함", "Filler cleanup off", "フィラー整理はオフ"],
    ["subtitle.history.restore", "프로젝트 저장 후 자막 기록을 프로젝트별로 자동 복원할 수 있습니다.", "After saving the project, subtitle history can be restored automatically per project.", "プロジェクト保存後、字幕履歴をプロジェクトごとに自動復元できます。"],
    ["subtitle.delivery.aria", "캡션 및 내보내기", "Captions and export", "キャプションと書き出し"],
    ["subtitle.deliveryPanel.aria", "캡션 및 파일 내보내기", "Captions and file export", "キャプションとファイル書き出し"],
    ["subtitle.delivery.intro", "검수된 현재 결과를 Premiere 캡션 트랙 또는 파일로 내보냅니다.", "Export the reviewed result to a Premiere caption track or file.", "確認済みの現在の結果をPremiereキャプショントラックまたはファイルに書き出します。"],
    ["subtitle.delivery.current", "현재 검수 결과 사용", "Use current reviewed result", "現在の確認結果を使用"],
    ["subtitle.delivery.current.help", "원본·보정본·번역본과 캡션 방식을 선택한 뒤 내보내세요.", "Choose the original, corrected, or translated version and caption mode, then export.", "原文・修正版・翻訳版とキャプション方式を選択してから書き出してください。"],
    ["subtitle.caption.aria", "Premiere 자막 캡션 적용", "Apply Premiere subtitle captions", "Premiere字幕キャプションを適用"],
    ["subtitle.caption.title", "Premiere 캡션", "Premiere captions", "Premiereキャプション"],
    ["subtitle.caption.help", "현재 검수 결과 적용", "Apply current reviewed result", "現在の確認結果を適用"],
    ["subtitle.captionMode", "캡션 방식", "Caption mode", "キャプション方式"],
    ["subtitle.captionMode.aria", "캡션 트랙 생성 방식", "Caption track creation mode", "キャプショントラックの作成方式"],
    ["subtitle.caption.main", "메인 언어만", "Main language only", "メイン言語のみ"],
    ["subtitle.caption.translated", "번역 언어만", "Translation only", "翻訳言語のみ"],
    ["subtitle.caption.bilingual", "이중 언어 2줄", "Bilingual, two lines", "二言語2行"],
    ["subtitle.caption.apply", "자막 캡션 적용", "Apply subtitle captions", "字幕キャプションを適用"],
    ["subtitle.files.aria", "자막 파일", "Subtitle files", "字幕ファイル"],
    ["subtitle.files.title", "파일 내보내기", "File export", "ファイル書き出し"],
    ["subtitle.files.help", "SRT 저장·백업 복구", "Save SRT · backup and restore", "SRT保存・バックアップ復元"],
    ["subtitle.srt.save", "SRT 저장", "Save SRT", "SRTを保存"],
    ["subtitle.srt.aria", "SRT 파일로 내보내기", "Export as SRT", "SRTファイルに書き出し"],
    ["subtitle.backup.save", "백업 저장", "Save backup", "バックアップを保存"],
    ["subtitle.backup.export.aria", "자막 백업 내보내기", "Export subtitle backup", "字幕バックアップを書き出し"],
    ["subtitle.backup.load", "백업 불러오기", "Load backup", "バックアップを読み込む"],
    ["subtitle.backup.import.aria", "자막 백업 가져오기", "Import subtitle backup", "字幕バックアップを読み込み"],
    ["subtitle.dock.noSequence", "Premiere · 열린 시퀀스 없음 / 패널 · 선택 없음 · 확인 필요", "Premiere · no open sequence / Panel · no selection · check required", "Premiere・開いているシーケンスなし / パネル・選択なし・確認が必要"],
    ["subtitle.engine.unavailable", "자막 엔진 상태를 확인하지 못했습니다: CEP Node 연동을 사용할 수 없어 오디오 분석기를 실행할 수 없습니다.", "Could not check the subtitle engine: the audio analyzer cannot run because CEP Node integration is unavailable.", "字幕エンジンの状態を確認できませんでした。CEP Node連携を利用できないため、オーディオ分析を実行できません。"],
    ["subtitle.connectTimeline", "현재 타임라인 연결", "Connect current timeline", "現在のタイムラインに接続"],
    ["multicam.status.aria", "화자 카메라 컷 상태", "Speaker Camera Cuts status", "話者カメラカットの状態"],
    ["multicam.title", "화자 카메라 컷", "Speaker Camera Cuts", "話者カメラカット"],
    ["multicam.sequence.help", "작업 시퀀스를 적용해 트랙을 불러오세요.", "Apply a working sequence to load tracks.", "作業シーケンスを適用してトラックを読み込んでください。"],
    ["multicam.native.notice", "미리 동기화된 일반 V/A 트랙을 분석하며, 네이티브 멀티캠은 현재 표시 각도로 처리합니다. 내부 네이티브 각도 전환은 변경하지 않습니다.", "Pre-aligned ordinary V/A tracks are analyzed. Native multicam clips are processed at their current displayed angle without changing internal native angle switching.", "同期済みの通常V/Aトラックを解析します。ネイティブマルチカムは現在表示中のアングルで処理し、内部のアングル切替は変更しません。"],
    ["multicam.steps.aria", "화자 카메라 컷 작업 단계", "Speaker camera cut workflow", "話者カメラカット作業のステップ"],
    ["multicam.step.detect", "시퀀스 인식", "Detect sequence", "シーケンス認識"],
    ["multicam.step.detect.help", "활성 시퀀스·파일 오디오", "Active sequence · file audio", "アクティブシーケンス・ファイル音声"],
    ["multicam.step.map", "화자 매핑", "Speaker mapping", "話者マッピング"],
    ["multicam.step.map.help", "카메라·오디오 연결", "Connect cameras and audio", "カメラ・音声を接続"],
    ["multicam.step.review", "컷 후보 검토", "Review cut candidates", "カット候補を確認"],
    ["multicam.step.review.help", "상대 음량·음성 활동", "Relative volume · voice activity", "相対音量・音声活動"],
    ["multicam.step.apply", "화자 카메라 컷 적용", "Apply camera cuts", "話者カメラカットを適用"],
    ["multicam.step.apply.help", "검수한 컷만 반영", "Apply reviewed cuts only", "確認済みのカットのみ反映"],
    ["multicam.candidateMode", "후보 생성", "Candidate generation", "候補生成"],
    ["multicam.candidateMode.aria", "화자 카메라 컷 후보 생성 방식", "Speaker camera cut candidate mode", "話者カメラカット候補の生成方式"],
    ["multicam.relativeVolume", "트랙 간 상대 음량·음성 활동", "Relative volume and voice activity across tracks", "トラック間の相対音量・音声活動"],
    ["multicam.diarization", "단일 믹스 화자 분리(준비 중)", "Single-mix speaker diarization (coming soon)", "単一ミックス話者分離（準備中）"],
    ["multicam.applyMode", "적용 방식", "Apply mode", "適用方式"],
    ["multicam.applyMode.aria", "화자 카메라 컷 적용 방식", "Speaker Camera Cuts apply mode", "話者カメラカット適用方式"],
    ["multicam.videoOnly", "화자 영상 전환 · 오디오 유지", "Switch speaker video · keep audio", "話者映像を切り替え・音声を維持"],
    ["multicam.videoAudio", "화자 영상·오디오 함께 전환", "Switch speaker video and audio", "話者映像・音声を同時に切り替え"],
    ["multicam.dominance", "화자 우위", "Speaker dominance", "話者優位"],
    ["multicam.dominance.aria", "화자 우위 데시벨", "Speaker dominance in decibels", "話者優位デシベル"],
    ["multicam.minShot", "최소 샷", "Minimum shot", "最小ショット"],
    ["multicam.minShot.aria", "화자 카메라 컷 최소 샷 초", "Speaker Camera Cuts minimum shot seconds", "話者カメラカット最小ショット秒数"],
    ["common.engine", "엔진", "Engine", "エンジン"],
    ["multicam.engine.status", "FFmpeg · 상대 음량·음성 활동", "FFmpeg · relative volume and voice activity", "FFmpeg・相対音量・音声活動"],
    ["multicam.mapping.aria", "화자 카메라 컷 트랙 매핑", "Speaker Camera Cuts track mapping", "話者カメラカットトラックマッピング"],
    ["multicam.mapping.title", "트랙 / 화자 매핑", "Track / speaker mapping", "トラック・話者マッピング"],
    ["multicam.mapping.help", "비디오와 오디오 트랙을 화자별로 연결하세요.", "Connect video and audio tracks for each speaker.", "話者ごとにビデオとオーディオトラックを接続してください。"],
    ["multicam.speaker.add", "화자 추가", "Add speaker", "話者を追加"],
    ["multicam.noTracks", "사용 가능한 트랙이 없습니다.", "No tracks are available.", "使用可能なトラックがありません。"],
    ["multicam.speakers.aria", "화자 매핑", "Speaker mapping", "話者マッピング"],
    ["multicam.mapping.empty", "화자 매핑을 추가하거나 트랙을 새로고침하세요.", "Add a speaker mapping or refresh tracks.", "話者マッピングを追加するか、トラックを更新してください。"],
    ["multicam.candidates.aria", "화자 카메라 컷 후보", "Speaker camera cut candidates", "話者カメラカット候補"],
    ["multicam.candidates.title", "컷 후보 / 리뷰", "Cut candidates / review", "カット候補・確認"],
    ["multicam.candidates.help", "SNR과 트랙 간 음량 우위로 선택한 구간을 검수하세요.", "Review ranges selected by SNR and relative track volume.", "SNRとトラック間の音量優位で選択された区間を確認してください。"],
    ["multicam.preview", "적용 항목 확인", "Review items to apply", "適用項目を確認"],
    ["multicam.candidates.empty", "상대 음량 컷 후보가 여기에 표시됩니다. 구간을 누르면 Premiere 타임라인 위치로 이동합니다.", "Relative-volume cut candidates appear here. Select a range to move to it in the Premiere timeline.", "相対音量によるカット候補がここに表示されます。区間を選ぶとPremiereタイムラインの位置へ移動します。"],
    ["multicam.analyze", "컷 후보 생성", "Generate cut candidates", "カット候補を生成"],
    ["multicam.apply", "화자 카메라 컷 적용", "Apply speaker camera cuts", "話者カメラカットを適用"],
    ["multicam.status.initial", "각 마이크의 무음 구간과 노이즈 바닥을 계산한 뒤, 같은 시점의 SNR과 상대 음량이 우세한 화자 영상을 선택합니다. 전사는 컷 판단에 사용하지 않습니다.", "Calculate silence and noise floor for each microphone, then select the speaker video with the strongest SNR and relative volume. Transcription is not used for cut decisions.", "各マイクの無音区間とノイズフロアを計算し、同時点でSNRと相対音量が優位な話者映像を選択します。文字起こしはカット判断に使用しません。"],
    ["project.extensionFilters.aria", "확장자 다중 필터", "Multiple extension filters", "複数拡張子フィルター"],
    ["project.noExtensions", "표시할 확장자가 없습니다.", "No extensions to display.", "表示する拡張子がありません。"],
    ["project.all.zero", "전체보기 · 0개", "Show all · 0", "すべて表示・0件"],
    ["project.all.title", "전체보기", "Show all", "すべて表示"],
    ["status.all", "모든 상태", "All statuses", "すべての状態"],
    ["status.online", "온라인", "Online", "オンライン"],
    ["status.unknown", "확인 불가", "Unknown", "確認不可"],
    ["project.duration", "소스 범위 길이", "Source range duration", "ソース範囲の長さ"],
    ["common.filters", "필터", "Filters", "フィルター"],
    ["common.language", "언어", "Language", "言語"],
    ["language.multilingual", "다국어", "Multilingual", "多言語"],
    ["common.unclassified", "미분류", "Unclassified", "未分類"],
    ["common.gender", "성별", "Gender", "性別"],
    ["common.age", "연령", "Age", "年齢"],
    ["common.useCase", "용도", "Use case", "用途"],
    ["common.favoritesOnly", "즐겨찾기만", "Favorites only", "お気に入りのみ"],
    ["tts.pager.aria", "음성 목록 페이지", "Voice list pages", "音声一覧ページ"],
    ["tts.script.aria", "대사 입력", "Script input", "台詞入力"],
    ["tts.script.title", "대사 입력", "Script input", "台詞入力"],
    ["tts.charCount.zero", "0자", "0 characters", "0文字"],
    ["tts.script.placeholder", "한국어 대사를 입력하세요. 예: 안녕하세요. 오늘 영상의 핵심을 빠르게 정리해드릴게요.", "Enter a script. Example: Hello. Here is a quick summary of today's video.", "台詞を入力してください。例: こんにちは。今日の動画の要点を簡単にご紹介します。"],
    ["tts.breathing", "자동 호흡 정리 적용", "Apply automatic breathing cleanup", "自動ブレス調整を適用"],
    ["tts.normalized.empty", "대사를 입력하면 생성 전에 자연스러운 호흡 단위로 정리합니다.", "Enter a script to organize it into natural breathing units before generation.", "台詞を入力すると、生成前に自然なブレス単位に整えます。"],
    ["tts.selected.inline", "선택 음성: F1 · 서윤 · 여자 성우", "Selected voice: F1 · Seoyun · Female voice actor", "選択音声: F1・ソユン・女性声優"],
    ["tts.fixed.aria", "고정 생성 설정", "Fixed generation settings", "固定生成設定"],
    ["tts.speed.one", "속도 1.00", "Speed 1.00", "速度 1.00"],
    ["tts.quality.eight", "품질 8", "Quality 8", "品質 8"],
    ["tts.generate", "TTS 생성", "Generate TTS", "TTSを生成"],
    ["tts.saveShared", "공유 음성 저장 후 다시 생성", "Save shared voice and generate again", "共有音声を保存して再生成"],
    ["tts.supertonic.aria", "Supertonic 생성 옵션", "Supertonic generation options", "Supertonic生成オプション"],
    ["tts.supertonic.fixed", "Supertonic 고정 설정", "Supertonic fixed settings", "Supertonic固定設定"],
    ["tts.supertonic.qualityRange", "품질 (5~12)", "Quality (5–12)", "品質（5～12）"],
    ["tts.supertonic.splitMode", "대본 분할", "Script splitting", "台本分割"],
    ["tts.supertonic.splitPunctuation", "구두점·의미 단위", "Punctuation and meaning units", "句読点・意味単位"],
    ["tts.supertonic.splitChars", "글자 수 기준", "Character count", "文字数基準"],
    ["tts.supertonic.maxChars", "구간 최대 글자 수", "Maximum characters per segment", "区間の最大文字数"],
    ["tts.supertonic.pause", "구간 간 무음", "Silence between segments", "区間間の無音"],
    ["tts.supertonic.outputNote", "구간별 음성·통합 WAV·SRT를 Premiere 프로젝트 옆 TF agent TTS 폴더에 저장", "Save per-segment audio, combined WAV, and SRT files to the TF agent TTS folder next to the Premiere project", "区間別音声・結合WAV・SRTをPremiereプロジェクト横のTF agent TTSフォルダーに保存"],
    ["tts.speedQuality", "속도 1.00 · 품질 8", "Speed 1.00 · Quality 8", "速度 1.00・品質 8"],
    ["tts.typecast.aria", "Typecast 생성 옵션", "Typecast generation options", "Typecast生成オプション"],
    ["tts.typecast.title", "Typecast 옵션", "Typecast options", "Typecastオプション"],
    ["tts.emotionMode", "감정 방식", "Emotion mode", "感情方式"],
    ["tts.preset", "프리셋", "Preset", "プリセット"],
    ["tts.smart", "스마트", "Smart", "スマート"],
    ["tts.emotion", "감정", "Emotion", "感情"],
    ["tts.emotionIntensity", "감정 강도", "Emotion intensity", "感情の強さ"],
    ["common.speed", "속도", "Speed", "速度"],
    ["common.pitch", "피치", "Pitch", "ピッチ"],
    ["tts.sentenceSplit", "문장 분할", "Sentence splitting", "文分割"],
    ["tts.elevenlabs.aria", "ElevenLabs 생성 옵션", "ElevenLabs generation options", "ElevenLabs生成オプション"],
    ["tts.elevenlabs.title", "ElevenLabs 옵션", "ElevenLabs options", "ElevenLabsオプション"],
    ["tts.stability", "안정성", "Stability", "安定性"],
    ["tts.similarity", "유사도", "Similarity", "類似度"],
    ["tts.style", "스타일", "Style", "スタイル"],
    ["tts.normalization", "정규화", "Normalization", "正規化"],
    ["common.on", "켜기", "On", "オン"],
    ["common.off", "끄기", "Off", "オフ"],
    ["common.output", "출력", "Output", "出力"],
    ["tts.speakerBoost", "스피커 부스트", "Speaker boost", "スピーカーブースト"],
    ["tts.results.help", "생성 파일만 표시합니다. 샘플은 목록에 쌓지 않습니다.", "Only generated files are shown. Samples are not added to the list.", "生成ファイルのみ表示します。サンプルは一覧に追加されません。"],
    ["tts.results.empty", "생성된 TTS가 없습니다.", "No TTS has been generated.", "生成されたTTSはありません。"],
    ["tts.result.detailTitle", "TTS 결과 상세", "TTS result details", "TTS結果の詳細"],
    ["tts.result.detailDescription", "문장 수정, 재생성, 미리듣기와 Premiere 추가 작업을 진행합니다.", "Edit sentences, regenerate or preview audio, and add the result to Premiere.", "文章の編集、再生成、試聴、Premiereへの追加を行います。"],
    ["tts.result.openDetail", "상세/편집", "Details / Edit", "詳細・編集"],
    ["tts.result.previousSentences", "이전 20개", "Previous 20", "前の20件"],
    ["tts.result.nextSentences", "다음 20개", "Next 20", "次の20件"],
    ["tts.result.badge", "생성 파일", "Generated file", "生成ファイル"],
    ["tts.result.durationPending", "길이 확인 전", "Duration not checked", "長さ未確認"],
    ["tts.result.editor", "문장별 내용 수정", "Edit individual sentences", "文ごとの内容を編集"],
    ["tts.result.noSource", "이전 결과에는 원문 정보가 없어 내용을 재생성할 수 없습니다.", "This result has no source text and cannot be regenerated.", "この結果には元の文章情報がないため、内容を再生成できません。"],
    ["tts.result.segmentRegenerate", "구간 재생성", "Regenerate segment", "区間を再生成"],
    ["tts.result.regenerate", "수정 내용으로 재생성", "Regenerate with edits", "編集内容で再生成"],
    ["tts.result.preview", "듣기", "Preview", "試聴"],
    ["tts.result.addCaptions", "음성+캡션 추가", "Add audio + captions", "音声＋キャプションを追加"],
    ["tts.result.addSequence", "시퀀스 추가", "Add to sequence", "シーケンスに追加"],
    ["tts.result.importBin", "Bin 가져오기", "Import to Bin", "Binに読み込み"],
    ["tts.result.openLocation", "위치 열기", "Open location", "保存場所を開く"],
    ["tts.result.delete", "삭제", "Delete", "削除"],
    ["tts.result.includeCaptions", "시퀀스 추가 시 캡션 포함", "Include captions when adding to sequence", "シーケンス追加時にキャプションを含める"],
    ["tts.result.noCaptionTimecodes", "캡션 타임코드 없음", "No caption timecodes", "キャプションのタイムコードなし"],
    ["tts.result.enterText", "재생성할 문장 내용을 입력하세요.", "Enter sentence text to regenerate.", "再生成する文章を入力してください。"],
    ["tts.result.generationComplete", "TTS 생성 완료", "TTS generation complete", "TTS生成完了"],
    ["tts.result.generationFailed", "TTS 생성 실패", "TTS generation failed", "TTS生成失敗"],
    ["tts.result.requestCancelled", "요청 취소", "Request cancelled", "リクエストをキャンセル"],
    ["tts.result.deleted", "TTS 결과를 삭제했습니다.", "TTS result deleted.", "TTS結果を削除しました。"],
    ["tts.result.removedOnly", "파일 삭제는 건너뛰고 목록에서 제거했습니다.", "The file was kept and removed only from the list.", "ファイルは削除せず、一覧からのみ除外しました。"],
    ["tts.result.importingBin", "TTS 파일을 프로젝트 Bin으로 가져오는 중입니다.", "Importing the TTS file to the project Bin.", "TTSファイルをプロジェクトBinに読み込み中です。"],
    ["tts.result.addingCaptions", "TTS 음성과 캡션을 활성 시퀀스에 추가하는 중입니다.", "Adding TTS audio and captions to the active sequence.", "TTS音声とキャプションをアクティブシーケンスに追加中です。"],
    ["tts.result.addingSequence", "TTS 파일을 활성 시퀀스에 추가하는 중입니다.", "Adding the TTS file to the active sequence.", "TTSファイルをアクティブシーケンスに追加中です。"],
    ["common.loadMore", "더 불러오기", "Load more", "さらに読み込む"],
    ["silence.clipGate.title", "타임라인 연결 클립 확인", "Check linked timeline clips", "タイムラインのリンククリップを確認"],
    ["silence.noSelection", "선택된 연결 클립이 없습니다.", "No linked clips are selected.", "選択されたリンククリップはありません。"],
    ["silence.confirmSelection", "선택 클립 확인", "Confirm selected clips", "選択クリップを確認"],
    ["silence.steps.aria", "무음 제거 진행 단계", "Silence removal steps", "無音削除の進行ステップ"],
    ["silence.step.select.help", "선택·인/아웃·전체", "Selection · In/Out · full", "選択・イン/アウト・全体"],
    ["silence.step.scan", "무음 설정·스캔", "Silence settings and scan", "無音設定・スキャン"],
    ["silence.step.scan.help", "기준·여백·탐지", "Threshold · padding · detection", "基準・余白・検出"],
    ["silence.step.review", "검토·제거", "Review and remove", "確認・削除"],
    ["silence.step.review.help", "구간 확인·적용", "Review ranges · apply", "区間確認・適用"],
    ["silence.rangePanel.aria", "무음 분석 범위와 오디오 클립", "Silence analysis ranges and audio clips", "無音分析範囲とオーディオクリップ"],
    ["silence.range.zero", "0개 구간", "0 ranges", "0区間"],
    ["silence.currentClip", "현재 선택 클립", "Currently selected clips", "現在の選択クリップ"],
    ["selectionSnapshot.title", "선택 범위 고정", "Selection locked", "選択範囲を固定"],
    ["selectionSnapshot.help", "현재 선택 클립은 한 번 가져온 범위로 고정됩니다. Premiere에서 다른 클립을 선택해도 바뀌지 않으며, 이 행을 다시 눌러야 갱신됩니다.", "The current clip range stays fixed after it is captured. Changing the Premiere selection does not replace it; press this row again to refresh it.", "現在の選択クリップ範囲は、一度取得すると固定されます。Premiereで別のクリップを選択しても変わらず、この行をもう一度押したときだけ更新されます。"],
    ["selectionSnapshot.fetch", "가져오기", "Capture", "取得"],
    ["selectionSnapshot.locked", "고정됨", "Locked", "固定済み"],
    ["silence.selectTimeline", "타임라인에서 클립을 선택한 뒤 누르세요.", "Select clips in the timeline, then choose this option.", "タイムラインでクリップを選択してから押してください。"],
    ["silence.currentSelection", "현재 선택", "Current selection", "現在の選択"],
    ["silence.error.selectClipForCurrentSelection", "Error: Select a clip in the active sequence, then choose the current selection again.", "Error: Select a clip in the active sequence, then choose the current selection again.", "エラー: アクティブシーケンスでクリップを選択し、「現在の選択クリップ」をもう一度押してください。", "오류: 활성 시퀀스에서 클립을 선택한 뒤 ‘현재 선택 클립’을 다시 누르세요."],
    ["silence.a1", "범위 내 A1 오디오", "A1 audio in range", "範囲内のA1オーディオ"],
    ["silence.refreshFirst", "먼저 분석 범위를 새로고침하세요.", "Refresh the analysis range first.", "先に分析範囲を更新してください。"],
    ["silence.resizer.aria", "오디오 클립 패널 폭 조절", "Resize audio clip panel", "オーディオクリップパネルの幅を調整"],
    ["silence.criteria.aria", "무음 제거 기준", "Silence removal criteria", "無音削除基準"],
    ["silence.criteria.title", "무음 기준", "Silence threshold", "無音基準"],
    ["silence.summary", "-30 dB · 0.30초 이상 · 앞뒤 0.08초 유지 · 분석 범위", "-30 dB · at least 0.30 sec · keep 0.08 sec before/after · analysis range", "-30 dB・0.30秒以上・前後0.08秒を維持・分析範囲"],
    ["silence.threshold", "감지 기준", "Detection threshold", "検出基準"],
    ["common.manualInput", "직접 입력", "Manual input", "手動入力"],
    ["silence.audioSource", "분석 오디오", "Analysis audio", "分析オーディオ"],
    ["silence.audio.preferSelected", "선택 오디오 우선", "Prefer selected audio", "選択オーディオを優先"],
    ["silence.audio.selectedOnly", "선택 오디오만", "Selected audio only", "選択オーディオのみ"],
    ["silence.audio.first", "첫 오디오 클립", "First audio clip", "最初のオーディオクリップ"],
    ["silence.minDuration", "최소 길이(초)", "Minimum duration (seconds)", "最小長（秒）"],
    ["silence.padding", "앞뒤 여유(초)", "Padding before/after (seconds)", "前後の余白（秒）"],
    ["silence.ripple", "뒤쪽 클립 당기기", "Ripple following clips", "後続クリップを詰める"],
    ["silence.review.aria", "무음 구간 검토", "Review silent ranges", "無音区間を確認"],
    ["silence.detected", "감지된 무음 구간", "Detected silent ranges", "検出された無音区間"],
    ["silence.preview.help", "클립 이름을 누르면 정보가 표시됩니다.", "Select a clip name to show details.", "クリップ名を選択すると情報が表示されます。"],
    ["silence.wide", "넓게 보기", "Wide view", "広く表示"],
    ["silence.context.aria", "자막 맥락 표시", "Subtitle context display", "字幕コンテキスト表示"],
    ["silence.before.title", "무음 구간 앞의 가장 가까운 자막 표시", "Show the nearest subtitle before the silent range", "無音区間の直前の字幕を表示"],
    ["silence.before", "앞", "Before", "前"],
    ["silence.after.title", "무음 구간 뒤의 가장 가까운 자막 표시", "Show the nearest subtitle after the silent range", "無音区間の直後の字幕を表示"],
    ["silence.after", "뒤", "After", "後"],
    ["silence.keepAll", "전체 유지", "Keep all", "すべて維持"],
    ["silence.removeAll", "전체 제거", "Remove all", "すべて削除"],
    ["silence.targetInfo", "오디오 클립 이름을 선택하면 정보가 표시됩니다.", "Select an audio clip name to show details.", "オーディオクリップ名を選択すると情報が表示されます。"],
    ["silence.rangeList.help", "스캔 후 유지할 구간만 체크하세요. 구간 행을 누르면 Premiere 타임라인 위치로 이동합니다.", "After scanning, check only ranges to keep. Select a row to move to that position in the Premiere timeline.", "スキャン後、維持する区間だけをチェックしてください。区間行を選ぶとPremiereタイムラインの位置へ移動します。"],
    ["silence.scan", "분석 범위 스캔", "Scan analysis range", "分析範囲をスキャン"],
    ["silence.scan.loading", "프로젝트 시퀀스 목록을 불러오는 중입니다.", "Loading the project sequence list.", "プロジェクトのシーケンス一覧を読み込んでいます。"],
    ["silence.scan.cancel", "스캔 취소", "Cancel scan", "スキャンをキャンセル"],
    ["silence.apply", "검토한 구간 제거", "Remove reviewed ranges", "確認済みの区間を削除"],
    ["silence.command.help", "시퀀스를 적용하고 A1 오디오 클립을 확인하세요.", "Apply a sequence and check the A1 audio clips.", "シーケンスを適用してA1オーディオクリップを確認してください。"],
    ["silence.policy", "시퀀스 기준 무음 제거는 A1 오디오만 처리합니다. 선택 클립 기준은 선택한 영상과 연결 오디오만 임시 중첩에서 검증한 뒤 원본에 반영합니다.", "Sequence-based silence removal processes A1 audio only. Selected-clip mode validates only selected video and linked audio in a temporary nest before applying to the source.", "シーケンス基準の無音削除はA1オーディオのみ処理します。選択クリップ基準では選択した映像とリンク音声だけを一時ネストで検証してから元に反映します。"],
    ["silence.status.initial", "활성 시퀀스에서 오디오 클립을 선택하면 더 정확합니다.", "For better accuracy, select audio clips in the active sequence.", "精度を上げるには、アクティブシーケンスでオーディオクリップを選択してください。"],
    ["utility.method.title", "정리 방식", "Organization method", "整理方法"],
    ["utility.method.description", "원본 파일 위치는 유지하고 Premiere Project panel의 항목만 확장자 폴더로 이동합니다.", "Keep source files in place and move only Premiere Project panel items into extension folders.", "元ファイルの場所は維持し、Premiere Projectパネルの項目だけを拡張子フォルダーへ移動します。"],
    ["common.close", "닫기", "Close", "閉じる"],
    ["utility.steps.aria", "폴더 정리 단계", "Folder organization steps", "フォルダー整理のステップ"],
    ["utility.step.advanced", "고급 설정 확인", "Review advanced settings", "詳細設定を確認"],
    ["utility.step.advanced.help", "정리 폴더 이름과 시퀀스, 경로 없는 항목 처리만 조정합니다.", "Adjust only the organization folder name, sequences, and items without paths.", "整理フォルダー名、シーケンス、パスのない項目の処理だけを調整します。"],
    ["utility.step.preview", "미리보기 검토", "Review preview", "プレビューを確認"],
    ["utility.step.preview.help", "생성될 확장자 폴더와 이동 예정 항목을 실제 적용 전에 확인합니다.", "Review extension folders and planned moves before applying.", "実際に適用する前に、作成される拡張子フォルダーと移動予定項目を確認します。"],
    ["utility.step.apply", "검토한 계획 적용", "Apply reviewed plan", "確認済みの計画を適用"],
    ["utility.step.apply.help", "미리보기 이후 Project panel이 바뀌지 않았을 때만 같은 계획을 적용합니다.", "Apply the same plan only if the Project panel has not changed since the preview.", "プレビュー後にProjectパネルが変更されていない場合のみ同じ計画を適用します。"],
    ["utility.safety", "안전 범위", "Safety scope", "安全範囲"],
    ["utility.safety.help", "디스크의 영상·오디오·이미지 파일은 이름을 바꾸거나 이동하지 않습니다.", "Video, audio, and image files on disk are not renamed or moved.", "ディスク上の映像・音声・画像ファイルは名前変更も移動もしません。"],
    ["subtitle.status.title", "자막 상태", "Subtitle status", "字幕の状態"],
    ["subtitle.status.description", "타임라인 연결과 자막 실행 환경을 한곳에서 확인합니다.", "Check timeline connection and the subtitle runtime in one place.", "タイムライン接続と字幕実行環境を一か所で確認します。"],
    ["subtitle.status.connectionRequired", "시퀀스 연결 필요", "Sequence connection required", "シーケンス接続が必要"],
    ["subtitle.status.activeChecking", "활성 타임라인 연결 확인 중", "Checking the active timeline connection", "アクティブタイムラインの接続を確認中"],
    ["subtitle.status.checking", "상태 확인 중", "Checking status", "状態を確認中"],
    ["subtitle.status.connected", "타임라인 연결 완료", "Timeline connected", "タイムライン接続完了"],
    ["subtitle.status.premiereRequired", "Premiere 연결 필요", "Premiere connection required", "Premiere接続が必要"],
    ["subtitle.status.connectionRequired.short", "연결 필요", "Connection required", "接続が必要"],
    ["subtitle.status.openTimeline", "현재 열린 Premiere 타임라인", "Current open Premiere timeline", "現在開いているPremiereタイムライン"],
    ["subtitle.status.noOpenSequence", "열린 시퀀스 없음", "No open sequence", "開いているシーケンスなし"],
    ["subtitle.status.checkTimeline", "현재 열린 타임라인을 확인하세요.", "Check the currently open timeline.", "現在開いているタイムラインを確認してください。"],
    ["subtitle.status.noSelectedSequence", "선택한 시퀀스 없음", "No selected sequence", "選択したシーケンスなし"],
    ["subtitle.status.changeAtTop", "상단 작업 시퀀스 선택에서 변경할 수 있습니다.", "Change it using the working sequence selector above.", "上部の作業シーケンス選択で変更できます。"],
    ["subtitle.status.rangeHelp", "자막 구간 안내", "Subtitle range guidance", "字幕範囲の案内"],
    ["subtitle.status.refreshRange", "타임라인에서 선택 클립, 중첩 시퀀스, 다른 시퀀스로 바꾼 뒤 최신 구간을 다시 읽습니다.", "After changing selected clips, nested sequences, or sequences in the timeline, reload the latest range.", "タイムラインで選択クリップ、ネストシーケンス、別シーケンスへ変更した後、最新範囲を再読み込みします。"],
    ["subtitle.status.inOut", "선택 클립 범위는 선택된 모든 클립을 포함하는 인/아웃을 사용합니다.", "The selected clip range uses In/Out points covering all selected clips.", "選択クリップ範囲は、選択したすべてのクリップを含むイン・アウトを使用します。"],
    ["subtitle.status.engineFailed", "엔진 상태 확인 실패", "Engine status check failed", "エンジン状態の確認に失敗"],
    ["subtitle.status.gpuUnchecked", "GPU 상태 확인 전", "GPU not checked", "GPU状態未確認"],
    ["subtitle.status.codex.help", "문맥 보정과 번역에 사용됩니다.", "Used for contextual correction and translation.", "文脈修正と翻訳に使用します。"],
    ["subtitle.status.currentResult", "현재 자막 결과", "Current subtitle result", "現在の字幕結果"],
    ["subtitle.status.noResult", "생성된 자막 없음", "No generated subtitles", "生成字幕なし"],
    ["subtitle.status.noTranslation", "번역본 없음", "No translation", "翻訳版なし"],
    ["subtitle.status.refreshAll", "모든 상태 새로고침", "Refresh all statuses", "すべての状態を更新"],
    ["common.confirm", "확인", "Confirm", "確認"],
    ["paste.title", "최근 스크린샷 선택", "Select recent screenshot", "最近のスクリーンショットを選択"],
    ["paste.close.aria", "최근 스크린샷 선택 닫기", "Close recent screenshot selection", "最近のスクリーンショット選択を閉じる"],
    ["paste.add", "선택 스크린샷 추가", "Add selected screenshot", "選択したスクリーンショットを追加"],
    ["paste.list.aria", "최근 스크린샷 후보", "Recent screenshot candidates", "最近のスクリーンショット候補"],
    ["paste.preview.title", "스크린샷 확대보기", "Screenshot preview", "スクリーンショット拡大表示"],
    ["paste.preview.close.aria", "스크린샷 확대보기 닫기", "Close screenshot preview", "スクリーンショット拡大表示を閉じる"],
    ["tts.supertonic.settings", "Supertonic 설정", "Supertonic settings", "Supertonic設定"],
    ["tts.speed.range", "속도 (0.7~1.2)", "Speed (0.7–1.2)", "速度（0.7～1.2）"],
    ["tts.quality.project", "품질 8 · 프로젝트 폴더 저장", "Quality 8 · save to project folder", "品質8・プロジェクトフォルダーに保存"],
    ["tts.saveProjectFirst", "Premiere 프로젝트를 먼저 저장하세요.", "Save the Premiere project first.", "先にPremiereプロジェクトを保存してください。"],
    ["tts.noProjectPath", "프로젝트 TTS 저장 경로를 사용할 수 없습니다. CEP Node 연동을 확인하세요.", "The project TTS save path is unavailable. Check CEP Node integration.", "プロジェクトのTTS保存先を使用できません。CEP Node連携を確認してください。"],
    ["frame.capture.failed", "현재 프레임 캡처 실패: CEP Node integration is required for current frame AI image files.", "Current frame capture failed: CEP Node integration is required for current frame AI image files.", "現在のフレーム取得に失敗しました。\u200b現在のフレーム用AI画像ファイルには、\u200bCEP\u00a0Node連携が必要です。", "현재 프레임 캡처 실패: 현재 프레임 AI 이미지 파일을 사용하려면 CEP Node 연동이 필요합니다."],
    ["frame.capture.requireCep", "CEP Node integration is required for current frame AI image files.", "CEP Node integration is required for current frame AI image files.", "現在のフレーム用AI画像ファイルには\u200bCEP\u00a0Node連携が必要です。", "현재 프레임 AI 이미지 파일을 사용하려면 CEP Node 연동이 필요합니다."],
    ["auto.startAnalyze", "분석 버튼을 눌러 시작하세요", "Select Analyze to start", "「分析」を押して開始してください"],
    ["auto.snapshot.failed", "자동 편집 [snapshot] 단계 실패: frame rate must be finite.", "Auto edit [snapshot] step failed: frame rate must be finite.", "自動編集の[snapshot]ステップに失敗しました。\u200bフレームレートは有限値である必要があります。", "자동 편집 [snapshot] 단계 실패: 프레임 속도는 유한한 값이어야 합니다."],
    ["tts.cepUnavailable", "CEP Node integration is unavailable.", "CEP Node integration is unavailable.", "CEP\u00a0Node連携を利用できません。", "CEP Node 연동을 사용할 수 없습니다."],
    ["subtitle.engineFailed.english", "Engine status check failed", "Engine status check failed", "エンジン状態の確認に失敗", "엔진 상태 확인 실패"],
    ["library.connectFirst", "먼저 폴더를 연결하세요.", "Connect a folder first.", "先にフォルダーを接続してください。"],
    ["media.enterQuery", "검색어를 입력하세요.", "Enter search terms.", "検索語を入力してください。"],
    ["sequence.applying", "시퀀스 적용 중", "Applying sequence", "シーケンスを適用中"],
    ["status.connecting.spaced", "연결 중", "Connecting", "接続中"],
    ["status.connecting.compact", "연결중", "Connecting", "接続中"],
    ["silence.range.inout", "인/아웃 구간", "In/Out range", "イン/アウト区間"],
    ["silence.range.full", "전체 시퀀스", "Full sequence", "シーケンス全体"],
    ["silence.range.analysis", "분석 범위", "Analysis range", "分析範囲"],
    ["silence.chip.inout", "인/아웃", "In/Out", "イン/アウト"],
    ["silence.chip.all", "전체", "All", "全体"],
    ["silence.chip.selected", "선택됨", "Selected", "選択済み"],
    ["silence.chip.missingPath", "경로 없음", "No path", "パスなし"],
    ["silence.chip.scanExcluded", "스캔 제외", "Excluded", "スキャン対象外"],
    ["silence.chip.split", "분할", "Split", "分割"],
    ["common.failed", "실패", "Failed", "失敗"],
    ["sequence.notFound", "프로젝트에서 사용할 수 있는 시퀀스를 찾지 못했습니다.", "No usable sequences were found in the project.", "プロジェクトで使用可能なシーケンスが見つかりませんでした。"],
    ["operation.mediaPath.checking", "미디어 경로 확인 중", "Checking media paths", "メディアパスを確認中"],
    ["operation.connection.testing", "연결 테스트 중입니다.", "Testing the connection.", "接続をテスト中です。"],
    ["operation.sequenceList.loading", "시퀀스 목록 불러오는 중", "Loading sequence list", "シーケンス一覧を読み込み中"],
    ["operation.sequenceList.empty", "시퀀스 목록 없음", "No sequences", "シーケンスなし"],
    ["operation.sequenceList.projectLoading", "프로젝트 시퀀스 목록을 불러오는 중입니다.", "Loading the project sequence list.", "プロジェクトのシーケンス一覧を読み込み中です。"],
    ["operation.sequence.applying", "선택 시퀀스를 적용하는 중입니다.", "Applying the selected sequence.", "選択したシーケンスを適用中です。"],
    ["operation.sequence.currentChecking", "Premiere에서 현재 열린 타임라인을 확인하는 중입니다.", "Checking the currently open Premiere timeline.", "Premiereで現在開いているタイムラインを確認中です。"],
    ["operation.status.checking", "상태 확인 중", "Checking status", "状態を確認中"],
    ["operation.finalVerification", "최종 검증 중", "Final verification", "最終検証中"],
    ["operation.scan.waiting", "무음 스캔 대기", "Silence scan ready", "無音スキャン待機中"],
    ["operation.scan.running", "무음 구간 스캔 중", "Scanning silent ranges", "無音区間をスキャン中"],
    ["operation.scan.prepared", "ffmpeg 스캔 준비 완료", "ffmpeg scan ready", "ffmpegスキャン準備完了"],
    ["operation.scan.noClips", "스캔 가능한 클립 없음", "No clips available to scan", "スキャン可能なクリップなし"],
    ["operation.scan.cancelling", "스캔 취소 중", "Cancelling scan", "スキャンをキャンセル中"],
    ["operation.scan.cancelled", "스캔 취소됨", "Scan cancelled", "スキャンをキャンセルしました"],
    ["operation.scan.failed", "스캔 실패", "Scan failed", "スキャン失敗"],
    ["operation.silence.cancelling", "무음 구간 스캔을 취소하는 중입니다. 진행 중인 스캔 작업을 중단합니다.", "Cancelling the silence scan and stopping the active scan task.", "無音区間スキャンをキャンセルし、実行中のスキャン処理を停止しています。"],
    ["operation.silence.cancelled", "무음 구간 스캔을 취소했습니다.", "Silence scan cancelled.", "無音区間スキャンをキャンセルしました。"],
    ["operation.silence.audioLoading", "활성 시퀀스의 오디오 클립을 불러오는 중입니다.", "Loading audio clips from the active sequence.", "アクティブシーケンスのオーディオクリップを読み込み中です。"],
    ["operation.silence.selectionChecking", "Premiere 타임라인의 현재 선택 클립을 확인하는 중입니다.", "Checking the currently selected clips in the Premiere timeline.", "Premiereタイムラインで現在選択中のクリップを確認しています。"],
    ["operation.silence.linkedSelectionChecking", "타임라인에서 선택한 영상과 연결 오디오를 확인하는 중입니다.", "Checking the selected video and linked audio in the timeline.", "タイムラインで選択した映像とリンクオーディオを確認中です。"],
    ["operation.silence.verifying", "무음 구간 제거가 끝났습니다. 보호 복제본의 실제 트랙을 최종 검증하는 중입니다.", "Silence removal is complete. Performing final verification of the protected copy's actual tracks.", "無音区間の削除が完了しました。保護コピーの実トラックを最終検証中です。"],
    ["operation.auto.snapshotChecking", "현재 활성 시퀀스 스냅샷을 확인하는 중입니다.", "Checking the current active-sequence snapshot.", "現在のアクティブシーケンスのスナップショットを確認中です。"],
    ["operation.auto.snapshotReading", "활성 시퀀스 스냅샷을 읽는 중입니다.", "Reading the active-sequence snapshot.", "アクティブシーケンスのスナップショットを読み込み中です。"],
    ["operation.auto.signals", "클립 구조와 재사용 가능한 분석 신호를 계산하는 중입니다.", "Calculating clip structure and reusable analysis signals.", "クリップ構造と再利用可能な分析シグナルを計算中です。"],
    ["operation.auto.preflight", "편집안을 만들기 전에 최신 활성 시퀀스를 검증하는 중입니다.", "Verifying the latest active sequence before creating the edit plan.", "編集案を作成する前に最新のアクティブシーケンスを検証中です。"],
    ["operation.auto.codexWaiting", "Codex 응답을 계속 기다리는 중입니다. 취소할 수 있습니다.", "Still waiting for the Codex response. You can cancel.", "Codexの応答を待機中です。キャンセルできます。"],
    ["operation.auto.applying", "작업 시퀀스에 실제 컷과 리플 삭제를 적용하는 중입니다.", "Applying real cuts and ripple deletion to the work sequence.", "作業シーケンスに実際のカットとリップル削除を適用しています。"],
    ["operation.frame.subtitleReading", "현재 활성 자막을 읽는 중입니다.", "Reading the current active subtitles.", "現在のアクティブ字幕を読み込み中です。"],
    ["operation.frame.captureAuto", "현재 프레임을 자동으로 가져오는 중입니다.", "Capturing the current frame automatically.", "現在のフレームを自動取得中です。"],
    ["operation.frame.capture", "현재 프레임을 캡처하는 중입니다.", "Capturing the current frame.", "現在のフレームを取得中です。"],
    ["operation.frame.outputChecking", "imagegen2 output 파일을 확인하는 중입니다.", "Checking the imagegen2 output file.", "imagegen2のoutputファイルを確認中です。"],
    ["operation.frame.outputWaiting", "output 파일을 기다리는 중입니다. 완료 여부는 자동으로 계속 확인합니다.", "Waiting for the output file. Completion will continue to be checked automatically.", "outputファイルを待機中です。完了状態は自動で継続確認します。"],
    ["operation.frame.importing", "검증된 생성 이미지를 Premiere 프로젝트로 가져오는 중입니다.", "Importing the verified generated image into the Premiere project.", "検証済みの生成画像をPremiereプロジェクトへ読み込み中です。"],
    ["operation.library.scanAll", "전체 자산을 스캔하는 중입니다.", "Scanning all assets.", "すべてのアセットをスキャン中です。"],
    ["operation.library.scanCurrent", "현재 폴더를 스캔하는 중입니다.", "Scanning the current folder.", "現在のフォルダーをスキャン中です。"],
    ["operation.library.importing", "Premiere 프로젝트로 가져오는 중입니다.", "Importing into the Premiere project.", "Premiereプロジェクトへ読み込み中です。"],
    ["operation.library.importingSequence", "프로젝트로 가져온 뒤 활성 시퀀스에 추가하는 중입니다.", "Importing into the project, then adding it to the active sequence.", "プロジェクトへ読み込み、アクティブシーケンスに追加中です。"],
    ["operation.paste.scanning", "최근 스크린샷을 다시 스캔하는 중입니다.", "Scanning recent screenshots again.", "最近のスクリーンショットを再スキャン中です。"],
    ["operation.paste.saving", "클립보드 이미지를 확인하고 PNG로 저장하는 중입니다.", "Checking the clipboard image and saving it as PNG.", "クリップボード画像を確認し、PNGとして保存中です。"],
    ["operation.paste.importing", "Premiere Project Bin으로 가져오고 빈 비디오 트랙에 삽입하는 중입니다.", "Importing into the Premiere Project Bin and inserting it into an empty video track.", "PremiereのProject Binへ読み込み、空のビデオトラックに挿入中です。"],
    ["operation.utility.scanning", "Project panel 항목을 스캔하는 중입니다.", "Scanning Project panel items.", "Projectパネルの項目をスキャン中です。"],
    ["operation.utility.preview", "정리 미리보기를 계산하는 중입니다.", "Calculating the organization preview.", "整理プレビューを計算中です。"],
    ["operation.utility.applying", "Project panel 폴더 정리를 적용하는 중입니다.", "Applying Project panel folder organization.", "Projectパネルのフォルダー整理を適用中です。"],
    ["operation.utility.chapterScanning", "자막 탭 결과와 타임라인 캡션을 확인하는 중입니다.", "Checking subtitle-tab results and timeline captions.", "字幕タブの結果とタイムラインキャプションを確認中です。"],
    ["operation.utility.chapterAnalyzing", "Codex CLI로 캡션을 분석하는 중입니다.", "Analyzing captions with Codex CLI.", "Codex CLIでキャプションを分析中です。"],
    ["operation.utility.chapterApplying", "Premiere 시퀀스에 챕터 마커를 적용하는 중입니다.", "Applying chapter markers to the Premiere sequence.", "Premiereシーケンスにチャプターマーカーを適用中です。"],
    ["operation.utility.subtitleScanning", "활성 시퀀스의 비디오 클립을 스캔하는 중입니다.", "Scanning video clips in the active sequence.", "アクティブシーケンスのビデオクリップをスキャン中です。"],
    ["operation.multicam.loading", "활성 시퀀스의 화자 카메라 컷 트랙을 불러오는 중입니다.", "Loading speaker camera cut tracks from the active sequence.", "アクティブシーケンスの話者カメラカットトラックを読み込み中です。"],
    ["operation.multicam.analyzing", "트랙 간 상대 음량과 음성 활동을 ffmpeg로 분석해 컷 후보를 만드는 중입니다. 결과는 바로 적용하지 않고 리뷰 목록에 표시됩니다.", "Analyzing relative volume and voice activity across tracks with ffmpeg to create cut candidates. Results are shown in the review list before applying.", "ffmpegでトラック間の相対音量と音声活動を分析し、カット候補を作成中です。結果はすぐに適用せずレビュー一覧に表示します。"],
    ["operation.multicam.diarization", "단일 믹스 화자 분리 준비 중", "Preparing single-mix speaker diarization", "単一ミックス話者分離を準備中"],
    ["operation.subtitle.stopping", "자막 생성을 중지하는 중입니다. 실행 중인 오디오 처리와 WhisperX 작업을 종료합니다.", "Stopping subtitle generation and terminating active audio processing and WhisperX tasks.", "字幕生成を停止し、実行中のオーディオ処理とWhisperXタスクを終了しています。"],
    ["operation.subtitle.engineChecking", "WhisperX 상태를 확인하는 중입니다.", "Checking WhisperX status.", "WhisperXの状態を確認中です。"],
    ["operation.subtitle.rangeChecking", "현재 타임라인 선택/중첩 구간을 다시 확인하는 중입니다.", "Rechecking the current timeline selection and nested range.", "現在のタイムライン選択とネスト区間を再確認中です。"],
    ["operation.subtitle.audioMix", "구간 오디오 믹스 준비 중", "Preparing the range audio mix", "区間オーディオミックスを準備中"],
    ["operation.subtitle.whisperPreparing", "WhisperX 준비 중", "Preparing WhisperX", "WhisperXを準備中"],
    ["operation.subtitle.transcribing", "WhisperX 전사 진행 중", "WhisperX transcription in progress", "WhisperX文字起こし処理中"],
    ["operation.subtitle.srtChecking", "SRT 파일 확인 중", "Checking the SRT file", "SRTファイルを確認中"],
    ["runtime.issue.gpuFallback","누끼 처리는 완료되었지만 GPU를 사용할 수 없어 CPU로 처리했습니다. 결과 PNG는 사용할 수 있으며 처리 속도가 느려질 수 있습니다. GPU를 사용하려면 NVIDIA 드라이버와 TF agent 런타임을 확인하세요.","Cutout completed using the CPU because GPU execution was unavailable. The PNG is usable, but processing may be slower. To use the GPU, check the NVIDIA driver and TF agent runtime.","GPUを利用できないためCPUで背景除去を完了しました。PNGは利用できますが、処理が遅くなる場合があります。GPUを使うにはNVIDIAドライバーとTF agentランタイムを確認してください。"],
    ["runtime.issue.gpuMissing","NVIDIA GPU 또는 드라이버를 감지하지 못했습니다. 이 로컬 기능에는 NVIDIA GPU가 필요합니다. 장치와 드라이버를 확인한 뒤 다시 실행하세요. 로컬 TTS 대신 외부 음성 제공자를 사용할 수 있습니다.","An NVIDIA GPU or driver was not detected. This local feature requires an NVIDIA GPU. Check the device and driver, then retry. For TTS, you can use an external voice provider.","NVIDIA GPUまたはドライバーを検出できません。このローカル機能にはNVIDIA GPUが必要です。デバイスとドライバーを確認して再実行してください。TTSでは外部音声プロバイダーも利用できます。"],
    ["runtime.issue.gpuLibrary","GPU 실행에 필요한 DLL을 불러오지 못했습니다. 아래 DLL 이름과 오류를 확인하고 TF agent 오프라인 설치본으로 복구한 뒤 Premiere Pro를 다시 시작하세요. 계속 실패하면 NVIDIA 드라이버 호환성을 확인하세요.","A required GPU DLL could not be loaded. Check the DLL name and error below, repair using the TF agent offline installer, and restart Premiere Pro. If it persists, check NVIDIA driver compatibility.","GPU実行に必要なDLLを読み込めません。下記のDLL名とエラーを確認し、TF agentのオフラインインストーラーで修復してPremiere Proを再起動してください。解消しない場合はNVIDIAドライバーの互換性を確認してください。"],
    ["runtime.issue.gpuMemory","GPU 메모리가 부족해 작업을 중단했습니다. GPU를 사용하는 다른 작업을 종료하고, 자막 구간이나 음성 합성 텍스트를 짧게 나누어 다시 실행하세요.","The operation stopped because GPU memory is insufficient. Close other GPU workloads and retry with a shorter subtitle range or smaller chunks of speech text.","GPUメモリ不足で処理を停止しました。他のGPU処理を終了し、字幕区間や音声合成テキストを短く分割して再実行してください。"],
    ["runtime.issue.gpuRuntime","GPU 실행 환경을 사용할 수 없습니다. NVIDIA 드라이버를 확인하고, TF agent 오프라인 설치본으로 런타임을 복구한 뒤 Premiere Pro를 다시 시작하세요. 아래 실제 오류에서 실패 원인을 확인할 수 있습니다.","The GPU runtime is unavailable. Check the NVIDIA driver, repair the runtime using the TF agent offline installer, and restart Premiere Pro. The original error below identifies the failure.","GPU実行環境を利用できません。NVIDIAドライバーを確認し、TF agentのオフラインインストーラーでランタイムを修復してPremiere Proを再起動してください。原因は下記の実際のエラーで確認できます。"],
    ["runtime.issue.packageMissing","필수 라이브러리를 불러오지 못했습니다. 아래 패키지 이름을 확인하고 TF agent 오프라인 설치본으로 복구하세요.","A required library could not be imported. Check the package name below and repair using the TF agent offline installer.","必須ライブラリを読み込めません。下記のパッケージ名を確認し、TF agentのオフラインインストーラーで修復してください。"],
    ["runtime.issue.modelMissing","필요한 모델 파일을 열지 못했습니다. 아래 파일 경로와 오류를 확인하고 TF agent 오프라인 설치본으로 모델을 복구하세요.","A required model file could not be opened. Check the file path and error below and restore the models using the TF agent offline installer.","必要なモデルファイルを開けません。下記のパスとエラーを確認し、TF agentのオフラインインストーラーでモデルを復元してください。"],
    ["runtime.issue.detail","실제 오류","Original error","実際のエラー"],
    ["operation.tts.voiceLoading", "음성 불러오는 중", "Loading voices", "音声を読み込み中"],
    ["operation.tts.voiceListLoading", "음성 목록을 불러오는 중입니다.", "Loading the voice list.", "音声一覧を読み込み中です。"],
    ["operation.tts.engineChecking", "TTS 엔진과 GPU 상태를 확인하는 중입니다.", "Checking TTS engine and GPU status.", "TTSエンジンとGPUの状態を確認中です。"],
    ["operation.tts.generating", "TTS 생성 준비 중입니다.", "Preparing TTS generation.", "TTS生成を準備中です。"],
    ["operation.tts.gpuChecking", "GPU TTS 엔진 확인 중", "Checking the GPU TTS engine", "GPU TTSエンジンを確認中"],
    ["operation.tts.breathing", "대사 호흡 정리 중", "Cleaning up speech breathing", "台詞のブレスを調整中"],
    ["operation.tts.samplePreparing", "샘플 음성 준비 중", "Preparing sample audio", "サンプル音声を準備中"],
    ["operation.tts.saveProject", "프로젝트 TTS 폴더에 저장 중", "Saving to the project TTS folder", "プロジェクトのTTSフォルダーへ保存中"],
    ["operation.tts.resultUpdating", "결과 파일 저장 및 목록 갱신 중", "Saving the result file and updating the list", "結果ファイルを保存し一覧を更新中"]
  ];
  var LEGACY_SOURCE_KEYS = {};
  var LEGACY_MESSAGES = { ko: {}, en: {}, ja: {} };

  LEGACY_ENTRIES.forEach(function (entry) {
    var key = entry[0];
    LEGACY_SOURCE_KEYS[entry[1]] = key;
    LEGACY_MESSAGES.ko[key] = typeof entry[4] === "string" ? entry[4] : entry[1];
    LEGACY_MESSAGES.en[key] = entry[2];
    LEGACY_MESSAGES.ja[key] = entry[3];
  });

  var RUNTIME_TEXT_ENTRIES = [
    {
      source: /^검색 중입니다: (.+)$/,
      ko: "검색 중입니다: {1}",
      en: "Searching: {1}",
      ja: "検索中: {1}"
    },
    {
      source: /^현재 선택 클립: (.+)$/,
      ko: "현재 선택 클립: {1}",
      en: "Currently selected clip: {1}",
      ja: "現在の選択クリップ: {1}"
    },
    {
      source: /^현재 선택 중첩 클립: (.+)$/,
      ko: "현재 선택 중첩 클립: {1}",
      en: "Currently selected nested clip: {1}",
      ja: "現在の選択ネストクリップ: {1}"
    },
    {
      source: /^선택한 원본 오디오 ([0-9]+)개의 미디어 경로를 확인하는 중입니다\.$/,
      ko: "선택한 원본 오디오 {1}개의 미디어 경로를 확인하는 중입니다.",
      en: "Checking media paths for {1} selected source audio clips.",
      ja: "選択した元オーディオ{1}件のメディアパスを確認中です。"
    },
    {
      source: /^선택한 원본 오디오 ([0-9]+)개를 한 번씩 스캔하는 중입니다\.$/,
      ko: "선택한 원본 오디오 {1}개를 한 번씩 스캔하는 중입니다.",
      en: "Scanning each of the {1} selected source audio clips once.",
      ja: "選択した元オーディオ{1}件を1回ずつスキャン中です。"
    },
    {
      source: /^ffmpeg 스캔 중 ([0-9]+)\/([0-9]+): (.+)$/,
      ko: "ffmpeg 스캔 중 {1}/{2}: {3}",
      en: "ffmpeg scan {1}/{2}: {3}",
      ja: "ffmpegスキャン中 {1}/{2}: {3}"
    },
    {
      source: /^스캔 완료 ([0-9]+)\/([0-9]+): (.+)$/,
      ko: "스캔 완료 {1}/{2}: {3}",
      en: "Scan complete {1}/{2}: {3}",
      ja: "スキャン完了 {1}/{2}: {3}"
    },
    {
      source: /^스캔 실패: (.+)$/,
      ko: "스캔 실패: {1}",
      en: "Scan failed: {1}",
      ja: "スキャン失敗: {1}"
    },
    {
      source: /^ffmpeg로 무음 구간을 감지하는 중입니다: (.+)$/,
      ko: "ffmpeg로 무음 구간을 감지하는 중입니다: {1}",
      en: "Detecting silent ranges with ffmpeg: {1}",
      ja: "ffmpegで無音区間を検出中です: {1}"
    },
    {
      source: /^무음 구간 스캔에 실패했습니다: (.+)$/,
      ko: "무음 구간 스캔에 실패했습니다: {1}",
      en: "Silence scan failed: {1}",
      ja: "無音区間スキャンに失敗しました: {1}"
    },
    {
      source: /^무음 구간 ([0-9]+)개 감지$/,
      ko: "무음 구간 {1}개 감지",
      en: "{1} silent ranges detected",
      ja: "無音区間を{1}件検出"
    },
    {
      source: /^타임라인 위치 이동 중: (.+)$/,
      ko: "타임라인 위치 이동 중: {1}",
      en: "Moving to timeline position: {1}",
      ja: "タイムライン位置へ移動中: {1}"
    },
    {
      source: /^(.+) 위치로 이동 중: (.+)$/,
      ko: "{1} 위치로 이동 중: {2}",
      en: "Moving to {1}: {2}",
      ja: "{1}の位置へ移動中: {2}"
    },
    {
      source: /^선택한 시퀀스를 열고 화자 카메라 컷 트랙을 인식하는 중입니다\.$/,
      ko: "선택한 시퀀스를 열고 화자 카메라 컷 트랙을 인식하는 중입니다.",
      en: "Opening the selected sequence and detecting speaker camera cut tracks.",
      ja: "選択したシーケンスを開き、話者カメラカットトラックを認識中です。"
    },
    {
      source: /^트랙 간 상대 음량과 음성 활동을 ffmpeg로 분석 중입니다\. ([0-9]+)\/([0-9]+) · (.+)$/,
      ko: "트랙 간 상대 음량과 음성 활동을 ffmpeg로 분석 중입니다. {1}/{2} · {3}",
      en: "Analyzing relative volume and voice activity across tracks with ffmpeg. {1}/{2} · {3}",
      ja: "ffmpegでトラック間の相対音量と音声活動を分析中です。{1}/{2}・{3}"
    },
    {
      source: /^화자 카메라 컷을 적용하는 중입니다\. (.+)$/,
      ko: "화자 카메라 컷을 적용하는 중입니다. {1}",
      en: "Applying speaker camera cuts. {1}",
      ja: "話者カメラカットを適用中です。{1}"
    },
    {
      source: /^(.+) 대상 구간 새로고침 중$/,
      ko: "{1} 대상 구간 새로고침 중",
      en: "Refreshing {1} target range",
      ja: "{1}の対象区間を更新中"
    },
    {
      source: /^(.+) 대상 시퀀스 확인 중$/,
      ko: "{1} 대상 시퀀스 확인 중",
      en: "Checking the {1} target sequence",
      ja: "{1}の対象シーケンスを確認中"
    },
    {
      source: /^설치 중: (.+)$/,
      ko: "설치 중: {1}",
      en: "Installing: {1}",
      ja: "インストール中: {1}"
    },
    {
      source: /^자동 설치\/복구 중: (.+)$/,
      ko: "자동 설치/복구 중: {1}",
      en: "Automatic install/repair: {1}",
      ja: "自動インストール・修復中: {1}"
    },
    {
      source: /^GPU 음성 생성 중: (.+)$/,
      ko: "GPU 음성 생성 중: {1}",
      en: "Generating voice on GPU: {1}",
      ja: "GPUで音声を生成中: {1}"
    },
    {
      source: /^GPU 샘플 생성 중: (.+)$/,
      ko: "GPU 샘플 생성 중: {1}",
      en: "Generating sample on GPU: {1}",
      ja: "GPUでサンプルを生成中: {1}"
    },
    {
      source: /^TTS를 생성하는 중입니다: (.+)$/,
      ko: "TTS를 생성하는 중입니다: {1}",
      en: "Generating TTS: {1}",
      ja: "TTSを生成中です: {1}"
    },
    {
      source: /^수정된 문장 재생성 중: (.+)$/,
      ko: "수정된 문장 재생성 중: {1}",
      en: "Regenerating edited sentences: {1}",
      ja: "編集した文章を再生成中: {1}"
    },
    {
      source: /^샘플을 준비하는 중입니다: (.+)$/,
      ko: "샘플을 준비하는 중입니다: {1}",
      en: "Preparing sample: {1}",
      ja: "サンプルを準備中です: {1}"
    },
    {
      source: /^(.+) \(현재 열림\)$/,
      ko: "{1} (현재 열림)",
      en: "{1} (currently open)",
      ja: "{1}（現在開いています）"
    },
    {
      source: /^(.+) · 연결됨$/,
      ko: "{1} · 연결됨",
      en: "{1} · Connected",
      ja: "{1}・接続済み"
    },
    {
      source: /^(.+) · 연결 ?중$/,
      ko: "{1} · 연결 중",
      en: "{1} · Connecting",
      ja: "{1}・接続中"
    },
    {
      source: /^현재 타임라인 연결 완료: (.+) · 자막 구간 ([0-9]+)개$/,
      ko: "현재 타임라인 연결 완료: {1} · 자막 구간 {2}개",
      en: "Current timeline connected: {1} · {2} subtitle ranges",
      ja: "現在のタイムライン接続完了: {1}・字幕区間{2}件"
    },
    {
      source: /^현재 타임라인 연결 실패: (.+)$/,
      ko: "현재 타임라인 연결 실패: {1}",
      en: "Failed to connect the current timeline: {1}",
      ja: "現在のタイムライン接続に失敗しました: {1}"
    },
    {
      source: /^([0-9]+)개 폴더 연결됨$/,
      ko: "{1}개 폴더 연결됨",
      en: "{1} folders connected",
      ja: "フォルダー{1}件接続済み"
    },
    {
      source: /^현재 폴더에서 폴더 ([0-9]+)개, 파일 ([0-9]+)개를 불러왔습니다\.$/,
      ko: "현재 폴더에서 폴더 {1}개, 파일 {2}개를 불러왔습니다.",
      en: "Loaded {1} folders and {2} files from the current folder.",
      ja: "現在のフォルダーからフォルダー{1}件、ファイル{2}件を読み込みました。"
    },
    {
      source: /^TTS 엔진 준비됨 · GPU 전용 · (.+)$/,
      ko: "TTS 엔진 준비됨 · GPU 전용 · {1}",
      en: "TTS engine ready · GPU only · {1}",
      ja: "TTSエンジン準備完了・GPU専用・{1}"
    },
    {
      source: /^TTS 생성 준비 완료\. 결과는 (.+?) 에 저장됩니다\.$/,
      ko: "TTS 생성 준비 완료. 결과는 {1} 에 저장됩니다.",
      en: "Ready to generate TTS. Results will be saved to {1}.",
      ja: "TTS生成の準備ができました。結果は{1}に保存されます。"
    },
    {
      source: /^프로젝트 저장 위치 · (.+)$/,
      ko: "프로젝트 저장 위치 · {1}",
      en: "Project output location · {1}",
      ja: "プロジェクトの保存先・{1}"
    },
    {
      source: /^구간 ([0-9]+)$/,
      ko: "구간 {1}",
      en: "Segment {1}",
      ja: "区間{1}"
    },
    {
      source: /^문장 ([0-9]+) 내용$/,
      ko: "문장 {1} 내용",
      en: "Sentence {1} text",
      ja: "文{1}の内容"
    },
    {
      source: /^TTS 생성 완료: (.+)$/,
      ko: "TTS 생성 완료: {1}",
      en: "TTS generation complete: {1}",
      ja: "TTS生成完了: {1}"
    },
    {
      source: /^TTS 생성 실패: (.+)$/,
      ko: "TTS 생성 실패: {1}",
      en: "TTS generation failed: {1}",
      ja: "TTS生成失敗: {1}"
    },
    {
      source: /^미리듣기: (.+)$/,
      ko: "미리듣기: {1}",
      en: "Previewing: {1}",
      ja: "試聴中: {1}"
    },
    {
      source: /^프로젝트 가져오기 실패: (.+)$/,
      ko: "프로젝트 가져오기 실패: {1}",
      en: "Failed to import to the project: {1}",
      ja: "プロジェクトへの読み込みに失敗しました: {1}"
    },
    {
      source: /^시퀀스 추가 실패: (.+)$/,
      ko: "시퀀스 추가 실패: {1}",
      en: "Failed to add to the sequence: {1}",
      ja: "シーケンスへの追加に失敗しました: {1}"
    },
    {
      source: /^구간 재생성 완료: (.+)$/,
      ko: "구간 재생성 완료: {1}",
      en: "Segment regeneration complete: {1}",
      ja: "区間の再生成完了: {1}"
    },
    {
      source: /^구간 재생성 실패: (.+)$/,
      ko: "구간 재생성 실패: {1}",
      en: "Segment regeneration failed: {1}",
      ja: "区間の再生成失敗: {1}"
    },
    {
      source: /^([0-9]+)번 구간 재생성 준비 중$/,
      ko: "{1}번 구간 재생성 준비 중",
      en: "Preparing to regenerate segment {1}",
      ja: "区間{1}の再生成を準備中"
    },
    {
      source: /^([0-9]+)번 구간 재생성 중$/,
      ko: "{1}번 구간 재생성 중",
      en: "Regenerating segment {1}",
      ja: "区間{1}を再生成中"
    },
    {
      source: /^([0-9]+)번 구간만 다시 합성하고 전체 음성과 SRT를 병합합니다\.$/,
      ko: "{1}번 구간만 다시 합성하고 전체 음성과 SRT를 병합합니다.",
      en: "Regenerating only segment {1}, then merging the full audio and SRT.",
      ja: "区間{1}のみを再合成し、音声全体とSRTを結合します。"
    },
    {
      source: /^프로젝트 Bin 가져오기 완료: (.+)$/,
      ko: "프로젝트 Bin 가져오기 완료: {1}",
      en: "Imported to project Bin: {1}",
      ja: "プロジェクトBinへの読み込み完了: {1}"
    },
    {
      source: /^음성\+캡션 추가 완료: (.+)$/,
      ko: "음성+캡션 추가 완료: {1}",
      en: "Audio and captions added: {1}",
      ja: "音声とキャプションの追加完了: {1}"
    },
    {
      source: /^시퀀스 추가 완료: (.+)$/,
      ko: "시퀀스 추가 완료: {1}",
      en: "Added to sequence: {1}",
      ja: "シーケンスへの追加完了: {1}"
    },
    {
      source: /^(-?[0-9.]+ dB) · ([0-9.]+)초 이상 · 앞뒤 ([0-9.]+)초 유지 · (.+)$/,
      ko: "{1} · {2}초 이상 · 앞뒤 {3}초 유지 · {4}",
      en: "{1} · at least {2} sec · keep {3} sec before/after · {4}",
      ja: "{1}・{2}秒以上・前後{3}秒を維持・{4}"
    },
    {
      source: /^(.+) · ([0-9.]+)초 · 선택 클립 ([0-9]+)개 · 오디오 조각 ([0-9]+)개$/,
      ko: "{1} · {2}초 · 선택 클립 {3}개 · 오디오 조각 {4}개",
      en: "{1} · {2} sec · {3} selected clips · {4} audio segments",
      ja: "{1}・{2}秒・選択クリップ{3}件・オーディオ断片{4}件"
    },
    {
      source: /^(.+) · ([0-9.]+)초 · 선택 클립 ([0-9]+)개$/,
      ko: "{1} · {2}초 · 선택 클립 {3}개",
      en: "{1} · {2} sec · {3} selected clips",
      ja: "{1}・{2}秒・選択クリップ{3}件"
    },
    {
      source: /^(.+) · ([0-9.]+)초 · 오디오 조각 ([0-9]+)개$/,
      ko: "{1} · {2}초 · 오디오 조각 {3}개",
      en: "{1} · {2} sec · {3} audio segments",
      ja: "{1}・{2}秒・オーディオ断片{3}件"
    },
    {
      source: /^(.+) · ([0-9.]+)초 · (.+) · 분할 ([0-9]+)개$/,
      ko: "{1} · {2}초 · {3} · 분할 {4}개",
      en: "{1} · {2} sec · {3} · {4} splits",
      ja: "{1}・{2}秒・{3}・{4}分割"
    },
    {
      source: /^(.+) · ([0-9.]+)초 · (.+)$/,
      ko: "{1} · {2}초 · {3}",
      en: "{1} · {2} sec · {3}",
      ja: "{1}・{2}秒・{3}"
    },
    {
      source: /^범위 내 ([0-9]+)개 · ([0-9]+)개 분석$/,
      ko: "범위 내 {1}개 · {2}개 분석",
      en: "{1} in range · {2} selected for analysis",
      ja: "範囲内{1}件・{2}件を分析"
    },
    {
      source: /^([0-9]+)개 오디오 클립이 준비되었습니다\. 무음 스캔을 시작하세요\.$/,
      ko: "{1}개 오디오 클립이 준비되었습니다. 무음 스캔을 시작하세요.",
      en: "{1} audio clips are ready. Start the silence scan.",
      ja: "オーディオクリップ{1}件の準備ができました。無音スキャンを開始してください。"
    },
    {
      source: /^([0-9]+)개 감지 · ([0-9]+)개 제거 예정$/,
      ko: "{1}개 감지 · {2}개 제거 예정",
      en: "{1} detected · {2} planned for removal",
      ja: "{1}件検出・{2}件削除予定"
    },
    {
      source: /^([0-9]+)개 표시 \/ ([0-9]+)개 유지 \/ ([0-9]+)개 제거 예정$/,
      ko: "{1}개 표시 / {2}개 유지 / {3}개 제거 예정",
      en: "{1} shown / {2} kept / {3} planned for removal",
      ja: "{1}件表示 / {2}件維持 / {3}件削除予定"
    },
    {
      source: /^([0-9]+)개 후보 · ([0-9]+)개 제거 예정$/,
      ko: "{1}개 후보 · {2}개 제거 예정",
      en: "{1} candidates · {2} planned for removal",
      ja: "候補{1}件・{2}件削除予定"
    },
    {
      source: /^([0-9]+)개 구간 중 (.+)$/,
      ko: "{1}개 구간 중 {2}",
      en: "{1} ranges · {2}",
      ja: "{1}区間中・{2}"
    },
    {
      source: /^현재 선택 클립 ([0-9]+)개$/,
      ko: "현재 선택 클립 {1}개",
      en: "{1} currently selected clips",
      ja: "現在の選択クリップ{1}件"
    },
    {
      source: /^분할 ([0-9]+)개$/,
      ko: "분할 {1}개",
      en: "{1} splits",
      ja: "{1}分割"
    },
    {
      source: /^((?:A|V)[0-9]+ · .+) · ([0-9]+)개$/,
      ko: "{1} · {2}개",
      en: "{1} · {2}",
      ja: "{1}・{2}件"
    },
    {
      source: /^(인\/아웃 구간|전체 시퀀스|현재 선택 클립|분석 범위) 스캔$/,
      ko: "{1} 스캔",
      en: "Scan {1}",
      ja: "{1}をスキャン"
    },
    {
      source: /^전체보기 · ([0-9]+)개$/,
      ko: "전체보기 · {1}개",
      en: "Show all · {1}",
      ja: "すべて表示・{1}件"
    },
    {
      source: /^(.+) · ([0-9]+) \/ ([0-9]+)개 표시 · 최대 ([0-9,]+)개 스캔 결과$/,
      ko: "{1} · {2} / {3}개 표시 · 최대 {4}개 스캔 결과",
      en: "{1} · {2} / {3} shown · up to {4} scan results",
      ja: "{1}・{2} / {3}件表示・最大{4}件のスキャン結果"
    },
    {
      source: /^(.+) · ([0-9]+) \/ ([0-9]+)개 표시$/,
      ko: "{1} · {2} / {3}개 표시",
      en: "{1} · {2} / {3} shown",
      ja: "{1}・{2} / {3}件表示"
    },
    {
      source: /^([0-9]+) \/ ([0-9]+)개 표시$/,
      ko: "{1} / {2}개 표시",
      en: "{1} / {2} shown",
      ja: "{1} / {2}件表示"
    },
    {
      source: /^([0-9]+)개 문장$/,
      ko: "{1}개 문장",
      en: "{1} sentences",
      ja: "文章{1}件"
    },
    {
      source: /^([0-9]+)–([0-9]+) \/ ([0-9]+)개$/,
      ko: "{1}–{2} / {3}개",
      en: "{1}–{2} of {3}",
      ja: "{1}～{2} / {3}件"
    },
    {
      source: /^([0-9]+)개$/,
      ko: "{1}개",
      en: "{1}",
      ja: "{1}件"
    },
    {
      source: /^([0-9]+)자$/,
      ko: "{1}자",
      en: "{1} characters",
      ja: "{1}文字"
    },
    {
      source: /^([0-9]+)줄$/,
      ko: "{1}줄",
      en: "{1} lines",
      ja: "{1}行"
    },
    {
      source: /^([0-9]+)단어$/,
      ko: "{1}단어",
      en: "{1} words",
      ja: "{1}単語"
    },
    {
      source: /^([0-9]+)구간$/,
      ko: "{1}구간",
      en: "{1} segments",
      ja: "{1}区間"
    },
    {
      source: /^([0-9.]+)초$/,
      ko: "{1}초",
      en: "{1} sec",
      ja: "{1}秒"
    }
  ];

  function runtimeTemplate(template, match, locale) {
    var normalized = normalizeLocale(locale || currentLocale);
    return String(template || "").replace(/\{([0-9]+)\}/g, function (_, index) {
      var value = match[Number(index)];
      var key = LEGACY_SOURCE_KEYS[String(value === undefined ? "" : value).trim()];
      var runtimeValue = key ? null : translateRuntimeText(value, normalized);
      return key ? translate(key, normalized) : (runtimeValue === null ? String(value === undefined ? "" : value) : runtimeValue);
    });
  }

  function translateRuntimeText(value, locale) {
    var text = String(value || "").trim();
    var normalized = normalizeLocale(locale || currentLocale);
    var entry;
    var match;
    var index;
    for (index = 0; index < RUNTIME_TEXT_ENTRIES.length; index += 1) {
      entry = RUNTIME_TEXT_ENTRIES[index];
      match = entry.source.exec(text);
      if (match) {
        return runtimeTemplate(entry[normalized] || entry[DEFAULT_LOCALE], match, normalized);
      }
    }
    return null;
  }

  function runtimeIssue(value) {
    var text = String(value || "");
    if (/^GPU fallback:/i.test(text)) { return "gpuFallback"; }
    if (/(?:CUDA|GPU|cuDNN|cuBLAS)[\s\S]*(?:out of memory|메모리.*부족)|CUDA_ERROR_OUT_OF_MEMORY/i.test(text)) { return "gpuMemory"; }
    if (/(?:cublas|cudnn|cudart|onnxruntime_providers_cuda)[\w.\-]*\.dll|(?:DLL load failed|LoadLibrary failed)[sS]*(?:CUDA|GPU|torch|onnxruntime)/i.test(text)) { return "gpuLibrary"; }
    if (/No module named|ModuleNotFoundError/i.test(text)) { return "packageMissing"; }
    if (/(?:Unable to open|not found|missing|No such file)[\s\S]*(?:model\.bin|\.onnx|model file)|(?:model file|model\.bin|\.onnx)[\s\S]*(?:not found|missing|does not exist)/i.test(text)) { return "modelMissing"; }
    if (/NVIDIA.*(?:not detected|not found|감지하지 못|확인하지 못)|nvidia-smi.*not found/i.test(text)) { return "gpuMissing"; }
    if (/(?:CUDA|GPU|PyTorch|CUDAExecutionProvider)[\s\S]*(?:unavailable|not available|requires|failed|missing|did not bind|not found|감지되지|실패|찾지 못)|requires CUDA|did not bind[\s\S]*CUDAExecutionProvider/i.test(text)) { return "gpuRuntime"; }
    return "";
  }

  function formatRuntimeError(value, locale) {
    var text = String(value || "");
    var issue = runtimeIssue(text);
    return issue ? translate("runtime.issue." + issue, locale) + "\n\n" + translate("runtime.issue.detail", locale) + ": " + text : text;
  }

  function setRuntimeError(element, value) {
    var text = String(value || "");
    element.__tfAgentRuntimeError = runtimeIssue(text) ? text : null;
    element.textContent = formatRuntimeError(text);
  }

  function normalizeLocale(value) {
    var candidate = String(value || "").trim().toLowerCase().replace("_", "-").split("-")[0];
    return SUPPORTED_LOCALES.indexOf(candidate) >= 0 ? candidate : DEFAULT_LOCALE;
  }

  function translate(key, locale, values) {
    var normalized = normalizeLocale(locale || currentLocale);
    var message = MESSAGES[normalized][key] || LEGACY_MESSAGES[normalized][key];
    var params = values || {};
    if (typeof message !== "string") { message = MESSAGES[DEFAULT_LOCALE][key] || LEGACY_MESSAGES[DEFAULT_LOCALE][key]; }
    if (typeof message !== "string") { return key; }
    return message.replace(/\{([A-Za-z0-9_]+)\}/g, function (_, name) {
      return Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : "{" + name + "}";
    });
  }

  function translateDynamicText(value, locale) {
    var text = String(value || "").trim();
    var key = DYNAMIC_KEYS[text] || DYNAMIC_EXACT_KEYS[text];
    var legacyKey = LEGACY_SOURCE_KEYS[text];
    var runtimeTranslation = translateRuntimeText(text, locale);
    var storedPrefix = "저장됨 (";
    var prefixes = Object.keys(DYNAMIC_PREFIX_KEYS);
    var prefix;
    var detail;
    var index;
    if (key) { return translate(key, locale); }
    if (legacyKey) { return translate(legacyKey, locale); }
    if (runtimeTranslation !== null) { return runtimeTranslation; }
    if (text.indexOf(storedPrefix) === 0 && text.charAt(text.length - 1) === ")") {
      return translate("status.stored", locale) + " (" + text.slice(storedPrefix.length);
    }
    for (index = 0; index < prefixes.length; index += 1) {
      prefix = prefixes[index];
      if (text.indexOf(prefix) !== 0) { continue; }
      detail = translateDynamicDetail(text.slice(prefix.length), locale);
      return translate(DYNAMIC_PREFIX_KEYS[prefix], locale, { detail: detail });
    }
    return null;
  }

  function translateDynamicDetail(value, locale) {
    var detail = String(value || "");
    Object.keys(DYNAMIC_DETAIL_KEYS).forEach(function (source) {
      detail = detail.split(source).join(translate(DYNAMIC_DETAIL_KEYS[source], locale));
    });
    return detail.replace(/([0-9]+)개/g, function (_, count) {
      return translate("settings.tts.voiceCount", locale, { count: count });
    });
  }

  function applyElement(element, locale) {
    var textKey = element.getAttribute("data-i18n");
    var ariaKey = element.getAttribute("data-i18n-aria-label");
    var titleKey = element.getAttribute("data-i18n-title");
    var placeholderKey = element.getAttribute("data-i18n-placeholder");
    var descriptionKey = element.getAttribute("data-i18n-description");
    var navTitleKey = element.getAttribute("data-i18n-nav-title");
    var navSubtitleKey = element.getAttribute("data-i18n-nav-subtitle");
    var navTitle = navTitleKey ? element.querySelector(".tool-nav-copy strong") : null;
    var navSubtitle = navSubtitleKey ? element.querySelector(".tool-nav-copy small") : null;
    if (textKey) { element.textContent = translate(textKey, locale); }
    if (ariaKey) { element.setAttribute("aria-label", translate(ariaKey, locale)); }
    if (titleKey) { element.setAttribute("title", translate(titleKey, locale)); }
    if (placeholderKey) { element.setAttribute("placeholder", translate(placeholderKey, locale)); }
    if (descriptionKey) { element.setAttribute("data-tool-description", translate(descriptionKey, locale)); }
    if (navTitle) { navTitle.textContent = translate(navTitleKey, locale); }
    if (navSubtitle) { navSubtitle.textContent = translate(navSubtitleKey, locale); }
  }

  function applyDynamicElement(element, locale) {
    var current = String(element.textContent || "").trim();
    var ownRendered = element.__tfAgentI18nRenderedText;
    var translated = translateDynamicText(current, locale);
    var source;
    if (translated !== null) {
      element.setAttribute("data-i18n-source-text", current);
    } else if (ownRendered !== current) {
      element.removeAttribute("data-i18n-source-text");
    }
    source = element.getAttribute("data-i18n-source-text");
    translated = source ? translateDynamicText(source, locale) : null;
    if (translated !== null && translated !== current) {
      element.__tfAgentI18nRenderedText = translated;
      element.textContent = translated;
    } else if (translated !== null) {
      element.__tfAgentI18nRenderedText = translated;
    }
  }

  function applyLegacyTextNode(node, locale) {
    var current = String(node.nodeValue || "").trim();
    var source = node.__tfAgentI18nLegacySource;
    var rendered = node.__tfAgentI18nLegacyRendered;
    var key;
    var translated;
    if (node.parentElement && node.parentElement.__tfAgentRuntimeError) { return; }
    if (!current) { return; }
    if (!source || current !== rendered) {
      key = LEGACY_SOURCE_KEYS[current];
      translated = translateRuntimeText(current, locale);
      if (!key && translated === null) {
        node.__tfAgentI18nLegacySource = null;
        node.__tfAgentI18nLegacyRendered = null;
        return;
      }
      source = current;
      node.__tfAgentI18nLegacySource = source;
    }
    key = LEGACY_SOURCE_KEYS[source];
    translated = key ? translate(key, locale) : translateRuntimeText(source, locale);
    if (translated === null) { return; }
    if (current !== translated) { node.nodeValue = String(node.nodeValue || "").replace(current, translated); }
    node.__tfAgentI18nLegacyRendered = translated;
  }

  function applyLegacyAttributes(element, locale) {
    var attributes = ["aria-label", "title", "placeholder"];
    var state = element.__tfAgentI18nLegacyAttributes || {};
    attributes.forEach(function (attribute) {
      var current = String(element.getAttribute(attribute) || "").trim();
      var record = state[attribute];
      var key;
      var translated;
      if (!current) { return; }
      if (!record || current !== record.rendered) {
        key = LEGACY_SOURCE_KEYS[current];
        translated = translateRuntimeText(current, locale);
        if (!key && translated === null) { delete state[attribute]; return; }
        record = { source: current, rendered: current };
        state[attribute] = record;
      }
      key = LEGACY_SOURCE_KEYS[record.source];
      translated = key ? translate(key, locale) : translateRuntimeText(record.source, locale);
      if (translated === null) { return; }
      record.rendered = translated;
      if (current !== record.rendered) { element.setAttribute(attribute, record.rendered); }
    });
    element.__tfAgentI18nLegacyAttributes = state;
  }

  function applyLegacyElement(element, locale) {
    if (element.__tfAgentRuntimeError) {
      var notice = formatRuntimeError(element.__tfAgentRuntimeError, locale);
      if (element.textContent !== notice) { element.textContent = notice; }
      return;
    }
    applyLegacyAttributes(element, locale);
    Array.prototype.forEach.call(element.childNodes, function (node) {
      if (node.nodeType === 3) { applyLegacyTextNode(node, locale); }
    });
  }

  function applyLegacyTree(rootNode, locale) {
    if (!rootNode) { return; }
    if (rootNode.nodeType === 3) { applyLegacyTextNode(rootNode, locale); return; }
    if (rootNode.nodeType !== 1) { return; }
    applyLegacyElement(rootNode, locale);
    Array.prototype.forEach.call(rootNode.querySelectorAll("*"), function (element) {
      applyLegacyElement(element, locale);
    });
  }

  function apply(documentRef) {
    var doc = documentRef || (root && root.document);
    var selector = "[data-i18n], [data-i18n-aria-label], [data-i18n-title], [data-i18n-placeholder], [data-i18n-description], [data-i18n-nav-title], [data-i18n-nav-subtitle]";
    if (!doc) { return; }
    Array.prototype.forEach.call(doc.querySelectorAll(selector), function (element) {
      applyElement(element, currentLocale);
    });
    Array.prototype.forEach.call(doc.querySelectorAll("[data-i18n-dynamic]"), function (element) {
      applyDynamicElement(element, currentLocale);
    });
    applyLegacyTree(doc.body, currentLocale);
  }

  function observeDynamicText(documentRef) {
    if (!root || !root.MutationObserver || observer) { return; }
    observer = new root.MutationObserver(function (mutations) {
      mutations.forEach(function (mutation) {
        var target = mutation.target.nodeType === 1 ? mutation.target : mutation.target.parentElement;
        var dynamic = target && target.closest ? target.closest("[data-i18n-dynamic]") : null;
        if (dynamic) { applyDynamicElement(dynamic, currentLocale); }
        applyLegacyTree(mutation.target, currentLocale);
      });
    });
    observer.observe(documentRef.body, { attributes: true, attributeFilter: ["aria-label", "title", "placeholder"], childList: true, characterData: true, subtree: true });
  }

  function setLocale(locale, options) {
    var normalized = normalizeLocale(locale);
    var settings = options || {};
    var doc = settings.document || (root && root.document);
    var storage = settings.storage || (root && root.localStorage);
    var select;
    var status;
    currentLocale = normalized;
    try { if (storage) { storage.setItem(STORAGE_KEY, normalized); } } catch (_) {}
    if (!doc) { return normalized; }
    doc.documentElement.lang = normalized;
    select = doc.getElementById("uiLanguageSelect");
    if (select) { select.value = normalized; }
    if (settings.announce) {
      status = doc.getElementById("uiLanguageStatus");
      if (status) { status.setAttribute("data-i18n", "settings.language.applied"); }
    }
    apply(doc);
    if (root && root.dispatchEvent && root.CustomEvent) {
      root.dispatchEvent(new root.CustomEvent("tf-agent-locale-change", { detail: { locale: normalized } }));
    }
    return normalized;
  }

  function initialize(documentRef, storageRef) {
    var doc = documentRef || (root && root.document);
    var storage = storageRef || (root && root.localStorage);
    var stored = DEFAULT_LOCALE;
    var select;
    if (!doc) { return DEFAULT_LOCALE; }
    try { stored = storage ? storage.getItem(STORAGE_KEY) : DEFAULT_LOCALE; } catch (_) {}
    select = doc.getElementById("uiLanguageSelect");
    if (select) {
      select.addEventListener("change", function () {
        setLocale(select.value, { announce: true, document: doc, storage: storage });
      });
    }
    setLocale(stored, { document: doc, storage: storage });
    observeDynamicText(doc);
    return currentLocale;
  }

  function autoInitialize() {
    initialize(root.document, root.localStorage);
  }

  if (root && root.document) {
    if (root.document.readyState === "loading") { root.document.addEventListener("DOMContentLoaded", autoInitialize); }
    else { autoInitialize(); }
  }

  return Object.freeze({
    DEFAULT_LOCALE: DEFAULT_LOCALE,
    STORAGE_KEY: STORAGE_KEY,
    SUPPORTED_LOCALES: SUPPORTED_LOCALES.slice(),
    normalizeLocale: normalizeLocale,
    translate: translate,
    runtimeIssue: runtimeIssue,
    formatRuntimeError: formatRuntimeError,
    setRuntimeError: setRuntimeError,
    initialize: initialize,
    setLocale: setLocale,
    getLocale: function () { return currentLocale; },
    apply: apply
  });
});
