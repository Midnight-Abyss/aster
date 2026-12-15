# PhishShield Upgrade Roadmap

## Objective
Improve local phishing-risk analysis without turning heuristic indicators into definitive verdicts or sending browsing data to a remote service.

## Priority map (each tier ordered easiest → hardest)

### P0 — Correctness and privacy
1. Preserve local-only analysis and minimal extension permissions. **Existing behavior retained.**
2. Expand deterministic tests for IP literals, shorteners, redirects, relative URLs and score saturation. **Done; CI passes.**
3. Keep risk explanations attached to each score and avoid automatic blocking based on one weak signal.
4. Harden DOM annotation against malformed and dynamically inserted links. **Fixed empty-original-title state loss; annotation restoration is covered by deterministic tests.**

### P1 — URL intelligence
1. Add a Public Suffix List implementation for registrable-domain comparison.
2. Improve Unicode/IDN confusable detection and brand-domain boundary handling.
3. Add robust nested redirect parsing without fetching destinations by default.
4. Add false-positive fixtures for legitimate brand subdomains and enterprise SSO URLs. **Added Microsoft Entra, Apple ID and enterprise SSO regression fixtures; Microsoft’s microsoftonline.com identity domain is recognized as an official brand domain.**

### P2 — Optional intelligence
1. Add an opt-in, privacy-preserving threat-feed import that stores indicators locally.
2. Add rule versioning, expiry and provenance.
3. Add browser compatibility checks for Chromium-based browsers and Firefox where APIs permit.

### P3 — Advanced detection
1. Add optional on-device statistical classification with transparent feature contributions.
2. Add local allowlists and per-site policy controls.
3. Add explainable risk calibration using a versioned, reviewed dataset.

## Non-linear implementation workflow
Prioritize correctness and false-positive control before new signals. Each rule change must include positive, negative and adversarial URL fixtures and preserve the local-only privacy contract.

## Exit criteria
No browsing data exfiltration, deterministic scoring, explainable reasons, and measured false-positive behavior.


## Implementation update — 2026-12-13

### Redirect-origin analysis
- Compare full URL origins rather than hostnames when evaluating redirect parameters, so protocol and port changes on the same hostname are not missed.

This slice is committed to `main`. CI and regression-test status are tracked in the implementation batch report; unresolved higher-priority roadmap items remain open.


## Implementation update — 2026-12-13 (nested redirect analysis)

- Redirect analysis now follows same-origin redirect wrappers recursively to a bounded depth and inspects up to two decoding layers for nested external destinations.
- Destination analysis remains local: no redirect destination is fetched or opened.
- Added regression fixtures for nested same-origin wrappers, double-encoded external destinations and IPv6 literal hosts.
- Validation: syntax checks and the URL risk-engine unit suite passed in CI.


## Implementation update — 2026-12-13 (brand-token false-positive control)

- Brand impersonation detection now matches complete hyphen-delimited brand tokens rather than arbitrary substrings.
- Legitimate infrastructure hostnames such as `googleusercontent.com` no longer trigger the protected-brand signal solely because a label contains a brand string.
- Explicit impersonation patterns such as `paypal-login.example` remain detectable.
- Added positive and negative regression fixtures. The engine remains heuristic and local-only; this is not a full Public Suffix List implementation.


## Implementation update — 2026-12-13 (mixed-script IDN signal)

- Added a deterministic mixed-script hostname signal for raw Unicode authorities containing a mixture of Latin, Greek or Cyrillic characters.
- The analyzer inspects the original authority before browser URL parsing converts internationalized labels to punycode; it does not fetch or resolve the host.
- Single-script IDNs continue to receive the existing punycode signal. This is a heuristic signal, not a Unicode confusables database or full PSL implementation.


## Remaining release phases — 2026-12-14

- **P0 — URL parsing:** retain local-only analysis and expand regression fixtures for IDNA edge cases, Unicode normalization, nested redirects and malformed authorities.
- **P1 — Domain intelligence:** integrate a maintained Public Suffix List and UTS #39 confusable-skeleton analysis; the current brand-token and mixed-script heuristics are not a full PSL or Unicode security implementation.
- **P2 — Detection quality:** add versioned, sourced threat indicators, calibration datasets and explainable score evaluation. Do not convert heuristic scores into claims of confirmed phishing.
- **P3 — Browser operations:** test Chromium/Firefox MV3 compatibility, performance bounds and accessibility. No browsing URL telemetry is required.


## Implementation update — 2026-12-14 (Unicode brand-confusable signal)

- Added a bounded local confusable skeleton for a reviewed set of common Cyrillic/Greek homoglyphs and protected brand tokens. Single-script spoof strings such as Cyrillic-lookalike PayPal labels can now trigger an explicit heuristic reason even when the browser has already punycoded the hostname.
- Official protected-brand domains are excluded from this signal. Tests cover a single-script homoglyph, official-domain negative case, and the no-network analysis contract.
- This is not a complete UTS #39 confusables implementation, Public Suffix List, or proof of malicious intent. Full IDNA/PSL integration and calibration against a labeled corpus remain open.


