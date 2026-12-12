(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PhishShieldAnnotationState = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const ORIGINAL_TITLE = "data-phishshield-original-title";

  function rememberOriginalTitle(anchor) {
    if (!anchor.hasAttribute(ORIGINAL_TITLE)) {
      anchor.setAttribute(ORIGINAL_TITLE, anchor.getAttribute("title") || "");
    }
    return anchor.getAttribute(ORIGINAL_TITLE) || '';
  }

  function restoreOriginalTitle(anchor) {
    if (!anchor.hasAttribute(ORIGINAL_TITLE)) return false;
    const original = anchor.getAttribute(ORIGINAL_TITLE) || "";
    if (original) anchor.setAttribute("title", original);
    else anchor.removeAttribute("title");
    anchor.removeAttribute(ORIGINAL_TITLE);
    return true;
  }

  return { rememberOriginalTitle, restoreOriginalTitle };
});
