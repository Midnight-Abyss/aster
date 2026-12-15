const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
test("content script observes href changes as well as inserted links", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "content_script.js"), "utf8");
  let observedOptions;
  const context = {
    chrome: {
      runtime: { onMessage: { addListener() {} }, sendMessage(_message, callback) { callback?.(); }, lastError: null },
      storage: { local: { get: async () => ({ enabled: true }) }, onChanged: { addListener() {} } }
    },
    document: { baseURI: "https://example.test/", documentElement: {}, querySelectorAll() { return []; } },
    MutationObserver: class { constructor(callback) { this.callback = callback; } observe(_target, options) { observedOptions = options; } },
    setTimeout() { return 1; },
    clearTimeout() {}
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "content_script.js" });
  await Promise.resolve();
  assert.equal(observedOptions.childList, true);
  assert.equal(observedOptions.subtree, true);
  assert.equal(observedOptions.attributes, true);
  assert.deepEqual(Array.from(observedOptions.attributeFilter), ["href"]);
});
test("content script caps per-page analysis at 5,000 links and reports truncation", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "content_script.js"), "utf8");
  const anchors = Array.from({ length: 5003 }, () => ({
    tagName: "A",
    href: "https://example.test/",
    dataset: {},
    hasAttribute(name) { return name === "href"; },
    removeAttribute() {},
    title: ""
  }));
  let messageListener;
  let analyzed = 0;
  let scanResponse;
  const context = {
    chrome: {
      runtime: { onMessage: { addListener(fn) { messageListener = fn; } }, sendMessage(_message, callback) { callback?.(); }, lastError: null },
      storage: { local: { get: () => new Promise(() => {}) }, onChanged: { addListener() {} } }
    },
    document: {
      baseURI: "https://example.test/",
      documentElement: {},
      createTreeWalker() {
        let index = 0;
        return { nextNode() { return anchors[index++] ?? null; } };
      }
    },
    PhishShieldRiskEngine: { analyzeUrl() { analyzed += 1; return { level: "low", score: 0, reasons: [] }; } },
    MutationObserver: class { observe() {} },
    setTimeout() { return 1; },
    clearTimeout() {}
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "content_script.js" });
  messageListener({ type: "PHISHSHIELD_SCAN_NOW" }, {}, (report) => { scanResponse = report; });
  assert.equal(analyzed, 5000);
  assert.equal(scanResponse.total, 5000);
  assert.equal(scanResponse.truncated, true);
});

test("content script bounds DOM traversal even when anchors are sparse", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "content_script.js"), "utf8");
  const nodes = Array.from({ length: 120000 }, () => ({
    tagName: "DIV",
    hasAttribute() { return false; }
  }));
  let visited = 0;
  let messageListener;
  let scanResponse;
  const context = {
    chrome: {
      runtime: { onMessage: { addListener(fn) { messageListener = fn; } }, sendMessage(_message, callback) { callback?.(); }, lastError: null },
      storage: { local: { get: () => new Promise(() => {}) }, onChanged: { addListener() {} } }
    },
    document: {
      baseURI: "https://example.test/",
      documentElement: {},
      createTreeWalker() {
        let index = 0;
        return { nextNode() { visited += 1; return nodes[index++] ?? null; } };
      }
    },
    MutationObserver: class { observe() {} },
    setTimeout() { return 1; },
    clearTimeout() {}
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "content_script.js" });
  messageListener({ type: "PHISHSHIELD_SCAN_NOW" }, {}, (report) => { scanResponse = report; });

  assert.equal(scanResponse.total, 0);
  assert.equal(scanResponse.truncated, true);
  assert.equal(visited, 100001);
});

test("content script coalesces continuous mutations without postponing the scan", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "content_script.js"), "utf8");
  let observerCallback;
  const timers = [];
  let scans = 0;
  const context = {
    chrome: {
      runtime: { onMessage: { addListener() {} }, sendMessage(message, callback) { if (message.type === "PHISHSHIELD_REPORT_SCAN") scans += 1; callback?.(); }, lastError: null },
      storage: { local: { get: async () => ({ enabled: true }) }, onChanged: { addListener() {} } }
    },
    document: { baseURI: "https://example.test/", documentElement: {}, createTreeWalker() { return { nextNode() { return null; } }; } },
    MutationObserver: class { constructor(callback) { observerCallback = callback; } observe() {} },
    setTimeout(callback, delay) { const timer = { callback, delay, cleared: false }; timers.push(timer); return timers.length; },
    clearTimeout(id) { if (timers[id - 1]) timers[id - 1].cleared = true; }
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "content_script.js" });
  return Promise.resolve().then(() => {
    observerCallback();
    observerCallback();
    observerCallback();
    const pending = timers.filter((timer) => !timer.cleared && timer.delay === 250);
    assert.equal(pending.length, 1);
    pending[0].callback();
    assert.equal(scans, 2); // initial scan plus one coalesced mutation scan
  });
});
