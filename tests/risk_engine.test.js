const test = require("node:test");
const assert = require("node:assert/strict");
const { analyzeUrl, lookupRemoteReputation } = require("../risk_engine.js");

function streamBody(text) {
  const bytes = new TextEncoder().encode(text);
  let delivered = false;
  return {
    getReader() {
      return {
        async read() {
          if (delivered) return { done: true };
          delivered = true;
          return { done: false, value: bytes };
        },
        async cancel() { delivered = true; },
        releaseLock() {}
      };
    }
  };
}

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

test("brand-like infrastructure substrings are not treated as impersonation", () => {
  const result = analyzeUrl("https://www.googleusercontent.com/path");
  assert.equal(result.reasons.some((reason) => reason.includes("protected brand")), false);
});

test("hyphen-delimited brand tokens remain detectable", () => {
  const result = analyzeUrl("https://paypal-login.example/");
  assert.ok(result.reasons.some((reason) => reason.includes("protected brand")));
});

test("non-web schemes are ignored", () => {
  assert.equal(analyzeUrl("javascript:alert(1)"), null);
});

test("IPv4 literal hosts receive an explicit risk indicator", () => {
  const result = analyzeUrl("http://192.0.2.10/login");
  assert.ok(result.reasons.some((reason) => reason.includes("IP address")));
});

test("known shorteners are identified without claiming a confirmed phish", () => {
  const result = analyzeUrl("https://bit.ly/example");
  assert.ok(result.reasons.some((reason) => reason.includes("link-shortening")));
  assert.equal(result.level, "low");
});

test("cross-host redirect parameters are identified", () => {
  const result = analyzeUrl("https://example.com/continue?next=https%3A%2F%2Fevil.example%2Flogin");
  assert.ok(result.reasons.some((reason) => reason.includes("redirect parameter")));
});

test("same-host redirect parameters do not trigger the external redirect signal", () => {
  const result = analyzeUrl("https://example.com/continue?next=%2Fdashboard");
  assert.equal(result.reasons.some((reason) => reason.includes("redirect parameter")), false);
});

test("relative links are resolved against an explicit base URL", () => {
  const result = analyzeUrl("/account/login", "https://accounts.example.com");
  assert.equal(result.hostname, "accounts.example.com");
  assert.equal(result.level, "low");
});

test("invalid and unsupported URLs are ignored", () => {
  assert.equal(analyzeUrl("not a URL"), null);
  assert.equal(analyzeUrl("file:///etc/passwd"), null);
});

test("risk score is capped at 100", () => {
  const result = analyzeUrl("http://user:pass@a.b.c.paypal-login.example.zip/continue?next=https%3A%2F%2Fevil.example%2F" + "x".repeat(300));
  assert.equal(result.score, 100);
  assert.ok(result.score <= 100);
});


test("Microsoft Entra sign-in host is not flagged as brand impersonation", () => {
  const result = analyzeUrl("https://login.microsoftonline.com/common/oauth2/v2.0/authorize");
  assert.equal(result.reasons.some((reason) => reason.includes("protected brand")), false);
});

test("legitimate enterprise SSO host is not flagged as brand impersonation", () => {
  const result = analyzeUrl("https://sso.acme.co.uk/login");
  assert.equal(result.reasons.some((reason) => reason.includes("protected brand")), false);
});

test("official Apple ID subdomain is not flagged as brand impersonation", () => {
  const result = analyzeUrl("https://appleid.apple.com/auth/authorize");
  assert.equal(result.reasons.some((reason) => reason.includes("protected brand")), false);
});


test("redirects to the same hostname on a different origin are identified", () => {
  const result = analyzeUrl("https://example.com/continue?next=https%3A%2F%2Fexample.com%3A8443%2Flogin");
  assert.ok(result.reasons.some((reason) => reason.includes("redirect parameter")));
});



test("same-origin redirect wrappers with nested external targets are identified", () => {
  const result = analyzeUrl(
    "https://example.com/wrapper?next=%2Fredirect%3Furl%3Dhttps%253A%252F%252Fevil.example%252Flogin"
  );
  assert.ok(result.reasons.some((reason) => reason.includes("redirect parameter")));
});

test("double-encoded external redirect targets are identified without fetching", () => {
  const result = analyzeUrl(
    "https://example.com/continue?next=https%253A%252F%252Fevil.example%252Flogin"
  );
  assert.ok(result.reasons.some((reason) => reason.includes("redirect parameter")));
});

