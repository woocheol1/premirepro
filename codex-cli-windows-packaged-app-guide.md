# Codex CLI Windows 설치본 운영 가이드

이 문서는 TFstudio Windows 설치본에서 Codex CLI 기반 대본 생성 기능을 운영하는 방법을 정리한다. 대상 독자는 설치본을 배포하거나, 다른 PC에서 Codex CLI 연결 문제를 진단해야 하는 개발자와 배포 담당자다.

현재 동작 확인된 권장 방식은 `codex exec --skip-git-repo-check`를 공통 실행 명령에 포함하고, Windows subprocess를 no-window로 실행하며, 실패 원인을 앱 로그에 남기는 방식이다.

## 개요

TFstudio는 Codex CLI를 설치본에 번들하지 않는다. 앱은 사용자 PC에 설치된 `codex` 실행 파일을 `PATH`에서 찾고, 해당 CLI를 로컬 실행 provider로 사용한다.

설정 화면에서 `Codex CLI`를 선택하면 backend는 다음 흐름을 사용한다.

1. `codex --version`으로 설치 여부와 버전을 확인한다.
2. `codex login status`로 인증 상태를 확인한다.
3. 대본, 리서치 스크립트, 제목, 시놉시스, 캐릭터, 일부 imagegen 기능에서 `codex exec`를 실행한다.

Codex CLI auth는 `OPENAI_API_KEY` 대체가 아니다. Google API, Vertex AI, OpenAI API key 흐름과 분리된 로컬 CLI 실행 provider다.

## 사용자 PC 준비 절차

1. Codex CLI를 사용자 PC에 설치한다.

2. 새 터미널을 열고 `codex`가 `PATH`에서 잡히는지 확인한다.

   ```powershell
   codex --version
   ```

   기대 결과는 `codex-cli 0.139.0`처럼 버전 문자열이 출력되는 것이다. 버전 번호는 설치 시점에 따라 달라질 수 있다.

3. Codex CLI에 로그인한다.

   ```powershell
   codex login
   ```

   Codex CLI 버전에 따라 브라우저 로그인이나 다른 인증 방식이 열릴 수 있다. 앱은 이 인증 세션을 사용한다.

4. 로그인 상태를 확인한다.

   ```powershell
   codex login status
   ```

   정상 상태면 TFstudio 설정 화면에서도 `available=true`, `authStatus=ok`로 확인되어야 한다.

5. 설치나 로그인 직후에는 TFstudio를 완전히 종료한 뒤 다시 실행한다.

   Windows에서 새로 설치된 `codex.CMD`가 `PATH`에 반영되려면 터미널이나 앱 프로세스를 새로 시작해야 할 수 있다.

## TFstudio 설정 절차

1. 설치본으로 TFstudio를 실행한다.

2. 설정 화면에서 텍스트 생성 provider 또는 Google auth mode에 해당하는 항목을 `Codex CLI`로 선택한다.

3. 연결 확인을 실행한다.

   backend는 `backend/app/api/controllers/settings_controller.py`의 Google connection check 흐름에서 `get_codex_cli_status()`를 호출한다. 정상 상태면 응답에 다음 값이 포함된다.

   ```json
   {
     "authMode": "codex_cli",
     "status": "success",
     "authStatus": "ok",
     "binarySource": "C:\\Users\\<사용자>\\AppData\\Roaming\\npm\\codex.CMD"
   }
   ```

4. 대본 생성 또는 리서치 스크립트 생성을 실행한다.

   `Codex CLI`가 선택되어 있으면 Google text generator 대신 Codex CLI 서비스가 호출된다.

## 핵심 구현 방식

Codex CLI 관련 구현은 다음 파일을 중심으로 구성된다.

| 역할 | 파일 |
| --- | --- |
| 공통 `codex exec` 명령 생성 및 subprocess 실행 | `backend/app/services/codex_cli/runner.py` |
| `codex` 실행 파일 발견, 버전 확인, auth 상태 확인 | `backend/app/services/codex_cli/discovery.py` |
| 대본, 리서치 스크립트, reference 분석, scene prompt 생성 | `backend/app/services/codex_cli/script_generation.py` |
| 제목 생성 | `backend/app/services/codex_cli/title_generation.py` |
| 시놉시스와 캐릭터 생성 | `backend/app/services/codex_cli/synopsis_generation.py` |
| Codex built-in imagegen bridge | `backend/app/services/codex_cli/imagegen_generation.py` |
| 상태 API와 title test API | `backend/app/api/controllers/codex_cli_controller.py` |
| 설정 화면 연결 확인 | `backend/app/api/controllers/settings_controller.py` |

