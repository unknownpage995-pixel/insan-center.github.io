import { chromium, expect } from "@playwright/test";
import chromiumBinary from "@sparticuz/chromium";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { brotliDecompressSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
(async () => {
  const libdir = join(tmpdir(), "idrak-browser-libs");
  await mkdir(libdir, { recursive: true });
  await writeFile(
    join(libdir, "al.tar"),
    brotliDecompressSync(
      await readFile("node_modules/@sparticuz/chromium/bin/al2023.tar.br"),
    ),
  );
  execFileSync("tar", ["-xf", join(libdir, "al.tar"), "-C", libdir]);
  const browser = await chromium.launch({
    headless: true,
    env: { ...process.env, LD_LIBRARY_PATH: join(libdir, "lib") },
    executablePath: await chromiumBinary.executablePath(),
    args: chromiumBinary.args.filter(
      (arg) =>
        arg !== "--disable-web-security" &&
        arg !== "--allow-running-insecure-content",
    ),
  });
  try {
    const errors: string[] = [];
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("http://localhost:3000");
    await page.waitForLoadState("networkidle");
    assert.equal(await page.locator("html").getAttribute("dir"), "rtl");
    assert.ok(await page.getByRole("heading", { name: /أهلاً بك/ }).isVisible());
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
    await page.setViewportSize({ width: 390, height: 844 });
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
      await page.getByRole("button", { name: "القائمة", exact: true }).click();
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
        `Mobile overflow: ${label}`,
      );
    }
    await page.waitForTimeout(300);
    await page.screenshot({
      path: ".cache/screenshots/mobile.png",
      fullPage: true,
    });
    await page.goto("http://localhost:3000/login");
    assert.ok(
      await page
        .getByAltText("مركز إدراك للتعليم والتمكين — من الإدراك تبدأ الرحلة")
        .isVisible(),
    );
    assert.ok(
      await page
        .getByText("من الإدراك تبدأ الرحلة", { exact: true })
        .isVisible(),
    );
    assert.equal(
      await page.getByLabel("البريد الإلكتروني").getAttribute("type"),
      "email",
    );
    assert.equal(
      await page.getByLabel("كلمة المرور").getAttribute("type"),
      "password",
    );
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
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
      "PASS: desktop/mobile navigation, RTL, no horizontal overflow, setup safety, login fields, manifest, no JS errors.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
