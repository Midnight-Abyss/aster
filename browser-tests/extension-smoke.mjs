import assert from "node:assert/strict";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const extensionPath = resolve(fileURLToPath(new URL("../", import.meta.url)));
const server = createServer((_request, response) => {
  response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  response.end(`<!doctype html>
    <html><head><title>PhishShield browser lab</title></head>
    <body>
      <a href="https://example.org/">ordinary link</a>
      <a href="https://paypal.example.net/security-lab-fixture">shortened link fixture</a>
    </body></html>`);
});

await new Promise((resolveListen, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolveListen);
});

let context;
try {
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const pageUrl = `http://127.0.0.1:${address.port}/`;

  context = await chromium.launchPersistentContext("", {
    headless: false,
    args: [
      "--no-sandbox",
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`
    ]
  });

  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent("serviceworker");
  const extensionId = new URL(worker.url()).host;
  assert.ok(extensionId, "Manifest V3 service worker must start");

  const page = await context.newPage();
  await page.goto(pageUrl);
  await page.waitForFunction(() => document.querySelectorAll("a").length === 2);
  await page.waitForFunction(() =>
    document.querySelectorAll('a[data-phishshield-risk]').length > 0
  );

  // A second ordinary tab verifies that the extension's content scripts each
  // maintain their own annotation state while sharing the global pause switch.
  const secondPage = await context.newPage();
  await secondPage.goto(pageUrl);
  await secondPage.waitForFunction(() =>
    document.querySelectorAll('a[data-phishshield-risk]').length > 0
  );

  // Stop the MV3 service-worker target through CDP, then reload a fixture
  // tab. Its content-script report must wake a fresh worker.
  const cdp = await context.newCDPSession(page);
  const { targetInfos } = await cdp.send("Target.getTargets");
  const workerTarget = targetInfos.find((target) =>
    target.type === "service_worker" &&
    target.url.startsWith(`chrome-extension://${extensionId}/`)
  );
  assert.ok(workerTarget, "MV3 service-worker target must be discoverable");
  await cdp.send("Target.closeTarget", { targetId: workerTarget.targetId });
  let stopped = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const { targetInfos: currentTargets } = await cdp.send("Target.getTargets");
    if (!currentTargets.some((target) => target.targetId === workerTarget.targetId)) {
      stopped = true;
      break;
    }
    await page.waitForTimeout(100);
  }
  assert.ok(stopped, "MV3 service-worker target must stop before restart validation");

  await page.reload();
  let restartedTarget = null;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const { targetInfos: currentTargets } = await cdp.send("Target.getTargets");
    restartedTarget = currentTargets.find((target) =>
      target.type === "service_worker" &&
      target.url.startsWith(`chrome-extension://${extensionId}/`)
    );
    if (restartedTarget) break;
    await page.waitForTimeout(100);
  }
  await cdp.detach();
  assert.ok(restartedTarget, "content-script messaging must restart the MV3 worker");

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await popup.waitForFunction(
    () => document.querySelector("#total")?.textContent === "2",
    undefined,
    { timeout: 10000 }
  );

  assert.equal(await popup.locator("#total").textContent(), "2");
  assert.equal(await popup.locator("#protection-state").textContent(), "Active");

  await popup.locator("label.switch").click();
  await popup.waitForFunction(
    () => document.querySelector("#protection-state")?.textContent === "Paused"
  );
  for (const tab of [page, secondPage]) {
    await tab.waitForFunction(() =>
      [...document.querySelectorAll("a")].every((anchor) =>
        !anchor.hasAttribute("data-phishshield-risk")
      )
    );
  }
  assert.equal(await popup.locator("#total").textContent(), "0");

  console.log("Chromium extension smoke passed: MV3 worker, content scan, popup report, disable/annotation cleanup.");
} finally {
  if (context) await context.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
