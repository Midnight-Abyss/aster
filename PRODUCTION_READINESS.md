# Production Readiness Assessment

**Status: NOT TIER 4 QUALIFIED**  
**Assessment scope:** public repository, default branch `main`; this is an engineering assessment, not a certification.

## What is established
- Local URL analysis is the primary risk signal; findings are explainable indicators, not a verdict that a site is malicious.
- Optional remote reputation lookup is disabled unless explicitly enabled and constrained to a configured trusted HTTPS origin.
- A Node VM integration harness now exercises the actual risk engine, annotation state, content script and background report handler together. It verifies local-only analysis, annotation, bounded report persistence and annotation/report clearing when the extension is disabled.
- That integrated test exposed and fixed a stale popup-report issue: disabling the extension now publishes a zeroed scan report to background storage.
- Exact-head CI run `49648799430` passed syntax checks and all Node tests.
- Assessed source revision: `baf655e17f91aa4e4090c30a1bf7faa42ea6f85c`.

## Remaining Tier 4 gates
1. Build a labeled, independently sourced phishing/benign corpus and calibrate false-positive/false-negative rates. Do not tune thresholds from anecdotal samples.
2. Complete a privacy review of page URL handling, extension permissions, local storage and optional remote reputation disclosure.
3. Add real-browser integration tests for Chromium and Firefox, including service-worker suspension, permission changes, content-script injection and update behavior. The current VM harness is not a browser certification.
4. Add reproducible packaging, signed releases, dependency/SBOM checks and rollback guidance.
5. Add an incident/reporting process for false positives, malicious pages and reputation-provider outages.

## Release boundary
The score is heuristic and can miss phishing or flag benign infrastructure. It must not be represented as a safe-browsing guarantee or a replacement for browser isolation, endpoint controls or user verification.
