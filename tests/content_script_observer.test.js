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
      runtime: {
        onMessage: { addListener() {} },
        sendMessage(_message, callback) { callback?.(); },
        lastError: null
      },
      storage: {
        local: { get: async () => ({ enabled: true }) },
        onChanged: { addListener() {} }
      }
    },
    document: {
      baseURI: "https://example.test/",
      documentElement: {},
      querySelectorAll() { return []; }
    },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(_target, options) { observedOptions = options; }
    },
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
