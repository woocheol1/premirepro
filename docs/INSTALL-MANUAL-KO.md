# TF agent 수동 설치 방법

Windows 설치본은 검증된 payload를 푼 뒤 기본 Premiere CEP 패널을 설치하고 `TF agent Setup Center`의 전체 자동 설치를 바로 시작합니다. 번호를 선택할 필요가 없으며 시스템 전역 Python이나 Node.js는 설치하지 않습니다.

## 설치할 파일

| 구분 | 파일명 또는 항목 | 링크 |
| --- | --- | --- |
| TF agent 최초 설치/전체 복구 | `TF-agent-0.1.10-setup.exe` | 배포 파일: `dist\release\TF-agent-0.1.10-setup.exe` |
| TF agent 업데이트 | `TF-agent-0.1.10-update.exe` | 배포 파일: `dist\release\TF-agent-0.1.10-update.exe` |
| Premiere Pro | Adobe Premiere Pro | https://www.adobe.com/creativecloud/desktop-app.html |
| Codex CLI | OpenAI 공식 Windows 설치 스크립트 | https://developers.openai.com/codex/cli |
| NVIDIA driver | GPU에 맞는 공식 드라이버 | https://www.nvidia.com/Download/index.aspx |

Python 기능이 현재 PC에 적용 가능하면 Setup Center가 해시로 검증한 전용 `uv`와 비공개 Python 3.11을 `%LOCALAPPDATA%\TFAgent` 아래에 자동 준비합니다. 사용자가 Python이나 `uv`를 미리 설치하거나 번호를 선택할 필요가 없습니다.

## 처음 설치할 때 알아둘 점

기본 패널 설치에는 Python이 필요하지 않습니다. Setup Center는 패널, Codex CLI, 공유 FFmpeg, Cloud TTS, 그리고 NVIDIA GPU가 있는 경우 WhisperX와 Supertonic을 자동 확인합니다. 이미 정상인 항목은 건너뛰고 누락되거나 호환되지 않는 항목만 설치합니다.

NVIDIA GPU가 없는 PC에서는 GPU 전용 항목을 `NOT_APPLICABLE`로 표시하고 나머지 설치를 계속합니다.

- WhisperX와 로컬 Supertonic TTS: NVIDIA GPU와 최신 NVIDIA driver가 필요합니다.
- 로컬 TTS 설치기는 PyTorch CUDA 12.6과 호환되는 ONNX Runtime GPU 1.26.0을 사용합니다. `onnxruntime-gpu`를 1.27 이상으로 수동 업그레이드하지 마세요.
- WhisperX, Supertonic, Cloud TTS는 각각 `envs\whisperx`, `envs\supertonic`, `envs\cloud-tts`의 별도 환경을 사용합니다.
- FFmpeg는 `tools\ffmpeg`에 한 번만 설치되어 자막·미디어·분석 기능이 함께 사용합니다.
- worker는 해당 기능을 실행할 때만 시작하며 Windows 서비스나 시작 프로그램으로 등록되지 않습니다.
- 모델과 런타임은 일반 제거/업데이트 때 보존되어 재설치 다운로드를 줄입니다.

## 설치 순서

1. Premiere Pro를 완전히 종료합니다.
2. 처음 설치하거나 전체 복구할 때 `TF-agent-0.1.10-setup.exe`를 실행합니다. 기존 설치를 패치할 때는 `TF-agent-0.1.10-update.exe`를 실행합니다.
3. 설치 완료 화면에서 자동 설치/복구 실행을 유지합니다.
4. 상태 점검과 필요한 설치가 자동 진행됩니다. 이미 준비된 항목은 건너뛰고, 실패하면 정확한 단계와 오류를 표시합니다.
5. Premiere Pro를 다시 실행하고 `Window > Extensions (Legacy) > TF agent`를 엽니다.

자동 기본 설치가 실패했을 때만 아래 복구 명령을 사용합니다.

```powershell
cd "$env:LOCALAPPDATA\TFAgent\installer\payload"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup
```

## Codex CLI 설정

AI 보정/번역 기능을 쓰려면 Codex CLI를 설치하고 로그인해야 합니다.

```powershell
powershell -ExecutionPolicy Bypass -Command "irm https://chatgpt.com/codex/install.ps1 | iex"
codex --version
codex login
codex login status
```

`codex --version`이 실패하면 새 PowerShell을 열어 다시 확인하고, Setup Center에서 Codex CLI 항목의 상세 오류를 확인하세요.

Setup Center는 설정 경로, 현재 PATH, 일반 설치 경로, npm shim, Windows에 등록된 PATH의 후보를 순서대로 검증합니다. 정상 설치·로그인된 CLI가 하나라도 있으면 설치나 업데이트를 다시 실행하지 않습니다. 로그인 누락 또는 만료만 확인되면 그 CLI로 `codex login`만 실행하며 `.codex` 로그인 상태나 토큰을 읽거나 삭제하지 않습니다. 설치 또는 로그인 직후에는 Premiere Pro를 완전히 종료한 뒤 다시 실행하세요.

## 선택 기능 설치

WhisperX 자막 또는 TTS 기능을 사용할 때만 진행합니다.

1. NVIDIA driver를 설치하고 `nvidia-smi`가 실행되는지 확인합니다.
2. PowerShell에서 payload 폴더로 이동합니다. Python과 `uv`는 미리 설치하지 않아도 됩니다.
3. 필요한 스크립트만 직접 실행합니다.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-whisperx.ps1
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-supertone3-tts.ps1 -Repair
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-cloud-tts.ps1 -Mode Install
   ```

설치 후 상태만 다시 확인할 때는 다음 명령을 사용합니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-cloud-tts.ps1 -Mode Status
```

런타임을 포함한 모든 선택 기능 데이터를 명시적으로 지우려면 Premiere Pro를 닫은 뒤 다음을 실행합니다. 일반 제거에서는 실행하지 않습니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\remove-tf-agent-runtime.ps1 -Purge
```

## 설치 확인

```powershell
Test-Path "$env:APPDATA\Adobe\CEP\extensions\com.dnal.premiereagent\CSXS\manifest.xml"
codex --version
codex login status
```

정상이라면 첫 명령은 `True`를 출력하고, Codex 명령은 버전과 로그인 상태를 출력합니다.

## 문제 체크리스트

- Premiere를 재시작했는지 확인합니다.
- 패널 폴더가 `%APPDATA%\Adobe\CEP\extensions\com.dnal.premiereagent`에 있는지 확인합니다.
- `codex --version`이 새 PowerShell에서 실행되는지 확인합니다.
- Codex 로그인 후 `codex login status`가 정상인지 확인합니다.
- WhisperX/TTS 실패 시 Setup Center의 정확한 실패 단계, NVIDIA driver, `nvidia-smi` 동작 여부를 먼저 확인합니다.
- API 키, Codex 로그인 파일, 토큰, 유료 TTS 라이선스 파일은 설치본에 넣지 않습니다.
