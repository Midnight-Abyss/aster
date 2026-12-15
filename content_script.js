(() => {
  if (globalThis.__phishShieldInjected) return;
  globalThis.__phishShieldInjected = true;

  const MAX_LINKS_PER_SCAN = 5000;
  let enabled = true;
  let lastReport = { total: 0, suspicious: 0, medium: 0, high: 0, truncated: false };
  let scanTimer = null;

  function clearAnnotations() {
    document.querySelectorAll("a[data-phishshield-risk]").forEach((anchor) => {
      anchor.removeAttribute("data-phishshield-risk");
      globalThis.PhishShieldAnnotationState?.restoreOriginalTitle(anchor);
    });
  }

  function scanPage() {
    if (!enabled) {
      clearAnnotations();
      lastReport = { total: 0, suspicious: 0, medium: 0, high: 0, truncated: false };
      return lastReport;
    }

    // Clear the prior bounded result set so links outside the current first-N
    // window cannot retain stale risk annotations after a DOM reorder.
    clearAnnotations();
    const anchors = document.querySelectorAll("a[href]");
    const scannedCount = Math.min(anchors.length, MAX_LINKS_PER_SCAN);
    const report = {
      total: scannedCount,
      suspicious: 0,
      medium: 0,
      high: 0,
      truncated: anchors.length > scannedCount
    };

    for (let index = 0; index < scannedCount; index += 1) {
      const anchor = anchors[index];
      const result = globalThis.PhishShieldRiskEngine?.analyzeUrl(anchor.href, document.baseURI);
      if (!result || result.level === "low") continue;

      report.suspicious += 1;
      report[result.level] += 1;
      const originalTitle = globalThis.PhishShieldAnnotationState?.rememberOriginalTitle(anchor) || "";
      anchor.dataset.phishshieldRisk = result.level;
      const reasons = result.reasons.join("; ");
      anchor.title = `${originalTitle ? originalTitle + " | " : ""}PhishShield: ${result.level} risk (${result.score}/100). ${reasons}`;
    }

    lastReport = report;
    chrome.runtime.sendMessage({ type: "PHISHSHIELD_REPORT_SCAN", report }, () => {
      void chrome.runtime.lastError;
    });
    return report;
  }

  function scheduleScan() {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(scanPage, 250);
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