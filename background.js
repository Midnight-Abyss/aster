const DEFAULT_SETTINGS = { enabled: true };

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
    const report = {
      total: Number(message.report?.total) || 0,
      suspicious: Number(message.report?.suspicious) || 0,
      medium: Number(message.report?.medium) || 0,
      high: Number(message.report?.high) || 0,
      updatedAt: Date.now()
    };
    chrome.storage.local.set({ lastReport: report }).then(() => sendResponse({ ok: true }));
    return true;
  }
});
