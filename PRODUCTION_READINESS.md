# Production Readiness Assessment

**Status: NOT TIER 4 QUALIFIED**  
**Assessment scope:** public repository, default branch `main`; this is an engineering assessment, not a certification.

## What is established
- Local URL analysis is the primary risk signal; findings are explainable indicators, not a verdict that a site is malicious.
- Optional remote reputation lookup is disabled unless explicitly enabled and constrained to a configured trusted HTTPS origin.
- A Node VM integration harness now exercises the actual risk engine, annotation state, content script and background report handler together. It verifies local-only analysis, annotation, bounded report persistence and annotation/report clearing when the extension is disabled.
- That integrated test exposed and fixed a stale popup-report issue: disabling the extension now publishes a zeroed scan report to background storage.
- Real Chromium Manifest V3 integration now loads the unpacked extension, scans local fixture pages in two tabs, verifies popup report rendering, and checks that disabling protection clears DOM annotations in both tabs. Chromium integration CI run `49654331642` passed alongside the Node unit-test job. The smoke harness now also opens a second fixture tab and verifies annotation cleanup in both tabs; exact-head CI run `49660944965` passed both Chromium integration and Node unit tests. The Chromium harness now also stops the MV3 service-worker target through CDP, reloads a fixture tab, and verifies that content-script messaging wakes a fresh worker; exact-head CI run `49739583781` passed. The smoke harness terminates the MV3 service-worker target through CDP, reloads a fixture tab and confirms that the content-script report wakes a new worker.
- Assessed source revision: `179ac0aed32e59ff33425a3ffd14b5be3375df04`.

## Local laboratory verification (2026-12-30, Node 24.21)
- Syntax checks and 55 unit tests passed with networking disabled; no source changes were needed.
- The Chromium extension smoke test passed with Playwright 1.57.0.
- Not verified: Edge, Firefox, packaged or store installation.

## Remaining Tier 4 gates
1. Build a labeled, independently sourced phishing/benign corpus and calibrate false-positive/false-negative rates. Do not tune thresholds from anecdotal samples.
2. Complete a privacy review of page URL handling, extension permissions, local storage and optional remote reputation disclosure.
3. Extend browser qualification to Firefox, Chromium service-worker suspension/restart, permission changes, extension updates, navigation races and multi-tab behavior. The current Chromium smoke test is a component-level lab check, not browser certification.
4. Add reproducible packaging, signed releases, dependency/SBOM checks and rollback guidance.
5. Add an incident/reporting process for false positives, malicious pages and reputation-provider outages.

## Release boundary
The score is heuristic and can miss phishing or flag benign infrastructure. It must not be represented as a safe-browsing guarantee or a replacement for browser isolation, endpoint controls or user verification.
