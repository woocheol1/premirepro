# CLI Adapter

Runtime-specific notes only.

Use the same core workflow from `workflow.md`.

Suggested shell sequence:

```bash
cd frontend
npm run test:unit -- src/pages/__tests__/ShortsProjectDetail.test.tsx
npx eslint src/pages/ShortsProjectDetail.tsx src/pages/__tests__/ShortsProjectDetail.test.tsx
```

Run broader shorts regression tests when route/card/sidebar behavior is in scope.
