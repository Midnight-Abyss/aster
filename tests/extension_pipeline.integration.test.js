const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function load(sourceName, context) {
  const source = fs.readFileSync(path.join(__dirname, "..", sourceName), "utf8");
  vm.runInNewContext(source, context, { filename: sourceName });
}

function anchor(href, title = "original title") {
  const attributes = new Map([["href", href], ["title", title]]);
  const dataset = {};
  return {
    tagName: "A",
    href,
    title,
    dataset,
    hasAttribute(name) {
      if (name === "data-phishshield-risk") return Object.hasOwn(dataset, "phishshieldRisk");
      return attributes.has(name);
    },
    getAttribute(name) {
      if (name === "data-phishshield-risk") return dataset.phishshieldRisk ?? null;
      return attributes.has(name) ? attributes.get(name) : null;
    },
    setAttribute(name, value) {
      if (name === "data-phishshield-risk") dataset.phishshieldRisk = value;
      else attributes.set(name, String(value));
      if (name === "title") this.title = String(value);
    },
    removeAttribute(name) {
      if (name === "data-phishshield-risk") delete dataset.phishshieldRisk;
      else attributes.delete(name);
      if (name === "title") this.title = "";
    }
  };
}

test("extension pipeline annotates locally and persists a bounded background report", async () => {
  const storage = { enabled: true };
  let backgroundMessage;
  let contentMessage;
  let storageChanged;
  let fetchCalls = 0;
  const suspicious = anchor("https://user:pass@paypal-login.example/account");
  const benign = anchor("https://docs.example.test/guide");
  const anchors = [suspicious, benign];

  const backgroundChrome = {
    runtime: {
      onInstalled: { addListener() {} },
      onMessage: { addListener(listener) { backgroundMessage = listener; } }
    },
    storage: {
      local: {
        async get(defaults) { return { ...defaults, ...storage }; },
        async set(values) { Object.assign(storage, values); }
      }
    }
  };
  const backgroundContext = { chrome: backgroundChrome, Date };
  backgroundContext.globalThis = backgroundContext;
  load("background.js", backgroundContext);

  const contentChrome = {
    runtime: {
      onMessage: { addListener(listener) { contentMessage = listener; } },
      sendMessage(message, callback) {
        return backgroundMessage(message, { id: "laboratory-extension" }, callback);
      },
      lastError: null
    },
    storage: {
      local: {
        async get(defaults) { return { ...defaults, ...storage }; }
      },
      onChanged: {
        addListener(listener) { storageChanged = listener; }
      }
    }
  };
  const contentContext = {
    chrome: contentChrome,
    URL,
    Date,
    NodeFilter: { SHOW_ELEMENT: 1 },
    document: {
      baseURI: "https://page.example.test/",
      documentElement: {},
      createTreeWalker() {
        let index = 0;
        return { nextNode() { return anchors[index++] ?? null; } };
      }
    },
    MutationObserver: class { observe() {} },
    setTimeout() { return 1; },
    clearTimeout() {},
    fetch() {
      fetchCalls += 1;
      throw new Error("local URL analysis must not fetch");
    }
  };
  contentContext.globalThis = contentContext;
  load("risk_engine.js", contentContext);
  load("annotation_state.js", contentContext);
  load("content_script.js", contentContext);

  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();

  assert.equal(suspicious.dataset.phishshieldRisk, "high");
  assert.equal(suspicious.title.includes("embedded credentials"), true);
  assert.equal(benign.dataset.phishshieldRisk, undefined);
  assert.equal(storage.lastReport.total, 2);
  assert.equal(storage.lastReport.suspicious, 1);
  assert.equal(storage.lastReport.high, 1);
  assert.equal(storage.lastReport.truncated, false);
  assert.equal(fetchCalls, 0);

  storageChanged({ enabled: { newValue: false } }, "local");
  await Promise.resolve();
  await Promise.resolve();

  assert.equal(suspicious.dataset.phishshieldRisk, undefined);
  assert.equal(suspicious.title, "original title");
  assert.equal(storage.lastReport.total, 0);
  assert.equal(storage.lastReport.suspicious, 0);
  assert.equal(typeof contentMessage, "function");
});