## Cloud experimentation plan — 2026-12-14

A project-specific alternatives matrix and prioritized, non-linear implementation path is maintained in [docs/EXPERIMENTAL_ALTERNATIVES.md](docs/EXPERIMENTAL_ALTERNATIVES.md). The plan separates low-risk local contract work, opt-in cloud prototypes, and production-only validation. No paid AWS resources or external provider accounts were provisioned as part of this planning commit. Local/offline behavior remains the baseline; provider migrations require parity tests and explicit operational approval.


## Cloud experiment implementation — 2026-12-14

- Added an opt-in remote reputation contract that sends a normalized hostname only over HTTPS. It is disabled by default, validates provider responses, and never transmits paths, query strings or page content.



## Implementation update — 2026-12-14 (IDNA separator normalization)

- Raw URL authorities are normalized with NFKC and the three IDNA dot-separator variants (U+3002, U+FF0E, U+FF61) are canonicalized before brand-confusable token analysis.
- Added positive fixtures proving that Unicode separators cannot hide a confusable protected-brand label, plus a negative fixture preserving legitimate official-brand subdomains.
- This is a targeted normalization improvement, not a complete UTS #39 confusable-skeleton implementation or Public Suffix List integration.
- Validation: Aster CI passed on commit `7508300e`.


## Implementation update — 2026-12-14 (remote reputation hostname boundary)

- The opt-in reputation adapter now rejects IP literals, host:port inputs, single-label hosts and malformed DNS labels before invoking the injected network transport.
- Added regression coverage proving rejected inputs never call the provider transport.
- The feature remains disabled by default and still transmits only the normalized hostname when explicitly enabled. Provider endpoint trust/allowlisting and remote-provider privacy review remain separate release gates.
- Validation: CI run pending for commit `3ede7c221ec95e7447598ddbba4a88bcfe96b2d7`.


## Implementation update — 2026-12-14 (remote reputation endpoint trust)

- Remote reputation lookup now requires the exact HTTPS origin to appear in an explicit trusted-origin list; arbitrary HTTPS endpoints are rejected before transport invocation.
- IP-literal and single-label provider hosts are rejected, redirects remain disabled, and the request has a five-second timeout.
- Regression tests cover absent trust configuration, origin mismatch, malformed provider responses and rejected hostname inputs.
- Validation: Aster CI passed on commit `cf13da856a041a9fe0eac85052f84ed4714f3f4a` (run 49345758467).
- This protects the adapter boundary; the provider origin/key management and privacy review for any real deployment remain operator/release gates. The adapter remains opt-in and transmits only the normalized hostname.

## Implementation update — 2026-12-14 (DNS root-dot canonicalization)

- Fixed the remote reputation hostname canonicalizer to strip a literal DNS root dot. The prior over-escaped regular expression did not match the trailing dot, so fully qualified names could be forwarded in a non-canonical form.
- Added a regression test proving `Example.COM.` is sent to the explicitly trusted provider as `example.com`. No DNS resolution or network trust expansion is introduced.


## Remote reputation response bounds (2026-12-15)

- Remote reputation responses are now read as text and bounded to 16 KiB before JSON parsing, preventing untrusted provider responses from being parsed without a size limit.
- Malformed JSON and schema-invalid payloads fail closed; existing endpoint-origin pinning, HTTPS-only transport, redirect rejection and timeout remain in place.
- Added a regression proving oversized response bodies are rejected before parsing.
- This is a response-resource bound, not provider authenticity or reputation accuracy validation. Provider trust and freshness governance remain open.


## Implementation update — 2026-12-15 (stream-bounded remote reputation responses)

- Replaced response.text() buffering with a streaming byte reader that enforces the 16 KiB ceiling while data is consumed, cancels the reader immediately when the ceiling is crossed, and decodes UTF-8 strictly before JSON parsing.
- The adapter now rejects response objects without a readable byte stream rather than falling back to an unbounded body read.
- Updated provider mocks to exercise the streaming interface, including oversized-body rejection.
- Boundary: a browser/runtime may allocate an individual stream chunk before application code can inspect its size; the adapter prevents accumulation of an oversized complete response. Provider authenticity and reputation accuracy remain independent release gates.


## Implementation update — 2026-12-15 (remote reputation stream chunk bound)

- The 16 KiB remote reputation response reader now also caps the number of stream chunks at 4,096, preventing an endless stream of zero-byte chunks from consuming unbounded CPU while staying under the byte limit.
- Read, chunk-count, byte-count and invalid-chunk failures cancel the response reader before releasing its lock.
- Added a regression using an endless zero-byte stream and verified deterministic cancellation at the configured bound.
- This complements the response byte limit; it does not establish provider authenticity or reputation verdict accuracy.



