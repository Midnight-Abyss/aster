# Aster

A local-first Manifest V3 browser extension for explainable phishing-risk indicators.

PhishShield is the browser-facing product implemented in this repository. A Manifest V3 browser extension that locally analyses links on the current page and marks explainable phishing-risk indicators.

## Current implementation

- Scans HTTP and HTTPS anchors after page load and when the DOM changes.
- Uses a local heuristic engine; browsing URLs are not sent to a remote service.
- Detects embedded URL credentials, IP-literal hosts, punycode labels, brand-name impersonation, known shorteners, deep subdomain chains, redirect parameters and selected URL-risk indicators.
- Marks medium- and high-risk links without blocking navigation.
- Provides a popup with scan counts and an on/off control.
- Uses a Manifest V3 service worker and local extension storage.
- Includes deterministic unit tests for the URL risk engine.

## Install locally

1. Clone this repository.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge.
3. Enable Developer mode.
4. Select **Load unpacked** and choose the repository directory.
5. Open a normal HTTP or HTTPS page and select the PhishShield toolbar icon.

## Development checks

Node.js 20 or newer is recommended. No npm dependencies are required.

```bash
node --check risk_engine.js
node --check content_script.js
node --check background.js
node --check popup.js
node --test tests/*.test.js
```

GitHub Actions runs the same syntax checks and unit tests on pushes to `main`, plus a real Chromium smoke test. To run that test locally (Linux, needs `xvfb`):

```bash
npm install --no-save playwright@1.57.0
npx playwright install chromium
xvfb-run -a node browser-tests/extension-smoke.mjs
```

## Risk model

PhishShield produces a score from 0 to 100 and an explanatory list of indicators:

| Score | Label | Behavior |
|---:|---|---|
| 0–29 | Low | No visual annotation |
| 30–59 | Medium | Amber link outline |
| 60–100 | High | Red link outline |

The score is a heuristic signal, not a verdict that a site is malicious. An individual signal—such as a non-HTTPS URL, an unusual TLD or a URL shortener—is not proof of phishing. Users should verify the destination independently before entering credentials or payment details.

## Privacy

- URL analysis happens locally in the content script.
- No page URLs, browsing history or link contents are uploaded.
- The extension does not load remote scripts or threat feeds.
- Only aggregate scan counts are stored in extension-local storage.

## Current limitations

- The engine does not use a full Public Suffix List, a continuously updated threat-intelligence feed or machine-learning classification.
- Brand impersonation checks cover a small, explicit list and can produce false positives.
- Shortened URLs are identified but not expanded or fetched.
- The extension annotates links; it does not block navigation or guarantee protection.
- Each scan is bounded to 100,000 visited DOM elements and 5,000 analyzed links; a truncated report means some links were not inspected.
- Reputation lookup is opt-in and disabled by default. When enabled, only a normalized hostname is sent to an explicitly trusted HTTPS origin; paths, query strings and page content are not sent.
- Browser-internal pages and restricted origins cannot be scanned.

See [SECURITY.md](SECURITY.md) for the threat model and safe-use notes.


## Engineering roadmap

See [UPGRADE_ROADMAP.md](UPGRADE_ROADMAP.md) for prioritized gaps, implementation order and release gates.


## Unicode hostname analysis

The local risk engine includes a limited common-homoglyph skeleton for protected-brand impersonation, alongside mixed-script and punycode signals. It does not fetch or resolve URLs. This heuristic is not a full UTS #39 implementation or Public Suffix List, and its score is a triage signal rather than a phishing verdict.
