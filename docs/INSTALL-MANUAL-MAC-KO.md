# TF agent macOS 수동 설치 방법

## 지원 상태

- Windows 공개 배포물: `dist\release\TF-agent-0.1.10-setup.exe`, `dist\release\TF-agent-0.1.10-update.exe`
- macOS 공개 설치본: 아직 없음
- macOS 상태: CEP 패널은 수동 복사로 실행 가능, WhisperX/TTS 자동 설치 스크립트는 Windows/PowerShell/NVIDIA CUDA 기준이라 macOS 지원 대상이 아님

`install-premiere-agent.ps1`, `setup-tf-agent.ps1`, `installer/TF-agent.iss`는 Windows용입니다. macOS에서는 실행하지 않습니다.

## 공식 링크

| 대상 | 파일/명령 | 링크 |
| --- | --- | --- |
| Adobe Premiere Pro | Creative Cloud Desktop | https://www.adobe.com/creativecloud/desktop-app.html |
| Codex CLI | `install.sh`, `codex` | https://developers.openai.com/codex/cli |
| Codex CLI 설치 스크립트 | `https://chatgpt.com/codex/install.sh` | https://chatgpt.com/codex/install.sh |
| Node.js LTS | macOS installer 또는 package manager | https://nodejs.org/en/download |
| Python macOS | macOS installer | https://www.python.org/downloads/macos/ |

Node.js는 Codex CLI를 npm 방식으로 설치할 때만 필요합니다. Python은 현재 macOS 자동 엔진 설치 대상이 아닙니다.

## CEP 설치 경로

Premiere Pro용 Adobe PProPanel 문서 기준 기본 위치:

```text
/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent
```

CEP Cookbook에는 per-user 위치도 있습니다:

```text
~/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent
```

이 프로젝트 문서는 Premiere Pro 샘플 문서와 맞춰 루트 `/Library` 경로를 우선 사용합니다. 권한 문제가 있거나 조직 정책상 사용자 경로만 허용되는 경우에만 `~/Library` 경로를 보조로 사용하세요.

## 설치 순서

1. Premiere Pro를 종료합니다.
2. 내부 QA payload zip을 받은 경우 압축을 풉니다. 공개 배포용 macOS zip은 아직 없습니다.
3. Terminal에서 payload 폴더로 이동합니다. `CSXS`, `client`, `host` 폴더가 보여야 합니다.

   ```bash
   pwd
   ls CSXS client host
   ```

4. 기존 설치가 있으면 백업합니다.

   ```bash
   EXT_DIR="/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent"
   if [ -d "$EXT_DIR" ]; then
     sudo mv "$EXT_DIR" "$EXT_DIR.backup.$(date +%Y%m%d-%H%M%S)"
   fi
   ```

5. 패널 파일을 복사합니다.

   ```bash
   sudo mkdir -p "$EXT_DIR"
   sudo ditto CSXS "$EXT_DIR/CSXS"
   sudo ditto client "$EXT_DIR/client"
   sudo ditto host "$EXT_DIR/host"
   sudo ditto docs "$EXT_DIR/docs" 2>/dev/null || true
   sudo cp README.md "$EXT_DIR/README.md" 2>/dev/null || true
   ```

6. unsigned CEP 패널 로드를 허용합니다.

   ```bash
   for version in 9 10 11 12; do
     defaults write "$HOME/Library/Preferences/com.adobe.CSXS.$version.plist" PlayerDebugMode 1
   done
   ```

7. Premiere Pro를 다시 실행합니다.
8. `Window > Extensions (Legacy) > TF agent`를 엽니다.

## Codex CLI 설치와 확인

Codex 기반 기능을 쓰려면 macOS Terminal에서 Codex CLI를 설치하고 로그인해야 합니다.

```bash
curl -fsSL https://chatgpt.com/codex/install.sh | sh
codex --version
codex login
codex login status
```

공식 설치 스크립트의 기본 실행 파일 위치는 다음입니다.

```text
~/.local/bin/codex
```

Premiere Pro에서 실행된 CEP 패널은 로그인 셸의 PATH를 그대로 받지 못할 수 있습니다. 패널에서 Codex를 못 찾으면 아래 파일 중 하나를 만들고 실제 `codex` 경로를 적으세요.

```text
~/Library/Application Support/TFAgent/settings.json
~/Library/Application Support/PremiereAgent/settings.json
~/.config/TFAgent/settings.json
```

예시:

```json
{
  "codexPath": "~/.local/bin/codex"
}
```

Apple Silicon Homebrew 설치라면 보통 `/opt/homebrew/bin/codex`, Intel Homebrew 설치라면 보통 `/usr/local/bin/codex`입니다.

## Codex CLI 탐색 순서

패널은 macOS에서 다음 순서로 Codex CLI를 찾습니다.

1. `CODEX_BIN`
2. PATH의 `codex`
3. `CODEX_INSTALL_DIR/codex`
4. npm global prefix의 `bin/codex`
5. `~/.npm-global/bin/codex`
6. `~/.local/bin/codex`
7. `/opt/homebrew/bin/codex`
8. `/usr/local/bin/codex`
9. 사용자 `settings.json`
10. 최종 fallback `codex`

`codex exec --skip-git-repo-check`는 macOS에서도 유지합니다. CEP 패널 설치 폴더가 Git 저장소가 아닐 수 있기 때문입니다.

## 설치 후 확인

```bash
test -f "/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent/CSXS/manifest.xml" && echo OK
test -f "/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent/client/codex-adapter.js" && echo OK
codex --version
codex login status
```

정상이면 앞의 두 명령은 `OK`를 출력하고, Codex 명령은 버전과 로그인 상태를 출력합니다.

## 문제 체크리스트

- Premiere Pro를 완전히 종료한 뒤 다시 열었는지 확인합니다.
- 설치 폴더가 `/Library/Application Support/Adobe/CEP/extensions/com.dnal.premiereagent`인지 확인합니다.
- `CSXS/manifest.xml`, `client/index.html`, `client/codex-adapter.js`, `host/index.jsx`가 설치 폴더에 있는지 확인합니다.
- `defaults write ... PlayerDebugMode 1` 설정 후 Premiere Pro를 재시작했는지 확인합니다.
- Terminal에서 `codex --version`, `codex login status`가 되는지 확인합니다.
- Premiere Pro에서만 Codex를 못 찾으면 `~/Library/Application Support/TFAgent/settings.json`에 `codexPath`를 지정합니다.
- CEP 로그는 `/Library/Logs/CSXS/csxs11-PPRO.log`에서 확인합니다.
- OpenAI API 키, Codex 로그인 파일, 사용자 토큰, 유료 TTS 라이선스 파일은 payload나 설치 폴더에 넣지 않습니다.