test("mixed-script Unicode hostnames receive an explicit risk indicator", () => {
  const result = analyzeUrl("https://раypal.example/login");
  assert.ok(result.reasons.some((reason) => reason.includes("mixes Latin, Greek or Cyrillic")));
});

test("single-script internationalized hostnames retain the punycode indicator", () => {
  const result = analyzeUrl("https://пример.рф/");
  assert.ok(result.reasons.some((reason) => reason.includes("punycode")));
});

test("IPv6 literal hosts receive an explicit risk indicator", () => {
  const result = analyzeUrl("https://[2001:db8::10]/login");
  assert.ok(result.reasons.some((reason) => reason.includes("IP address")));
});


test("single-script Cyrillic homoglyphs resembling a protected brand are flagged", () => {
  const result = analyzeUrl("https://раураl-login.example/account");
  assert.ok(result.reasons.some((reason) => reason.includes("confusable form")));
});

test("official protected-brand domains are not flagged as Unicode confusables", () => {
  const result = analyzeUrl("https://paypal.com/login");
  assert.equal(result.reasons.some((reason) => reason.includes("confusable form")), false);
});

test("confusable analysis remains local and does not resolve hostnames", () => {
  const original = global.fetch;
  global.fetch = () => { throw new Error("network access is forbidden in URL analysis"); };
  try {
    const result = analyzeUrl("https://раураl.example/login");
    assert.ok(result.reasons.some((reason) => reason.includes("confusable form")));
  } finally {
    global.fetch = original;
  }
});


test("remote reputation is disabled by default without invoking a provider", async () => {
  let called = false;
  const result = await lookupRemoteReputation({
    hostname: "example.com",
    endpoint: "https://reputation.example/api",
    fetchImpl: async () => { called = true; }
  });
  assert.deepEqual(result, { status: "disabled" });
  assert.equal(called, false);
});

test("opt-in remote lookup sends only a normalized hostname", async () => {
  let request;
  const result = await lookupRemoteReputation({
    hostname: "Example.COM",
    endpoint: "https://reputation.example/api",
    enabled: true,
    trustedEndpointOrigins: ["https://reputation.example"],
    fetchImpl: async (url, options) => {
      request = { url, options };
      return {
        ok: true,
        body: streamBody(JSON.stringify({ verdict: "suspicious", confidence: 0.8, source: "feed-a" }))
      };
    }
  });
  assert.deepEqual(JSON.parse(request.options.body), { hostname: "example.com" });
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.redirect, "error");
  assert.deepEqual(result, {
    status: "ok", verdict: "suspicious", confidence: 0.8, source: "feed-a"
  });
});

test("remote reputation rejects insecure endpoints and malformed provider responses", async () => {
  const fetchImpl = async () => ({
    ok: true,
    body: streamBody(JSON.stringify({ verdict: "malicious", confidence: 4, source: "feed-a" }))
  });
  await assert.rejects(lookupRemoteReputation({
    hostname: "example.com", endpoint: "http://reputation.example/api",
    enabled: true, fetchImpl
  }), /HTTPS/);
  await assert.rejects(lookupRemoteReputation({
    hostname: "example.com", endpoint: "https://reputation.example/api",
    enabled: true, trustedEndpointOrigins: ["https://reputation.example"], fetchImpl
  }), /schema validation/);
});


test("Unicode IDNA dot separators do not hide a confusable protected brand", () => {
  for (const separator of ["\\u3002", "\\uff0e", "\\uff61"]) {
    const result = analyzeUrl(`https://раураl${separator}example/`);
    assert.ok(
      result.reasons.some((reason) => reason.includes("confusable form of a protected brand")),
      `expected confusable brand signal for separator U+${separator.codePointAt(0).toString(16)}`
    );
  }
});

test("Unicode IDNA dot separators preserve official brand-domain recognition", () => {
  const result = analyzeUrl("https://accounts\\u3002paypal.com/signin");
  assert.equal(
    result.reasons.some((reason) => reason.includes("protected brand")),
    false
  );
});

