const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeUrl } = require("../risk_engine.js");

test("ordinary HTTPS URL receives low risk", () => {
  const result = analyzeUrl("https://docs.example.com/page");
  assert.equal(result.level, "low");
});

test("embedded URL credentials are high risk", () => {
  const result = analyzeUrl("https://user:pass@example.com/login");
  assert.ok(result.score >= 40);
  assert.ok(result.reasons.some((reason) => reason.includes("embedded credentials")));
});

test("punycode hostname is flagged", () => {
  const result = analyzeUrl("https://xn--pple-43d.com/");
  assert.ok(result.reasons.some((reason) => reason.includes("punycode")));
});

test("brand impersonation domain is flagged", () => {
  const result = analyzeUrl("https://paypal-login.example/");
  assert.ok(result.reasons.some((reason) => reason.includes("protected brand")));
});

test("official brand subdomain is not flagged as impersonation", () => {
  const result = analyzeUrl("https://accounts.paypal.com/signin");
  assert.equal(result.reasons.some((reason) => reason.includes("protected brand")), false);
});

test("non-web schemes are ignored", () => {
  assert.equal(analyzeUrl("javascript:alert(1)"), null);
});