### 실행 명령 구조

공통 실행 wrapper는 `build_codex_exec_command()`에서 `codex exec` 명령을 만든다. 현재 권장 명령 구조는 다음과 같다.

```powershell
codex exec --json --model gpt-5.5 -c model_reasoning_effort=medium --ephemeral --skip-git-repo-check --sandbox read-only --cd <runtime_root> -
```

중요한 옵션은 다음과 같다.

| 옵션 | 의미 |
| --- | --- |
| `--json` | Codex CLI stdout을 JSONL event stream으로 받는다. |
| `--ephemeral` | 세션 파일을 디스크에 남기지 않는 실행 모드다. |
| `--skip-git-repo-check` | git repository 밖에서도 `codex exec`를 허용한다. Windows 설치본에서 필수다. |
| `--sandbox read-only` | 텍스트 생성 작업에서 파일 쓰기를 막는다. |
| `--cd <runtime_root>` | Codex CLI 작업 루트를 TFstudio runtime base path로 지정한다. |
| `-` | prompt를 stdin으로 전달한다. |

imagegen 기능처럼 출력 파일을 만들어야 하는 기능은 `sandbox_mode="workspace-write"`와 `--add-dir <output_dir>`를 사용한다. 이 경우에도 `--skip-git-repo-check`는 동일하게 포함해야 한다.

### `.cmd` 실행 normalize

Windows에서 npm 전역 설치된 Codex CLI는 보통 `codex.CMD`로 잡힌다. Python subprocess가 `.cmd` 또는 `.bat` 파일을 직접 실행할 때 콘솔 창이 뜨거나 quoting 문제가 생길 수 있으므로 runner는 다음 형태로 normalize한다.

```powershell
cmd.exe /d /s /c "<codex.CMD ...>"
```

이 normalize는 `backend/app/services/codex_cli/runner.py`의 `_normalize_windows_batch_invocation()`에서 처리한다.

## 실제 root cause와 정식 해결책

설치본에서 확인된 실제 실패 메시지는 다음과 같았다.

```text
Not inside a trusted directory and --skip-git-repo-check was not specified.
```

원인은 설치본 실행 위치가 git repository가 아니라는 점이다. 개발 환경에서는 repo root에서 실행하므로 문제가 드러나지 않을 수 있다. 하지만 설치본은 `C:\Program Files`, `%LOCALAPPDATA%`, 또는 사용자가 설치한 앱 디렉터리에서 실행되며, 이 디렉터리는 일반적으로 git repository가 아니다.

Codex CLI는 `codex exec` 실행 시 기본적으로 git repository 또는 trusted directory 안인지 확인할 수 있다. 설치본 runtime path는 이 조건을 만족하지 않으므로 `--skip-git-repo-check`가 없으면 실행이 거부된다.

정식 해결책은 모든 TFstudio Codex CLI `exec` 명령에 `--skip-git-repo-check`를 포함하는 것이다.

```powershell
codex exec --json --ephemeral --skip-git-repo-check --sandbox read-only --cd <runtime_root> -
```

이 방식은 실제 설치본에서 동작 확인된 현재 권장 방식이다.

## CMD 창이 빠르게 뜨는 문제

### 원인

Windows packaged app에서 `codex.CMD` 또는 `cmd.exe`를 subprocess로 실행할 때 hidden window 옵션이 없으면 CMD 창이 순간적으로 나타날 수 있다.

사용자가 설정 화면에서 `Codex CLI` 상태를 확인하거나 대본 생성을 실행하면 다음 프로세스가 연속으로 실행될 수 있다.

1. `codex --version`
2. `codex login status`
3. `codex exec ...`

각 subprocess가 콘솔 창을 만들면 여러 CMD 창이 빠르게 켜졌다 꺼지는 것처럼 보인다.

### 해결

status probe와 실제 `codex exec` 모두 no-window subprocess 옵션을 사용해야 한다.

Windows에서 적용해야 하는 값은 다음과 같다.

