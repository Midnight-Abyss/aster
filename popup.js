const enabledInput = document.getElementById("enabled");
const stateLabel = document.getElementById("protection-state");
const message = document.getElementById("message");
const scanButton = document.getElementById("scan");
function renderReport(report) {
  document.getElementById("total").textContent = report?.total ?? 0;
  document.getElementById("suspicious").textContent = report?.suspicious ?? 0;
  document.getElementById("medium").textContent = report?.medium ?? 0;
  document.getElementById("high").textContent = report?.high ?? 0;
}
async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
}
function scanCurrentPage() {
  scanButton.disabled = true;
  getActiveTab().then((tab) => {
    if (!tab?.id) throw new Error("No active tab is available.");
    chrome.tabs.sendMessage(tab.id, { type: "PHISHSHIELD_SCAN_NOW" }, (report) => {
      scanButton.disabled = false;
      if (chrome.runtime.lastError) {
        message.textContent = "This page cannot be scanned (browser-internal pages are restricted).";
        return;
      }
      renderReport(report);
      message.textContent = report?.truncated
        ? "Scan capped at 5,000 links. Additional links were not inspected; results cover only the scanned links."
        : "Scan complete. URLs remain on this device.";
    });
  }).catch((error) => {
    scanButton.disabled = false;
    message.textContent = error.message;
  });
}
chrome.storage.local.get({ enabled: true, lastReport: null }).then((settings) => {
  enabledInput.checked = settings.enabled !== false;
  stateLabel.textContent = enabledInput.checked ? "Active" : "Paused";
  if (settings.lastReport) {
    renderReport(settings.lastReport);
    if (settings.lastReport.truncated) message.textContent = "Previous scan was capped at 5,000 links; additional links were not inspected.";
  }
  scanCurrentPage();
});
enabledInput.addEventListener("change", async () => {
  await chrome.storage.local.set({ enabled: enabledInput.checked });
  stateLabel.textContent = enabledInput.checked ? "Active" : "Paused";
  message.textContent = enabledInput.checked ? "Local link scanning enabled." : "Link scanning paused.";
  if (enabledInput.checked) scanCurrentPage();
  else renderReport({ total: 0, suspicious: 0, medium: 0, high: 0 });
});
scanButton.addEventListener("click", scanCurrentPage);