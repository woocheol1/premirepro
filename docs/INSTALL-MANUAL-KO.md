# TF agent 수동 설치 방법

이 설치본은 설치 직후 `cmd`나 PowerShell 설치 스크립트를 자동 실행하지 않습니다. 먼저 설치본으로 payload를 풀고, 아래 순서대로 필요한 항목만 직접 설치하세요.

## 설치할 파일

| 구분 | 파일명 또는 항목 | 링크 |
| --- | --- | --- |
| TF agent 설치본 | `TF-agent-0.1.8-setup.exe` | 배포 파일: `dist\release\TF-agent-0.1.8-setup.exe` |
| Premiere Pro | Adobe Premiere Pro | https://www.adobe.com/creativecloud/desktop-app.html |
| Codex CLI | `install.ps1` 또는 `@openai/codex` | https://developers.openai.com/codex/cli |
| Node.js LTS | Windows Installer `.msi`, 예: `node-v24.16.0-x64.msi` | https://nodejs.org/en/download |
| Python 3.11 | `python-3.11.9-amd64.exe` | https://www.python.org/downloads/release/python-3119/ |
| NVIDIA driver | GPU에 맞는 공식 드라이버 | https://www.nvidia.com/Download/index.aspx |

Python은 WhisperX/TTS 기능을 쓸 때만 필요합니다. Python 3.11.15는 현재 보안 소스 릴리스라 Windows 설치 파일이 없으므로, 3.11 계열 Windows 설치 파일이 필요하면 Python 3.11.9를 사용하세요.

## 처음 설치할 때 알아둘 점

기본 패널 설치에는 Python이 필요하지 않습니다. `install-premiere-agent.cmd`를 더블클릭하면 Premiere 패널만 설치하며, Python·WhisperX·로컬 TTS·Cloud TTS는 자동으로 설치하지 않습니다. 따라서 새 컴퓨터에서 Python이나 CUDA가 없어도 기본 패널 설치는 완료됩니다.

선택 기능은 기본 패널이 정상적으로 열린 것을 확인한 뒤 별도로 설치하세요.

- WhisperX와 로컬 Supertonic TTS: NVIDIA GPU와 최신 NVIDIA driver가 필요합니다.
- 로컬 TTS 설치기는 PyTorch CUDA 12.6과 호환되는 ONNX Runtime GPU 1.26.0을 사용합니다. `onnxruntime-gpu`를 1.27 이상으로 수동 업그레이드하지 마세요.
- 시스템 Python이 없더라도 `uv`가 있으면 로컬 TTS 설치기가 격리된 Python 3.11을 준비합니다.
- Cloud TTS는 시스템 Python 대신 `uv`가 관리하는 TF agent 전용 환경을 사용합니다.
- TF agent 전용 Python 환경은 `%LOCALAPPDATA%\TFAgent\tools\python\.venv`이며, 다른 프로그램의 Python 패키지는 변경하지 않습니다.

`uv`가 없다면 새 PowerShell에서 다음 명령으로 설치할 수 있습니다.

```powershell
winget install --id astral-sh.uv --exact --scope user
uv --version
```

## 설치 순서

1. Premiere Pro를 완전히 종료합니다.
2. `TF-agent-0.1.8-setup.exe`를 실행합니다.
3. 설치가 끝나면 PowerShell을 열고 payload 폴더로 이동합니다.

   ```powershell
   cd "$env:LOCALAPPDATA\TFAgent\installer\payload"
   ```

4. Premiere 패널을 설치합니다.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-premiere-agent.ps1 -Mode Copy -SkipTtsSetup
   ```

5. Premiere Pro를 다시 실행합니다.
6. `Window > Extensions (Legacy) > TF agent`를 엽니다.

## Codex CLI 설정

AI 보정/번역 기능을 쓰려면 Codex CLI를 설치하고 로그인해야 합니다.

```powershell
powershell -ExecutionPolicy Bypass -Command "irm https://chatgpt.com/codex/install.ps1 | iex"
codex --version
codex login
codex login status
```

`codex --version`이 실패하면 새 PowerShell을 열어 다시 확인하세요. 그래도 실패하면 Node.js LTS를 설치한 뒤 아래 npm 방식도 사용할 수 있습니다.

```powershell
npm install -g @openai/codex
codex --version
```

## 선택 기능 설치

WhisperX 자막 또는 TTS 기능을 사용할 때만 진행합니다.

1. NVIDIA driver를 설치하고 `nvidia-smi`가 실행되는지 확인합니다.
2. Python 3.11을 설치하거나, 위 안내대로 `uv`를 설치합니다.
3. PowerShell에서 payload 폴더로 이동합니다.
4. 필요한 스크립트만 직접 실행합니다.

   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-whisperx.ps1
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-supertone3-tts.ps1 -Repair
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-cloud-tts.ps1 -Mode Install
   ```

설치 후 상태만 다시 확인할 때는 다음 명령을 사용합니다.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\install-cloud-tts.ps1 -Mode Status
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
- WhisperX/TTS 실패 시 Python 3.11, NVIDIA driver, `nvidia-smi` 동작 여부를 먼저 확인합니다.
- API 키, Codex 로그인 파일, 토큰, 유료 TTS 라이선스 파일은 설치본에 넣지 않습니다.