| 옵션 | 적용 위치 | 목적 |
| --- | --- | --- |
| `CREATE_NO_WINDOW` | `creationflags` | 새 콘솔 창 생성을 막는다. |
| `CREATE_NEW_PROCESS_GROUP` | `creationflags` | timeout 시 프로세스 그룹 정리에 사용한다. |
| `STARTUPINFO` | `startupinfo` | Windows process startup 표시 방식을 지정한다. |
| `STARTF_USESHOWWINDOW` | `STARTUPINFO.dwFlags` | `wShowWindow` 값을 사용하도록 한다. |
| `SW_HIDE` | `STARTUPINFO.wShowWindow` | 창 표시를 숨긴다. |

probe 쪽 구현은 `backend/app/services/codex_cli/discovery.py`의 `_windows_hidden_subprocess_kwargs()`를 사용한다. 실제 exec 쪽 구현은 `backend/app/services/codex_cli/runner.py`의 `_windows_hidden_subprocess_kwargs()`를 사용한다.

## 로그 위치와 보존되는 정보

앱 로그는 Windows에서 다음 디렉터리에 저장된다.

```text
%LOCALAPPDATA%\TFstudio\logs\
```

일반 실행 로그 파일 이름은 날짜 기준이다.

```text
%LOCALAPPDATA%\TFstudio\logs\tfstudio_YYYYMMDD.log
```

예시는 다음과 같다.

```text
C:\Users\<사용자>\AppData\Local\TFstudio\logs\tfstudio_20260615.log
```

앱 시작 초기 로그는 별도 파일에도 남는다.

```text
%LOCALAPPDATA%\TFstudio\logs\bootstrap_startup.log
```

`main.py`의 `setup_logging()`은 `RotatingFileHandler`를 사용한다. 파일 하나는 최대 10MB이며 백업은 5개까지 유지한다. 날짜가 지난 `tfstudio_YYYYMMDD.log`는 retention 정책에 따라 정리될 수 있다.

Codex CLI 관련 로그에는 다음 정보가 남는다.

| 로그 항목 | 내용 |
| --- | --- |
| probe start | `codex --version`, `codex login status` 실행 시작 |
| probe finish | return code, stdout 길이, stderr 길이 |
| status summary | `available`, version, auth status, binary path |
| exec start | binary, cwd, timeout, model, reasoning effort, sandbox, command |
| exec finish | exit code, timeout 여부, elapsed ms, stdout/stderr 길이 |
| exec failure | redacted stderr tail, redacted stdout tail |
| timeout cleanup | `taskkill` 또는 `process.kill()` 처리 결과 |

로그에 prompt 본문을 남기면 안 된다. 실행 wrapper는 prompt를 stdin으로 전달하고, 로그에는 command 구조와 제한된 진단 tail만 남겨야 한다.

다음 값은 redaction 처리해야 한다.

| 민감 정보 | 로그 표시 |
| --- | --- |
| `access_token=...` | `access_token=<redacted>` |
| `refresh_token=...` | `refresh_token=<redacted>` |
| `Authorization: ...` | `Authorization=<redacted>` |
| `Bearer ...` | `Bearer <redacted>` |
| 이메일 주소 | `<redacted-email>` |

## 대표 오류별 조치

### `codex binary not found on PATH`

의미: 앱 프로세스가 `codex` 실행 파일을 찾지 못했다.

조치:

1. 사용자 PC에서 Codex CLI 설치 여부를 확인한다.
2. 새 터미널에서 다음 명령을 실행한다.

   ```powershell
   codex --version
   ```

3. 실패하면 Codex CLI 설치 경로가 `PATH`에 들어갔는지 확인한다.
4. 설치나 PATH 변경 후 TFstudio를 재시작한다.

### `authStatus`가 `missing` 또는 `expired`

의미: Codex CLI는 발견됐지만 로그인 세션이 없거나 만료됐다.

조치:

```powershell
codex login
codex login status
```

로그인 후 TFstudio 설정 화면에서 다시 연결 확인을 실행한다.

### `Not inside a trusted directory...`

의미: 설치본 runtime path가 git repository가 아니고, `codex exec` 명령에 `--skip-git-repo-check`가 없다.

조치:

