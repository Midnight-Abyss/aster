const test = require("node:test");
const assert = require("node:assert/strict");
const { rememberOriginalTitle, restoreOriginalTitle } = require("../annotation_state.js");

class FakeAnchor {
  constructor(title = null) { this.attributes = new Map(); if (title !== null) this.attributes.set('title', title); }
  hasAttribute(name) { return this.attributes.has(name); }
  getAttribute(name) { return this.attributes.has(name) ? this.attributes.get(name) : null; }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  removeAttribute(name) { this.attributes.delete(name); }
}

test("empty original titles remain empty across repeated risk annotations", () => {
  const anchor = new FakeAnchor();
  assert.equal(rememberOriginalTitle(anchor), '');
  anchor.setAttribute('title', 'PhishShield: high risk');
  assert.equal(rememberOriginalTitle(anchor), '');
  assert.equal(restoreOriginalTitle(anchor), true);
  assert.equal(anchor.hasAttribute('title'), false);
  assert.equal(anchor.hasAttribute('data-phishshield-original-title'), false);
});

test("non-empty original titles are restored exactly", () => {
  const anchor = new FakeAnchor('Existing help text');
  assert.equal(rememberOriginalTitle(anchor), 'Existing help text');
  anchor.setAttribute('title', 'PhishShield annotation');
  assert.equal(restoreOriginalTitle(anchor), true);
  assert.equal(anchor.getAttribute('title'), 'Existing help text');
});

test("restoring an unannotated anchor is a no-op", () => {
  const anchor = new FakeAnchor('Untouched');
  assert.equal(restoreOriginalTitle(anchor), false);
  assert.equal(anchor.getAttribute('title'), 'Untouched');
});

test("empty title attributes are restored as present and empty", () => {
  const anchor = new FakeAnchor("");
  assert.equal(rememberOriginalTitle(anchor), "");
  anchor.setAttribute("title", "PhishShield: high risk");
  assert.equal(restoreOriginalTitle(anchor), true);
  assert.equal(anchor.hasAttribute("title"), true);
  assert.equal(anchor.getAttribute("title"), "");
  assert.equal(anchor.hasAttribute("data-phishshield-original-title"), false);
  assert.equal(anchor.hasAttribute("data-phishshield-original-title-present"), false);
});

test("legacy annotation markers retain absent-title restoration behavior", () => {
  const anchor = new FakeAnchor("PhishShield annotation");
  anchor.setAttribute("data-phishshield-original-title", "");
  assert.equal(restoreOriginalTitle(anchor), true);
  assert.equal(anchor.hasAttribute("title"), false);
});
