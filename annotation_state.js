(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PhishShieldAnnotationState = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const ORIGINAL_TITLE = "data-phishshield-original-title";
  const ORIGINAL_TITLE_PRESENT = "data-phishshield-original-title-present";

  function rememberOriginalTitle(anchor) {
    if (!anchor.hasAttribute(ORIGINAL_TITLE)) {
      const hadTitle = anchor.hasAttribute("title");
      anchor.setAttribute(ORIGINAL_TITLE, hadTitle ? anchor.getAttribute("title") : "");
      anchor.setAttribute(ORIGINAL_TITLE_PRESENT, hadTitle ? "true" : "false");
    }
    return anchor.getAttribute(ORIGINAL_TITLE) || '';
  }

  function restoreOriginalTitle(anchor) {
    if (!anchor.hasAttribute(ORIGINAL_TITLE)) return false;
    const original = anchor.getAttribute(ORIGINAL_TITLE) || "";
    const hadTitle = anchor.getAttribute(ORIGINAL_TITLE_PRESENT);
    if (hadTitle === "true" || (hadTitle === null && original !== "")) {
      anchor.setAttribute("title", original);
    } else {
      anchor.removeAttribute("title");
    }
    anchor.removeAttribute(ORIGINAL_TITLE);
    anchor.removeAttribute(ORIGINAL_TITLE_PRESENT);
    return true;
  }

  return { rememberOriginalTitle, restoreOriginalTitle };
});
