const DEFAULT_SETTINGS = { enabled: true };
function normalizeScanCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}
function normalizeScanReport(report) {
  const total = normalizeScanCount(report?.total);
  const suspicious = Math.min(normalizeScanCount(report?.suspicious), total);
  const medium = Math.min(normalizeScanCount(report?.medium), suspicious);
  const high = Math.min(normalizeScanCount(report?.high), suspicious - medium);
  return { total, suspicious, medium, high, truncated: report?.truncated === true, updatedAt: Date.now() };
}
chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get(DEFAULT_SETTINGS);
  await chrome.storage.local.set({ enabled: current.enabled !== false });
});
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PHISHSHIELD_GET_SETTINGS") {
    chrome.storage.local.get(DEFAULT_SETTINGS).then(sendResponse);
    return true;
  }
  if (message?.type === "PHISHSHIELD_REPORT_SCAN") {
    const report = normalizeScanReport(message.report);
    chrome.storage.local.set({ lastReport: report }).then(() => sendResponse({ ok: true }));
    return true;
  }
});