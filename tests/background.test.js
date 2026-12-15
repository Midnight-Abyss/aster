const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("background scan reports reject non-finite, negative and non-integer counts", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8");
  let listener;
  const stored = {};
  const context = {
    chrome: {
      runtime: { onInstalled: { addListener() {} }, onMessage: { addListener(fn) { listener = fn; } } },
      storage: {
        local: {
          get: async (defaults) => ({ ...defaults }),
          set: async (values) => Object.assign(stored, values)
        }
      }
    },
    Date
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "background.js" });

  let response;
  const pending = listener({
    type: "PHISHSHIELD_REPORT_SCAN",
    report: {
      total: 10,
      suspicious: 99,
      medium: -2,
      high: Number.POSITIVE_INFINITY
    }
  }, {}, (value) => { response = value; });
  assert.equal(pending, true);
  await Promise.resolve();
  await Promise.resolve();

  assert.equal(response?.ok, true);
  assert.equal(stored.lastReport.total, 10);
  assert.equal(stored.lastReport.suspicious, 10);
  assert.equal(stored.lastReport.medium, 0);
  assert.equal(stored.lastReport.high, 0);
  assert.equal(Number.isFinite(stored.lastReport.updatedAt), true);
});

test("background scan reports enforce consistent bounded category totals", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8");
  let listener;
  const stored = {};
  const context = {
    chrome: {
      runtime: { onInstalled: { addListener() {} }, onMessage: { addListener(fn) { listener = fn; } } },
      storage: {
        local: { get: async (defaults) => ({ ...defaults }), set: async (values) => Object.assign(stored, values) }
      }
    },
    Date
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "background.js" });

  listener({
    type: "PHISHSHIELD_REPORT_SCAN",
    report: { total: "12", suspicious: 8, medium: 7, high: 7 }
  }, {}, () => {});
  await Promise.resolve();
  await Promise.resolve();

  assert.deepEqual(
    { total: stored.lastReport.total, suspicious: stored.lastReport.suspicious,
      medium: stored.lastReport.medium, high: stored.lastReport.high },
    { total: 0, suspicious: 0, medium: 0, high: 0 }
  );
});

test("background scan reports preserve only an explicit truncation boolean", async () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "background.js"), "utf8");
  let listener;
  const stored = {};
  const context = {
    chrome: {
      runtime: { onInstalled: { addListener() {} }, onMessage: { addListener(fn) { listener = fn; } } },
      storage: { local: { get: async (defaults) => ({ ...defaults }), set: async (values) => Object.assign(stored, values) } }
    },
    Date
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: "background.js" });
  listener({ type: "PHISHSHIELD_REPORT_SCAN", report: { total: 5000, suspicious: 0, medium: 0, high: 0, truncated: true } }, {}, () => {});
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(stored.lastReport.truncated, true);
});
