# Security and privacy

## Design boundaries

PhishShield is a local heuristic link annotator, not a reputation service or a guaranteed phishing blocker. It does not submit page URLs to a server, download remote scripts, or change link destinations.

## Safe testing

- Use synthetic URLs and controlled local fixtures.
- Do not visit live phishing infrastructure to test the extension.
- Do not enter real credentials into suspicious pages.
- Treat medium/high labels as prompts for manual verification, not proof of maliciousness.

## Known limitations

- The brand list is intentionally small and can miss impersonation attempts or flag legitimate domains.
- Domain parsing does not yet use the complete Public Suffix List. Raw hostname analysis normalizes common IDNA dot separators, but it is not a full UTS #39 confusable-skeleton or IDNA conformance implementation.
- Shorteners are flagged but never expanded.
- Heuristic scoring is not a substitute for browser isolation, endpoint protection, DNS filtering or user verification.

## Permission review

The extension injects a local content script on HTTP and HTTPS pages so it can inspect anchors. It uses local storage for the enable/disable preference and aggregate scan counts. It does not request cookies, browsing history, webRequest interception, downloads or remote host access.