## Implementation update — 2026-12-15 (dynamic link target changes)

- The content-script mutation observer now watches anchor `href` attribute changes in addition to inserted/removed DOM nodes. This closes a coverage gap for single-page applications that retarget an existing anchor without replacing its element.
- Attribute observation is filtered to `href`, so PhishShield's own title and risk-marker updates do not trigger observer feedback loops.
- Added a Node-based regression test that executes the content script with a controlled browser-API harness and verifies the observer configuration.
- This does not add URL telemetry or network access; scanning remains local. Very large pages and high-frequency DOM mutation performance still require dedicated browser profiling.

## Implementation update — 2026-12-15 (annotation title fidelity)

- Preserved the distinction between an absent anchor title attribute and a present-but-empty title attribute when applying and removing risk annotations.
- Added a separate presence marker so restoration can reproduce the original DOM attribute state exactly.
- Kept backward compatibility with annotations created before the presence marker existed.
- Added regression coverage for absent, empty, non-empty, repeated, and legacy annotation states.


## Implementation update — 2026-12-15 (scan report input validation)

- The extension background worker now accepts scan counters only as non-negative safe integers. Invalid, non-finite, negative, fractional, string and unsafe-integer values normalize to zero.
- Stored reports enforce consistent relationships: suspicious cannot exceed total; medium cannot exceed suspicious; high cannot exceed the remaining suspicious count after medium.
- Added isolated background-worker tests for malformed numeric input and inconsistent category totals.
- This validates extension-internal messages and storage data shape; it does not authenticate a compromised content script or establish the truth of a scan result.


## Validation update — 2026-12-15 (oversized reputation response chunk)

- Added a regression that supplies one response chunk larger than the 16 KiB body ceiling and verifies the reader rejects it after the first read, cancels the stream, and does not request another chunk.
- The retained response data remains bounded by the configured ceiling and chunk-count limit.
- Limitation: the Fetch stream implementation allocates/delivers an individual chunk before application code can inspect its byte length. This guard prevents retaining or concatenating that oversized chunk, but cannot prevent the upstream stream source from allocating it before delivery.


## Implementation update — 2026-12-15 (bounded URL analysis input)

- URL analysis now rejects non-string href inputs and strings longer than 16 KiB before constructing a URL or recursively inspecting redirect parameters.
- Added regressions proving oversized and coercion-capable non-string inputs are rejected before parsing.
- This bounds per-link parsing input; it does not cap the number of links on a page or replace browser-level performance profiling.


## Implementation update — 2026-12-15 (bounded page-link analysis)

- The content script now analyzes at most 5,000 links per page scan, preventing a page with an extreme number of anchors from triggering unbounded per-link URL analysis on every mutation-triggered rescan.
- The report records the number actually scanned and an explicit truncation flag; the popup tells the operator when additional links were not inspected.
- Previous PhishShield annotations are cleared before each bounded pass so links outside the current first-5,000 window do not retain stale risk markers after DOM reordering.
- Added regressions for the scan ceiling, truncation reporting and persistence of the truncation indicator.
- Boundary: `querySelectorAll` still creates a static NodeList for matching anchors, and mutation-observer scheduling remains debounce-based. This caps analysis work, not the browser's DOM-query allocation or all page-level CPU/memory costs.


## Implementation update — 2026-12-15 (bounded DOM traversal)

- Replaced `querySelectorAll` full-document anchor materialization with an incremental `TreeWalker` traversal capped at 100,000 DOM elements and 5,000 analyzed links per scan.
- Truncation is reported when either budget prevents complete traversal. The scan no longer allocates an array containing every anchor in an arbitrarily large document.
- Annotation cleanup now tracks only anchors annotated by the previous bounded scan, limiting cleanup work to at most the bounded finding set instead of querying the entire document again.
- Added a sparse-anchor regression proving DOM traversal stops at the node budget and marks the report truncated.
- This bounds visited DOM elements and retained annotations, not browser-engine costs for DOM mutation delivery or the CPU cost of an individual URL analysis.


## Implementation update — 2026-12-15 (raw Unicode URL normalization parity)

- Raw-authority inspection for mixed-script and confusable-brand detection now trims leading/trailing whitespace consistently with WHATWG `URL()` parsing.
- Previously, URL parsing could accept outer whitespace while raw-authority extraction failed its absolute-URL match and fell back to the ASCII punycode hostname, losing the more specific Unicode risk signals.
- Added a regression for a mixed-script, brand-confusable hostname surrounded by leading/trailing whitespace.
- The existing punycode indicator remained present; this correction restores the additional signals rather than changing URL acceptance or fetching behavior.
