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
    assert.equal(await copy.locator("main").evaluate(el => getComputedStyle(el).display), "flex");
    const sourceGeometry = await copy.locator("#sourceCard").evaluate(el => ({ left: el.getBoundingClientRect().left, gridColumn: getComputedStyle(el).gridColumn, viewportWidth: innerWidth, flexDirection: getComputedStyle(document.querySelector("main")).flexDirection }));
    const copyGeometry = await copy.locator("#pageCopy").evaluate(el => ({ left: el.getBoundingClientRect().left, gridColumn: getComputedStyle(el).gridColumn }));
    console.log("Copy layout geometry:", JSON.stringify({ sourceGeometry, copyGeometry }));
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
    assert.equal(await publisher.locator("#connectionCard").isVisible(), false);
    assert.equal(await publisher.locator("#startPublish").isDisabled(), true);
    assert.equal(await publisher.locator("body").getAttribute("data-cabinet-theme"), "light");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const direction = await publisher.locator("main").evaluate(el => getComputedStyle(el).flexDirection);
    assert.equal(direction, "column", "mobile workspace must use a single column");
    const noOverflow = await publisher.locator("html").evaluate(el => el.scrollWidth <= el.clientWidth + 1);
    assert.equal(noOverflow, true, "mobile workspace must not overflow horizontally");
    await page.screenshot({ path: "/tmp/vk-cabinet-mobile.png", fullPage: true });

    assert.deepEqual(pageErrors, [], "browser page errors");
    console.log("Cabinet browser checks passed: navigation, Copy, Publisher, theme sync, mobile layout.");
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
