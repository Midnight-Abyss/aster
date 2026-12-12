(() => {
  if (globalThis.__phishShieldInjected) return;
  globalThis.__phishShieldInjected = true;

  let enabled = true;
  let lastReport = { total: 0, suspicious: 0, medium: 0, high: 0 };
  let scanTimer = null;

  function clearAnnotations() {
    document.querySelectorAll("a[data-phishshield-risk]").forEach((anchor) => {
      anchor.removeAttribute("data-phishshield-risk");
      const original = anchor.dataset.phishshieldOriginalTitle || "";
      if (original) anchor.setAttribute("title", original);
      else anchor.removeAttribute("title");
      delete anchor.dataset.phishshieldOriginalTitle;
    });
  }

  function scanPage() {
    if (!enabled) {
      clearAnnotations();
      lastReport = { total: 0, suspicious: 0, medium: 0, high: 0 };
      return lastReport;
    }

    const anchors = Array.from(document.querySelectorAll("a[href]"));
    const report = { total: anchors.length, suspicious: 0, medium: 0, high: 0 };

    for (const anchor of anchors) {
      const result = globalThis.PhishShieldRiskEngine?.analyzeUrl(anchor.href, document.baseURI);
      if (!result || result.level === "low") {
        if (anchor.hasAttribute("data-phishshield-risk")) {
          anchor.removeAttribute("data-phishshield-risk");
          const original = anchor.dataset.phishshieldOriginalTitle || "";
          if (original) anchor.setAttribute("title", original);
          else anchor.removeAttribute("title");
          delete anchor.dataset.phishshieldOriginalTitle;
        }
        continue;
      }

      report.suspicious += 1;
      report[result.level] += 1;
      if (!anchor.dataset.phishshieldOriginalTitle) {
        anchor.dataset.phishshieldOriginalTitle = anchor.getAttribute("title") || "";
      }
      anchor.dataset.phishshieldRisk = result.level;
      const originalTitle = anchor.dataset.phishshieldOriginalTitle;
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
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
})();