1. 앱 빌드가 `backend/app/services/codex_cli/runner.py`의 `--skip-git-repo-check` 포함 버전인지 확인한다.
2. 포함되지 않은 빌드라면 `dist_test_noconsole`을 다시 빌드하고 설치본을 재배포한다.
3. 설치본 테스트에서 같은 오류가 재발하면 로그의 `[CodexCLI][exec] start ... command=...` 라인에 `--skip-git-repo-check`가 포함되어 있는지 확인한다.

### CMD 창이 뜸

의미: no-console build 또는 subprocess hidden window 옵션 중 하나가 빠졌을 가능성이 있다.

조치:

1. 빌드가 `--noconsole`로 생성됐는지 확인한다.
2. `discovery.py` probe와 `runner.py` exec 양쪽에 `CREATE_NO_WINDOW`, `STARTUPINFO`, `SW_HIDE`가 적용되어 있는지 확인한다.
3. `codex.CMD`가 `cmd.exe /d /s /c`로 normalize되는 경로에서도 hidden option이 유지되는지 테스트한다.

### timeout

의미: Codex CLI 실행이 제한 시간 안에 끝나지 않았다.

조치:

1. 네트워크 상태와 Codex CLI 로그인 상태를 확인한다.
2. 필요하면 timeout 환경변수를 늘린다.

   ```powershell
   $env:TFSTUDIO_CODEX_EXEC_TIMEOUT_SECONDS = "420"
   $env:TFSTUDIO_CODEX_VERSION_PROBE_TIMEOUT_SECONDS = "25"
   $env:TFSTUDIO_CODEX_AUTH_PROBE_TIMEOUT_SECONDS = "45"
   ```

3. 설치본 환경에서 영구 반영이 필요한 경우 환경변수 적용 방식은 별도 배포 정책으로 정한다.

### response parse error

의미: `codex exec --json` stdout에서 assistant final message를 읽지 못했거나, 최종 메시지가 기대 JSON shape이 아니었다.

조치:

1. 로그에서 `stdoutTail`과 `stderr`를 확인한다.
2. prompt가 `Return JSON only`와 예상 JSON shape을 포함하는지 확인한다.
3. parser가 full stdout을 받는지 확인한다. stdout 전체는 parser 입력으로 보존하고, 로그/응답 진단만 tail로 제한해야 한다.

## 배포 전 검증 체크리스트

### 1. Codex CLI 옵션 확인

배포 PC 또는 개발 PC에서 `--skip-git-repo-check` 옵션이 Codex CLI에 존재하는지 확인한다.

```powershell
codex exec --help
```

도움말에 다음 옵션이 있어야 한다.

```text
--skip-git-repo-check
    Allow running Codex outside a Git repository
```

### 2. 비-git 디렉터리 smoke test

설치본과 같은 조건을 만들기 위해 git repository가 아닌 임시 디렉터리를 `--cd`로 지정한다.

```powershell
$tmp = New-Item -ItemType Directory -Path "$env:TEMP\tfstudio_codex_nonrepo_smoke_$(Get-Random)"
'Return exactly this JSON object and nothing else: {"ok": true}' |
  codex exec --json --ephemeral --skip-git-repo-check --sandbox read-only --cd $tmp.FullName -
```

기대 결과는 exit code 0과 assistant final message의 `{"ok": true}`다.

`--skip-git-repo-check`를 제거했을 때 다음 오류가 나오면 설치본 root cause를 재현한 것이다.

```text
Not inside a trusted directory and --skip-git-repo-check was not specified.
```

### 3. 단위 테스트 실행

관련 테스트는 다음 묶음으로 실행한다.

```powershell
$env:PYTHONIOENCODING = "utf-8"
$env:PYTHONPATH = "backend"
backend\venv\Scripts\python.exe -m pytest `
  backend\tests\unit\services\test_codex_cli_bridge.py `
  backend\tests\unit\services\test_codex_cli_script_generation.py `
  backend\tests\unit\services\test_codex_cli_synopsis_generation.py `
  backend\tests\unit\services\test_codex_cli_imagegen_generation.py `
  backend\tests\unit\controllers\test_settings_codex_auth_mode.py `
  -q
```

확인해야 할 대표 테스트는 다음과 같다.

