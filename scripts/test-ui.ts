import { chromium, expect, type Browser } from "@playwright/test";
import chromiumBinary from "@sparticuz/chromium";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
(async () => {
  let browser: Browser;
  if (process.platform === "win32") {
    const executablePath = [
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
      `${process.env.ProgramFiles || "C:\\Program Files"}\\Google\\Chrome\\Application\\chrome.exe`,
      `${process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)"}\\Google\\Chrome\\Application\\chrome.exe`,
      `${process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)"}\\Microsoft\\Edge\\Application\\msedge.exe`,
      `${process.env.ProgramFiles || "C:\\Program Files"}\\Microsoft\\Edge\\Application\\msedge.exe`,
    ].find((candidate) => candidate && existsSync(candidate));
    if (!executablePath)
      throw new Error(
        "Install Chrome or Edge, or set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH.",
      );
    browser = await chromium.launch({ headless: true, executablePath });
  } else {
    const libdir = join(tmpdir(), "idrak-browser-libs");
    await mkdir(libdir, { recursive: true });
    await writeFile(
      join(libdir, "al.tar"),
      brotliDecompressSync(
        await readFile("node_modules/@sparticuz/chromium/bin/al2023.tar.br"),
      ),
    );
    execFileSync("tar", ["-xf", join(libdir, "al.tar"), "-C", libdir]);
    browser = await chromium.launch({
      headless: true,
      env: { ...process.env, LD_LIBRARY_PATH: join(libdir, "lib") },
      executablePath: await chromiumBinary.executablePath(),
      args: chromiumBinary.args.filter(
        (arg) =>
          arg !== "--disable-web-security" &&
          arg !== "--allow-running-insecure-content",
      ),
    });
  }
  try {
    const errors: string[] = [];
    const page = await browser.newPage({
      viewport: { width: 1280, height: 1100 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://localhost:3000");
    await page.waitForLoadState("networkidle");
    if (new URL(page.url()).pathname === "/login") {
      assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
      assert.ok(await page.getByAltText("شعار مركز إدراك").isVisible());
      await mkdir(".cache/screenshots", { recursive: true });
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        const username = page.getByLabel("اسم المستخدم");
        const password = page.locator('input[name="password"]');
        assert.equal(await username.getAttribute("type"), "text");
        assert.equal(await username.getAttribute("autocomplete"), "username");
        assert.equal(await password.getAttribute("type"), "password");
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          `Login horizontal overflow at ${width}px`,
        );
        const undersizedButtons = await page
          .locator("button:visible")
          .evaluateAll((buttons) =>
            buttons
              .filter(
                (button) =>
                  button.getAttribute("aria-label") !== "Open Next.js Dev Tools" &&
                  button.getBoundingClientRect().height < 44,
              )
              .map((button) => button.getAttribute("aria-label")),
          );
        assert.deepEqual(
          undersizedButtons,
          [],
          `Login touch targets below 44px at ${width}px`,
        );
        await page.screenshot({
          path: `.cache/screenshots/login-${width}.png`,
          fullPage: true,
        });
      }
      await page.getByRole("button", { name: "إظهار كلمة المرور" }).click();
      assert.equal(
        await page.locator('input[name="password"]').getAttribute("type"),
        "text",
      );
      await page.getByRole("button", { name: "إخفاء كلمة المرور" }).click();
      await page.keyboard.press("Tab");
      const focusedOutline = await page.evaluate(() => {
        const element = document.activeElement;
        const style = element ? getComputedStyle(element) : null;
        return {
          style: style?.outlineStyle || "none",
          width: style?.outlineWidth || "0px",
          focusVisible: Boolean(element?.matches(":focus-visible")),
        };
      });
      assert.equal(focusedOutline.focusVisible, true);
      assert.notEqual(focusedOutline.style, "none", "Keyboard focus must be visible");
      assert.notEqual(focusedOutline.width, "0px", "Focus outline needs width");
      assert.deepEqual(errors, []);
      console.log(
        "PASS: unauthenticated RTL login at 360/768/1280px, no horizontal overflow, accessible keyboard focus.",
      );
      return;
    }
    assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
    assert.ok(
      await page.getByRole("heading", { name: /مرحبًا|أهلاً بك/ }).isVisible(),
    );
    await mkdir(".cache/screenshots", { recursive: true });
    await page.screenshot({
      path: ".cache/screenshots/desktop.png",
      fullPage: true,
    });
    assert.ok(await page.getByAltText("شعار مركز إدراك").isVisible());
    assert.equal(
      await page.getByAltText("شعار مركز إدراك").getAttribute("src"),
      "/brand/idrak-symbol.webp",
    );
    assert.equal(
      await page
        .getByRole("button", { name: "حجز موعد جديد", exact: true })
        .isDisabled(),
      true,
    );
    assert.match(
      (await page
        .getByRole("button", { name: "حجز موعد جديد", exact: true })
        .getAttribute("title")) || "",
      /Supabase/,
    );
    for (const label of [
      "المواعيد",
      "الأطفال والأهالي",
      "الأخصائيون",
      "الخدمات والبرامج",
      "الإدارة المالية",
      "المصروفات",
      "التقارير والإحصائيات",
      "إعدادات المركز",
      "كيف أستخدم النظام؟",
      "نظرة عامة",
    ]) {
      await page
        .locator("nav")
        .getByRole("button", { name: label, exact: true })
        .click();
      await expect(page.locator("nav").getByRole("button",{name:label,exact:true})).toHaveClass(/active/);
      await expect(page.locator("h1")).toBeVisible();
      assert.equal(
        /مرضى|مريض/.test(await page.locator("main").innerText()),
        false,
        "Child and family terminology",
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        `Desktop overflow: ${label}`,
      );
    }
    await page
      .locator("nav")
      .getByRole("button", { name: "كيف أستخدم النظام؟", exact: true })
      .click();
    await page
      .getByText("هل يمكن استخدام رابط مجاني؟", { exact: true })
      .click();
    assert.ok(await page.getByText(/اسم تختاره.netlify.app/).isVisible());
    await page.screenshot({
      path: ".cache/screenshots/guide.png",
      fullPage: true,
    });
    await page
      .locator("nav")
      .getByRole("button", { name: "نظرة عامة", exact: true })
      .click();
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      for (const label of [
        "المواعيد",
        "الأطفال والأهالي",
        "الأخصائيون",
        "الخدمات والبرامج",
        "الإدارة المالية",
        "المصروفات",
        "التقارير والإحصائيات",
        "إعدادات المركز",
        "كيف أستخدم النظام؟",
        "نظرة عامة",
      ]) {
        if (width === 360) {
          await page.getByRole("button", { name: "القائمة", exact: true }).click();
        }
        await page
          .locator("nav")
          .getByRole("button", { name: label, exact: true })
          .click();
        await expect(page.locator("nav").getByRole("button",{name:label,exact:true})).toHaveClass(/active/);
        await expect(page.locator("h1")).toBeVisible();
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          `Horizontal overflow at ${width}px: ${label}`,
        );
      }
      const shortNavigationTargets = await page
        .locator("nav button:visible")
        .evaluateAll((buttons) =>
          buttons
            .filter((button) => button.getBoundingClientRect().height < 44)
            .map((button) => button.textContent),
        );
      assert.deepEqual(
        shortNavigationTargets,
        [],
        `Navigation touch targets below 44px at ${width}px`,
      );
      await page.screenshot({
        path: `.cache/screenshots/viewport-${width}.png`,
        fullPage: true,
      });
    }
    await page.goto("http://localhost:3000/login");
    assert.ok(await page.getByAltText("شعار مركز إدراك").isVisible());
    assert.ok(
      await page
        .getByText("من الإدراك تبدأ الرحلة", { exact: true })
        .isVisible(),
    );
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      assert.equal(
        await page.getByLabel("اسم المستخدم").getAttribute("type"),
        "text",
      );
      assert.equal(
        await page.getByLabel("اسم المستخدم").getAttribute("autocomplete"),
        "username",
      );
      assert.equal(
        await page.locator('input[name="password"]').getAttribute("type"),
        "password",
      );
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        `Login horizontal overflow at ${width}px`,
      );
    }
    // Run with browser web security enabled: Chromium must send Origin/cookies itself.
    const protection = await page.evaluate(async () => {
      const bootstrap = await fetch("/api/csrf", { cache: "no-store" });
      const body = await bootstrap.json();
      const response = await fetch("/api/patients", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-csrf-token": body.token,
        },
        body: "{}",
      });
      return {
        bootstrap: bootstrap.status,
        post: response.status,
        visibleCookie: document.cookie.includes("idrak-csrf"),
      };
    });
    assert.equal(
      protection.bootstrap,
      200,
      "Set CSRF_SECRET for production smoke tests",
    );
    assert.equal(protection.post, 503, "Valid CSRF reaches the setup DB guard");
    assert.equal(
      protection.visibleCookie,
      false,
      "CSRF cookie must be HttpOnly",
    );
    const manifest = await page.request.get(
      "http://localhost:3000/manifest.webmanifest",
    );
    assert.equal(manifest.status(), 200);
    assert.equal((await manifest.json()).dir, "rtl");
    const api = await page.request.post("http://localhost:3000/api/patients", {
      data: { full_name: "Blocked" },
    });
    assert.equal(api.status(), 403);
    assert.deepEqual(errors, []);
    console.log(
      "PASS: 360/768/1280px navigation, RTL, no horizontal overflow, setup safety, username login, manifest, no JS errors.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
