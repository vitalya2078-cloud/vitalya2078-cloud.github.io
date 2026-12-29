const { chromium } = require("playwright");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  try {
    await page.goto("http://127.0.0.1:4173/vk-account-preview/", { waitUntil: "networkidle" });
    assert.match(await page.title(), /VK Photo Saver/);
    assert.equal(await page.locator("#vkSessionStatus").textContent(), "VK не подключён");
    assert.equal(await page.locator("#vkAccountLogout").isDisabled(), true);
    await page.screenshot({ path: "/tmp/vk-cabinet-home.png", fullPage: true });

    await page.locator('[data-page="copy"]').first().click();
    await page.waitForFunction(() => {
      const frame = document.querySelector("#copyWorkspaceFrame");
      return frame?.contentDocument?.getElementById("unified-cabinet-frame-style");
    });
    const copy = page.frameLocator("#copyWorkspaceFrame");
    await copy.locator("#sourceCard").waitFor({ state: "visible" });
    assert.equal(await copy.locator("#connectionCard").isVisible(), false);
    assert.equal(await copy.locator("#scan").isDisabled(), true);
    assert.equal(await copy.locator("#captchaOverlay").isVisible(), false);
    assert.equal(await copy.locator("main").evaluate(el => getComputedStyle(el).display), "block");
    const sourceGeometry = await copy.locator("#sourceCard").evaluate(el => ({ left: el.getBoundingClientRect().left, viewportWidth: innerWidth }));
    const copyGeometry = await copy.locator("#pageCopy > .card").evaluate(el => ({ left: el.getBoundingClientRect().left }));
    const desktopColumns = await copy.locator("#pageCopy").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    console.log("Copy layout geometry:", JSON.stringify({ sourceGeometry, copyGeometry, desktopColumns }));
    assert.equal(desktopColumns, 2, "desktop workspace must use two columns");
    assert.ok(sourceGeometry.left < copyGeometry.left, "source selector must be the left column on desktop");
    await page.screenshot({ path: "/tmp/vk-cabinet-copy.png", fullPage: true });

    await page.locator("#themeBtn").click();
    await page.waitForFunction(() => {
      const frame = document.querySelector("#copyWorkspaceFrame");
      return frame?.contentDocument?.body?.dataset.cabinetTheme === "light";
    });

    await page.locator('[data-page="publish"]').first().click();
    await page.waitForFunction(() => {
      const frame = document.querySelector("#publisherWorkspaceFrame");
      return frame?.contentDocument?.getElementById("unified-cabinet-frame-style");
    });
    const publisher = page.frameLocator("#publisherWorkspaceFrame");
    await publisher.locator("#publishing").waitFor({ state: "visible" });
    const publishColumns = await publisher.locator("#pagePublish").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    const publishSourceLeft = await publisher.locator("#sourceCard").evaluate(el => el.getBoundingClientRect().left);
    const publishPanelLeft = await publisher.locator("#publishing").evaluate(el => el.getBoundingClientRect().left);
    assert.equal(publishColumns, 2, "desktop Publisher must use two columns");
    assert.ok(publishSourceLeft < publishPanelLeft, "Publisher source selector must be the left column");
    assert.equal(await publisher.locator("#connectionCard").isVisible(), false);
    assert.equal(await publisher.locator("#startPublish").isDisabled(), true);
    assert.equal(await publisher.locator("body").getAttribute("data-cabinet-theme"), "light");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const mobileColumns = await publisher.locator("#pagePublish").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    assert.equal(mobileColumns, 1, "mobile workspace must use a single column");
    const noOverflow = await publisher.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth + 1);
    assert.equal(noOverflow, true, "mobile workspace must not overflow horizontally");
    await page.screenshot({ path: "/tmp/vk-cabinet-mobile.png", fullPage: true });
    await page.locator('.mobile-nav [data-page="history"]').click();
    assert.equal(await page.locator("#page-history").isVisible(), true, "history must be reachable from mobile navigation");
    await page.locator('.mobile-nav [data-page="settings"]').click();
    assert.equal(await page.locator("#page-settings").isVisible(), true, "settings must be reachable from mobile navigation");

    assert.deepEqual(pageErrors, [], "browser page errors");
    console.log("Cabinet browser checks passed: navigation, Copy, Publisher, theme sync, mobile layout.");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
