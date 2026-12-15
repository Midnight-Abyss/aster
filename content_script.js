(() => {
  if (globalThis.__phishShieldInjected) return;
  globalThis.__phishShieldInjected = true;

  const MAX_LINKS_PER_SCAN = 5000;
  const MAX_DOM_NODES_PER_SCAN = 100000;
  const annotatedAnchors = new Set();
  let enabled = true;
  let lastReport = { total: 0, suspicious: 0, medium: 0, high: 0, truncated: false };
  let scanTimer = null;

  function clearAnnotations() {
    for (const anchor of annotatedAnchors) {
      anchor.removeAttribute("data-phishshield-risk");
      globalThis.PhishShieldAnnotationState?.restoreOriginalTitle(anchor);
    }
    annotatedAnchors.clear();
  }

  function scanPage() {
    if (!enabled) {
      clearAnnotations();
      lastReport = { total: 0, suspicious: 0, medium: 0, high: 0, truncated: false };
      chrome.runtime.sendMessage({ type: "PHISHSHIELD_REPORT_SCAN", report: lastReport }, () => {
        void chrome.runtime.lastError;
      });
      return lastReport;
    }

    // Clear the prior bounded result set so links outside the current first-N
    // window cannot retain stale risk annotations after a DOM reorder.
    clearAnnotations();
    const report = {
      total: 0,
      suspicious: 0,
      medium: 0,
      high: 0,
      truncated: false
    };
    const root = document.documentElement;
    if (root && typeof document.createTreeWalker === "function") {
      const walker = document.createTreeWalker(
        root,
        globalThis.NodeFilter?.SHOW_ELEMENT ?? 1
      );
      let visitedNodes = 0;
      while (true) {
        if (visitedNodes >= MAX_DOM_NODES_PER_SCAN) {
          report.truncated = walker.nextNode() !== null;
          break;
        }
        const node = walker.nextNode();
        if (!node) break;
        visitedNodes += 1;
        if (node.tagName !== "A" || !node.hasAttribute("href")) continue;
        if (report.total >= MAX_LINKS_PER_SCAN) {
          report.truncated = true;
          break;
        }

        report.total += 1;
        const anchor = node;
        const result = globalThis.PhishShieldRiskEngine?.analyzeUrl(anchor.href, document.baseURI);
        if (!result || result.level === "low") continue;

        report.suspicious += 1;
        if (result.level === "medium" || result.level === "high") {
          report[result.level] += 1;
        }
        const originalTitle = globalThis.PhishShieldAnnotationState?.rememberOriginalTitle(anchor) || "";
        anchor.dataset.phishshieldRisk = result.level;
        annotatedAnchors.add(anchor);
        const reasons = Array.isArray(result.reasons) ? result.reasons.join("; ") : "";
        anchor.title = `${originalTitle ? originalTitle + " | " : ""}PhishShield: ${result.level} risk (${result.score}/100). ${reasons}`;
      }
    }

    lastReport = report;
    chrome.runtime.sendMessage({ type: "PHISHSHIELD_REPORT_SCAN", report }, () => {
      void chrome.runtime.lastError;
    });
    return report;
  }

  function scheduleScan() {
    // Coalesce mutations without resetting the deadline. A continuous stream
    // of DOM changes must not postpone scanning forever or churn timers.
    if (scanTimer !== null) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scanPage();
    }, 250);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "PHISHSHIELD_SCAN_NOW") {
      sendResponse(scanPage());
      return false;
    }
    if (message?.type === "PHISHSHIELD_GET_REPORT") {
      sendResponse(lastReport);
      return false;
    }
  });

  chrome.storage.local.get({ enabled: true }).then((settings) => {
    enabled = settings.enabled !== false;
    scanPage();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes.enabled) {
      enabled = changes.enabled.newValue !== false;
      scanPage();
    }
  });

  const observer = new MutationObserver(scheduleScan);
  if (document.documentElement) {
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["href"]
    });
  }
})();