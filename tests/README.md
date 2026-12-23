# Automated tests

Playwright and TypeScript: 32 API tests and 10 UI tests.

```bash
cd tests
npm ci
npx playwright install chromium
npm test            # starts the app if it is not already running
```

| Command | What it does |
|---|---|
| `npm run test:api` / `npm run test:ui` | Runs one group |
| `npm run test:strict` | Shows the real failures caused by known bugs (macOS and Linux) |
| `npm run report` | Opens the HTML report |

- **Isolation:** every test starts with `POST /api/reset`. The app has one shared database, so tests run one at a time.
- **Known bugs:** 24 tests describe the correct behavior and fail today because of a bug. `knownBug('BUG-XX')` marks them as expected failures, so the build stays green. When a bug is fixed its test turns red, and the mark must be removed.
- **Selectors:** the tests use the `data-testid` attributes, not CSS or text.
