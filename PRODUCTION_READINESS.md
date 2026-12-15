# Production Readiness Assessment

**Status: NOT TIER 4 QUALIFIED**  
**Assessment scope:** public repository, default branch `main`; this is an engineering assessment, not a certification.

## What is established
- Local URL analysis is the primary risk signal; findings are explainable indicators, not a verdict that a site is malicious.
- Optional remote reputation lookup is disabled unless explicitly enabled and constrained to a configured trusted HTTPS origin.
- Assessed source revision: `d445d9f23f4bf6f7bfa4b471075f5392c5323159`.

## Remaining Tier 4 gates
1. Build a labeled, independently sourced phishing/benign corpus and calibrate false-positive/false-negative rates. Do not tune thresholds from anecdotal samples.
2. Complete a privacy review of page URL handling, extension permissions, local storage and optional remote reputation disclosure.
3. Add browser-version integration tests for Chromium and Firefox, including service-worker suspension, permission changes and update behavior.
4. Add reproducible packaging, signed releases, dependency/SBOM checks and rollback guidance.
5. Add an incident/reporting process for false positives, malicious pages and reputation-provider outages.

## Release boundary
The score is heuristic and can miss phishing or flag benign infrastructure. It must not be represented as a safe-browsing guarantee or a replacement for browser isolation, endpoint controls or user verification.

## Evidence
CI at the recorded head passed previously. Re-check exact-head CI before each release; CI alone does not establish detection efficacy or Tier 4 readiness.