| 테스트 | 확인 내용 |
| --- | --- |
| `test_build_codex_exec_command_uses_json_stdin_and_read_only_sandbox` | `--skip-git-repo-check` 포함 여부 |
| `test_build_codex_exec_command_accepts_imagegen_writable_output_dir` | imagegen 명령에도 동일 플래그 포함 |
| `test_codex_probe_uses_no_window_flags_on_windows` | status probe no-window flag |
| `test_run_codex_exec_uses_no_window_flags_for_windows_cmd` | `.cmd` 실행 경로 no-window flag |
| `test_run_codex_exec_logs_nonzero_exit_with_redaction` | 실패 로그 redaction |
| `test_run_codex_text_prompt_returns_exec_diagnostics_on_failure` | 실패 응답의 exit/stderr/stdoutTail 보존 |

### 4. `dist_test_noconsole` 빌드

```powershell
$env:PYTHONIOENCODING = "utf-8"
python build_scripts\quick_test_build_noconsole.py
```

이 빌드는 PyInstaller `--noconsole` 빌드와 Inno Setup installer 생성을 포함한다.

### 5. 산출물 검증

```powershell
python .agents\skills\auto-build-noconsole\scripts\verify_dist_test_noconsole.py
```

기대 결과는 다음이다.

```text
VERIFY_OK
```

검증 스크립트는 다음을 확인한다.

| 항목 | 확인 내용 |
| --- | --- |
| backend venv import smoke | 필요한 Python dependency import |
| PyInstaller archive | 필수 모듈 포함 여부 |
| installer | `dist_test_noconsole\installer\*.exe` 존재 |
| split payload | `*.bin` payload 존재 |
| version | `version.json`과 `dist_test_noconsole\TFstudio\version.txt` 일치 |
| warn file | 필수 모듈 누락 여부 |

### 6. installer 이동

Inno Setup이 split payload를 만든 경우 installer `.exe`만 옮기면 설치가 실패한다. 다음 파일을 같은 폴더에 함께 옮긴다.

```text
dist_test_noconsole\installer\TFstudio-1.7.2-TestSetup-Korean-NoConsole.exe
dist_test_noconsole\installer\TFstudio-1.7.2-TestSetup-Korean-NoConsole-1.bin
dist_test_noconsole\installer\TFstudio-1.7.2-TestSetup-Korean-NoConsole-2.bin
```

파일명은 버전에 따라 달라질 수 있다. 같은 installer 폴더 안의 `.exe`와 `.bin`을 한 세트로 취급한다.

## 운영자가 확인할 로그 예시

정상 연결 확인 시 로그에는 다음 흐름이 남는다.

```text
[CodexCLI][probe] start command=... args=--version timeout_seconds=15
[CodexCLI][probe] finish command=... args=--version return_code=0 stdout_len=... stderr_len=...
[CodexCLI][probe] start command=... args=login status timeout_seconds=30
[CodexCLI][probe] finish command=... args=login status return_code=0 stdout_len=... stderr_len=...
[CodexCLI][status] available=True binary=... version=... auth_status=ok version_return_code=0 auth_return_code=0
```

대본 생성 성공 시 로그에는 다음 흐름이 남는다.

```text
[CodexCLI][exec] start binary=... cwd=... timeout_seconds=300 model=gpt-5.5 reasoning_effort=medium sandbox=read-only ...
[CodexCLI][exec] finish exit_code=0 timed_out=False elapsed_ms=... stdout_len=... stderr_len=... stderr_tail=
```

실패 시에는 다음 값이 중요하다.

```text
exit_code
timed_out
stderr_tail
stdout_tail
```

`stderr_tail`에 `Not inside a trusted directory...`가 보이면 현재 설치본이 `--skip-git-repo-check` 포함 버전인지 먼저 확인한다.

## 현재 권장 방식

현재 설치본에서 동작 확인된 Codex CLI 연결 방식은 다음 세 가지를 함께 적용하는 것이다.

1. `codex exec` 공통 명령에 `--skip-git-repo-check`를 항상 포함한다.
2. Windows subprocess 실행 시 `CREATE_NO_WINDOW`, `STARTUPINFO`, `SW_HIDE`를 적용해 CMD 창이 뜨지 않게 한다.
3. 실패 원인을 숨기지 않고 로그와 응답에 `exitCode`, `timedOut`, redacted `stderr`, redacted `stdoutTail`로 남긴다.

이 조합이 설치본의 비-git runtime path, Windows `.cmd` 실행 방식, 다른 PC의 auth/PATH 차이를 가장 안정적으로 다룬다.
