# Cloud experiment map

## P0 — Privacy and signal quality
- Easy: local-first reputation-provider interface and deterministic fixtures.
- Easy: local verdict cache with TTL and provenance.
- Medium: optional Cloudflare Worker + KV or API Gateway + Lambda + DynamoDB; transmit normalized hostname only after opt-in.
- Hard: multi-feed confidence scoring, false-positive evaluation and signed feed updates.

## P1 — Intelligence feeds
- Easy: feed adapters with source, timestamp, license and confidence.
- Medium: scheduled ingestion of URLhaus/OpenPhish/PhishTank-style feeds into R2/S3.
- Hard: normalization, revocation, poisoning resistance and privacy-safe telemetry.

## P2 — Alternatives
Cloudflare Workers/KV vs Lambda/DynamoDB; R2 vs S3; local rules vs remote reputation APIs.

## Non-absolute path
Local interface and fixtures first. Remote lookup disabled by default. Never transmit full URLs, paths, query strings, cookies or page contents.

## Acceptance
No network by default, host-only disclosure, cache expiry, feed provenance, measurable false-positive rate.