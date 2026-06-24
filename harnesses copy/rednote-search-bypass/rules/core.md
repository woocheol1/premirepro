# Core Rules

- Prefer page-driven capture over unsigned direct API calls when Rednote returns `406`.
- Use `domcontentloaded` for Rednote Playwright navigation; `networkidle` can hang.
- Treat `/api/sns/web/v1/login/activate` as a guest-session signal, not a real login.
- Capture `search/recommend` responses during navigation to `search_result?keyword=<encoded>&type=51`.
- Parse suggestions from `data.sug_items[].text`.
- Label suggestion-derived items as inferred search intelligence, not exact posts.
- For exact video lists, use a user-owned persistent browser profile and label rows as authenticated video cards only when card payloads are captured.
- Store the app profile under a user-local app-data path, not a repo folder or exported harness artifact.
- Preserve auth state during profile maintenance: never delete `Cookies`, `Local Storage`, `IndexedDB`, account files, QR data, or tokens.
- Limit automatic profile cleanup to browser cache categories such as `Default/Cache`, `Default/Code Cache`, `Default/GPUCache`, shader caches, extension/component CRX caches, and Crashpad reports.
- If the profile is locked by another browser process, report `profile_locked`; do not delete or overwrite the profile.
- If launch fails from profile corruption, quarantine the profile with a timestamped suffix and retry once with a fresh profile.
- Preserve original Chinese query terms beside Korean interpretation.
- Do not install packages, use live cookies, or perform QR login without explicit approval.
