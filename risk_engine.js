(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.PhishShieldRiskEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const SHORTENERS = new Set([
    "bit.ly", "tinyurl.com", "t.co", "ow.ly", "is.gd",
    "buff.ly", "rebrand.ly", "cutt.ly", "shorturl.at"
  ]);
  const SUSPICIOUS_TLDS = new Set(["zip", "mov", "top", "click", "work", "country", "gq", "tk"]);
  const BRANDS = [
    "google.com", "microsoft.com", "microsoftonline.com", "apple.com", "amazon.com",
    "paypal.com", "facebook.com", "instagram.com", "netflix.com",
    "bankofamerica.com", "chase.com"
  ];
  const REDIRECT_KEYS = new Set(["url", "redirect", "redirect_url", "next", "return", "continue", "target"]);

  function isIpLiteral(host) {
    const value = host.replace(/^\[|\]$/g, "");
    if (value.includes(":")) return /^[0-9a-f:]+$/i.test(value);
    const parts = value.split(".");
    return parts.length === 4 && parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
  }

  function isShortener(host) {
    return SHORTENERS.has(host) || [...SHORTENERS].some((domain) => host.endsWith("." + domain));
  }

  function hasBrandImpersonation(host) {
    // An official domain for any protected brand must not be flagged merely
    // because its hostname also contains another protected brand's label.
    const officialBrandDomain = BRANDS.some(
      (domain) => host === domain || host.endsWith("." + domain)
    );
    if (officialBrandDomain) return false;

    // Match brand tokens, not arbitrary substrings. Substring matching marks
    // legitimate infrastructure names such as googleusercontent.com as spoofed.
    const brandTokens = new Set(BRANDS.map((domain) => domain.split(".")[0]));
    return host.split(".").some((part) =>
      part.split(/[^a-z0-9]+/).filter(Boolean).some((token) => brandTokens.has(token))
    );
  }

  const CONFUSABLES = new Map(Object.entries({
    "а": "a", "α": "a", "е": "e", "ε": "e", "о": "o", "ο": "o",
    "р": "p", "ρ": "p", "с": "c", "ϲ": "c", "х": "x", "χ": "x",
    "і": "i", "ι": "i", "ј": "j", "κ": "k", "ν": "v", "τ": "t",
    "м": "m", "μ": "m", "у": "y", "γ": "y", "ԁ": "d"
  }));

  function normalizeRawHostname(value) {
    return String(value)
      .normalize("NFKC")
      // UTS #46 treats the ideographic/fullwidth dot variants as label separators.
      .replace(/[\u3002\uff0e\uff61]/g, ".")
      .replace(/\.+$/, "")
      .toLowerCase();
  }

  function rawHostname(input, url) {
    // WHATWG URL parsing ignores leading/trailing ASCII whitespace. Apply the
    // same outer trimming before extracting the original Unicode authority,
    // otherwise those inputs fall back to the punycoded hostname and lose the
    // more specific confusable-brand signal.
    const match = String(input).trim().match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)/i);
    if (!match) return normalizeRawHostname(url.hostname);
    let authority = match[1];
    const at = authority.lastIndexOf("@");
    if (at >= 0) authority = authority.slice(at + 1);
    if (authority.startsWith("[")) return normalizeRawHostname(url.hostname);
    authority = authority.replace(/:\d+$/, "");
    return normalizeRawHostname(authority);
  }

  function hasConfusableBrand(input, url, host) {
    if (BRANDS.some((domain) => host === domain || host.endsWith("." + domain))) {
      return false;
    }
    const raw = rawHostname(input, url).normalize("NFKC");
    const skeleton = [...raw].map((character) =>
      CONFUSABLES.get(character) || character
    ).join("");
    const tokens = BRANDS.map((domain) => domain.split(".")[0]);
    return tokens.some((brand) =>
      skeleton.split(/[^a-z0-9]+/).some((token) => token === brand)
    );
  }

  function hasMixedScriptUnicodeHost(input, url) {
    // Browser URL parsing converts Unicode labels to ASCII punycode. Inspect
    // the original absolute URL authority before that conversion occurs.
    // Match the outer-whitespace normalization performed by URL().
    const match = String(input).trim().match(/^[a-z][a-z0-9+.-]*:\/\/([^/?#]*)/i);
    let authority = match ? match[1] : url.hostname;
    const at = authority.lastIndexOf("@");
    if (at >= 0) authority = authority.slice(at + 1);
    if (authority.startsWith("[")) return false;
    authority = authority.replace(/:\d+$/, "");
    if (!/[^\x00-\x7f]/.test(authority)) return false;

    const scripts = new Set();
    for (const character of authority) {
      const code = character.codePointAt(0);
      if ((code >= 0x0041 && code <= 0x024f) || (code >= 0x1e00 && code <= 0x1eff)) {
        scripts.add("latin");
      } else if ((code >= 0x0370 && code <= 0x03ff) || (code >= 0x1f00 && code <= 0x1fff)) {
        scripts.add("greek");
      } else if ((code >= 0x0400 && code <= 0x052f) || (code >= 0x2de0 && code <= 0x2dff) || (code >= 0xa640 && code <= 0xa69f)) {
        scripts.add("cyrillic");
      }
    }
    return scripts.size > 1;
  }

  function hasExternalRedirect(url, depth = 0, visited = new Set()) {
    if (depth >= 4 || visited.has(url.href)) return false;
    visited.add(url.href);

    for (const [key, value] of url.searchParams.entries()) {
      if (!REDIRECT_KEYS.has(key.toLowerCase())) continue;

      // Inspect the original value and up to two decoding layers. This catches
      // same-origin redirect wrappers without fetching or opening destinations.
      const candidates = [value];
      let decoded = value;
      for (let layer = 0; layer < 2; layer += 1) {
        try {
          const next = decodeURIComponent(decoded);
          if (next === decoded) break;
          candidates.push(next);
          decoded = next;
        } catch (_) {
          break;
        }
      }

      for (const candidate of candidates) {
        try {
          const target = new URL(candidate, url.origin);
          if (
            target.hostname &&
            (target.protocol === "http:" || target.protocol === "https:") &&
            target.origin !== url.origin
          ) {
            return true;
          }
          if (
            target.origin === url.origin &&
            hasExternalRedirect(target, depth + 1, visited)
          ) {
            return true;
          }
        } catch (_) {
          // Malformed redirect parameters are handled by the URL structure signals.
        }
      }
    }
    return false;
  }

  function analyzeUrl(input, base) {
    // Bound untrusted href parsing before URL construction and redirect analysis.
    if (typeof input !== "string" || input.length > 16384) return null;
    let url;
    try {
      url = new URL(input, base);
    } catch (_) {
      return null;
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;

    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    const labels = host.split(".");
    const reasons = [];
    let score = 0;
    const add = (points, reason) => {
      score += points;
      reasons.push(reason);
    };

    if (url.username || url.password) add(40, "URL contains embedded credentials");
    if (url.port && !["80", "443"].includes(url.port)) {
      add(5, "URL uses a non-standard web service port");
    }
    if (isIpLiteral(host)) add(20, "Host is an IP address rather than a domain");
    if (labels.some((label) => label.startsWith("xn--"))) add(20, "Host contains an internationalised punycode label");
    if (hasMixedScriptUnicodeHost(input, url)) {
      add(25, "Unicode hostname mixes Latin, Greek or Cyrillic scripts");
    }
    if (hasConfusableBrand(input, url, host)) {
      add(30, "Unicode hostname contains a common confusable form of a protected brand");
    }
    if (hasBrandImpersonation(host)) add(30, "Domain contains a protected brand name outside its official domain");
    if (isShortener(host)) add(15, "URL uses a known link-shortening service");
    if (labels.length > 4) add(10, "Host has an unusually deep subdomain structure");
    const tld = labels[labels.length - 1];
    if (SUSPICIOUS_TLDS.has(tld)) add(5, "Top-level domain is commonly abused; this alone is not proof of phishing");
    if (hasExternalRedirect(url)) add(10, "URL contains a redirect parameter to another host");
    if (url.href.length > 220) add(5, "URL is unusually long");
    if (url.protocol !== "https:") add(3, "Connection does not use HTTPS");

    score = Math.min(100, score);
    const level = score >= 60 ? "high" : score >= 30 ? "medium" : "low";
    return { score, level, reasons, hostname: host };
  }

  async function readBoundedResponseBody(response, maxBytes) {
    const reader = response.body.getReader();
    const chunks = [];
    let totalBytes = 0;
    let chunkCount = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunkCount += 1;
        if (chunkCount > 4096) {
          throw new Error("Remote reputation provider response exceeds the chunk-count limit");
        }
        if (!(value instanceof Uint8Array)) {
          throw new TypeError("Remote reputation response body is not a byte stream");
        }
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          throw new Error("Remote reputation provider response exceeds the 16 KiB limit");
        }
        chunks.push(value);
      }
    } catch (error) {
      try { await reader.cancel(); } catch (_) { /* preserve the original read or validation error */ }
      throw error;
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  }

  async function lookupRemoteReputation({
    hostname,
    endpoint,
    enabled = false,
    fetchImpl,
    trustedEndpointOrigins = []
  } = {}) {
    if (!enabled) return { status: "disabled" };
    if (typeof hostname !== "string" || !hostname.trim() || /[\\/?#@]/.test(hostname)) {
      throw new TypeError("A hostname only is required for remote reputation lookup");
    }
    const rawHostname = hostname.trim();
    if (/[\\/?#@:\\s]/.test(rawHostname)) {
      throw new TypeError("A hostname without ports or URL components is required");
    }
    const normalizedHost = new URL("https://" + rawHostname).hostname.toLowerCase().replace(/\.$/, "");
    const labels = normalizedHost.split(".");
    if (
      !normalizedHost ||
      normalizedHost.includes(":") ||
      isIpLiteral(normalizedHost) ||
      labels.length < 2 ||
      labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
    ) {
      throw new TypeError("A valid DNS hostname is required");
    }
    let target;
    try {
      target = new URL(endpoint);
    } catch (_) {
      throw new TypeError("A valid HTTPS reputation endpoint is required");
    }
    if (target.protocol !== "https:" || target.username || target.password) {
      throw new TypeError("Remote reputation endpoint must use HTTPS without embedded credentials");
    }
    if (
      isIpLiteral(target.hostname) ||
      target.hostname.split(".").length < 2 ||
      !Array.isArray(trustedEndpointOrigins) ||
      !trustedEndpointOrigins.includes(target.origin)
    ) {
      throw new TypeError("Remote reputation endpoint origin is not explicitly trusted");
    }
    if (typeof fetchImpl !== "function") {
      throw new TypeError("An explicit fetch implementation is required");
    }

    const response = await fetchImpl(target.href, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ hostname: normalizedHost })
    });
    if (!response || response.ok !== true || !response.body || typeof response.body.getReader !== "function") {
      throw new Error("Remote reputation provider returned an unsuccessful response");
    }
    const responseBody = await readBoundedResponseBody(response, 16384);
    let result;
    try {
      result = JSON.parse(responseBody);
    } catch (_) {
      throw new TypeError("Remote reputation response failed schema validation");
    }
    if (
      !result ||
      !["clean", "suspicious", "malicious", "unknown"].includes(result.verdict) ||
      !Number.isFinite(result.confidence) ||
      result.confidence < 0 ||
      result.confidence > 1 ||
      typeof result.source !== "string" ||
      !result.source.trim()
    ) {
      throw new TypeError("Remote reputation response failed schema validation");
    }
    return {
      status: "ok",
      verdict: result.verdict,
      confidence: result.confidence,
      source: result.source.trim().slice(0, 100)
    };
  }

  return { analyzeUrl, lookupRemoteReputation };
});