test("remote reputation requires an explicit trusted endpoint origin", async () => {
  let called = false;
  const fetchImpl = async () => { called = true; };
  await assert.rejects(
    lookupRemoteReputation({
      hostname: "example.com",
      endpoint: "https://reputation.example/api",
      enabled: true,
      fetchImpl
    }),
    /explicitly trusted/
  );
  await assert.rejects(
    lookupRemoteReputation({
      hostname: "example.com",
      endpoint: "https://other.example/api",
      enabled: true,
      trustedEndpointOrigins: ["https://reputation.example"],
      fetchImpl
    }),
    /explicitly trusted/
  );
  assert.equal(called, false);
});


test("remote reputation rejects IP literals, ports and non-FQDN hosts before network access", async () => {
  let called = false;
  const fetchImpl = async () => { called = true; };
  for (const hostname of ["127.0.0.1", "192.0.2.10", "example.com:443", "localhost", "bad..example.com"]) {
    await assert.rejects(
      lookupRemoteReputation({
        hostname,
        endpoint: "https://reputation.example/api",
        enabled: true,
        trustedEndpointOrigins: ["https://reputation.example"],
        fetchImpl
      }),
      /hostname|DNS/i
    );
  }
  assert.equal(called, false);
});

test("remote reputation canonicalizes a DNS root-dot hostname", async () => {
  let requestBody;
  const result = await lookupRemoteReputation({
    hostname: "Example.COM.",
    endpoint: "https://reputation.example/api",
    enabled: true,
    trustedEndpointOrigins: ["https://reputation.example"],
    fetchImpl: async (_url, options) => {
      requestBody = JSON.parse(options.body);
      return {
        ok: true,
        body: streamBody(JSON.stringify({ verdict: "clean", confidence: 0.99, source: "test-feed" }))
      };
    }
  });
  assert.deepEqual(requestBody, { hostname: "example.com" });
  assert.equal(result.status, "ok");
});


test("remote reputation rejects oversized provider response bodies before JSON parsing", async () => {
  await assert.rejects(
    lookupRemoteReputation({
      hostname: "example.com",
      endpoint: "https://reputation.example/api",
      enabled: true,
      trustedEndpointOrigins: ["https://reputation.example"],
      fetchImpl: async () => ({
        ok: true,
        body: streamBody(" ".repeat(16385))
      })
    }),
    /16 KiB limit/
  );
});


test("remote reputation reader cancels an endless zero-byte chunk stream", async () => {
  let cancelled = false;
  let reads = 0;
  const result = await lookupRemoteReputation({
    hostname: "example.com",
    endpoint: "https://reputation.example/api/check",
    enabled: true,
    trustedEndpointOrigins: ["https://reputation.example"],
    fetchImpl: async () => ({
      ok: true,
      body: {
        getReader() {
          return {
            async read() {
              reads += 1;
              return { done: false, value: new Uint8Array(0) };
            },
            async cancel() { cancelled = true; },
            releaseLock() {}
          };
        }
      }
    })
  }).then(() => null, error => error);

  assert.ok(result instanceof Error);
  assert.match(result.message, /chunk-count limit/);
  assert.equal(reads, 4097);
  assert.equal(cancelled, true);
});


test("remote reputation reader cancels immediately when one chunk exceeds the byte ceiling", async () => {
  let reads = 0;
  let cancelled = false;
  await assert.rejects(
    lookupRemoteReputation({
      hostname: "example.com",
      endpoint: "https://reputation.example/api/check",
      enabled: true,
      trustedEndpointOrigins: ["https://reputation.example"],
      fetchImpl: async () => ({
        ok: true,
        body: {
          getReader() {
            return {
              async read() {
                reads += 1;
                return { done: false, value: new Uint8Array(16385) };
              },
              async cancel() { cancelled = true; },
              releaseLock() {}
            };
          }
        }
      })
    }),
    /16 KiB limit/
  );
  assert.equal(reads, 1);
  assert.equal(cancelled, true);
});


test("URL analysis rejects non-string and oversized href inputs before parsing", () => {
  assert.equal(analyzeUrl("x".repeat(16385)), null);
  assert.equal(analyzeUrl({ toString() { throw new Error("must not coerce"); } }), null);
});



test("leading and trailing URL whitespace preserve raw Unicode confusable analysis", () => {
  const result = analyzeUrl("  https://раураl.example/login  ");
  assert.ok(
    result.reasons.some((reason) => reason.includes("confusable form of a protected brand"))
  );
  assert.ok(
    result.reasons.some((reason) => reason.includes("mixes Latin, Greek or Cyrillic"))
  );
});
