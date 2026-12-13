const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeUrl } = require("../risk_engine.js");

test("non-standard web ports add a risk signal", () => {
  const result = analyzeUrl("https://portal.example.com:8443/login");
  assert.ok(result.reasons.some((reason) => reason.includes("non-standard web service port")));
});

test("standard HTTP and HTTPS ports do not add a non-standard port signal", () => {
  for (const url of ["http://portal.example.com:80/", "https://portal.example.com:443/"]) {
    const result = analyzeUrl(url);
    assert.equal(result.reasons.some((reason) => reason.includes("non-standard web service port")), false);
  }
});
