import { test, expect } from "@playwright/test"

test.describe("Home page", () => {
  test("loads with Arabic RTL layout and main heading", async ({ page }) => {
    await page.goto("/")
    // RTL direction
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl")
    await expect(page.locator("html")).toHaveAttribute("lang", "ar")
    // Main heading
    await expect(page.getByRole("heading", { name: "مرحباً بك في تطبيق طمأنينة" })).toBeVisible({ timeout: 15000 })
  })

  test("skip-to-content link appears on focus", async ({ page }) => {
    await page.goto("/")
    // The skip link is visually hidden but becomes visible on focus
    const skipLink = page.getByRole("link", { name: "تخطّي إلى المحتوى الرئيسي" })
    await skipLink.focus()
    await expect(skipLink).toBeVisible()
  })

  test("main content has id for skip link target", async ({ page }) => {
    await page.goto("/")
    await expect(page.locator("#main-content")).toBeVisible()
  })
})

test.describe("Navigation", () => {
  test("can navigate to adhkar via bottom nav", async ({ page }) => {
    await page.goto("/")
    // Wait for splash to finish and content to load
    await page.waitForTimeout(3000)
    // Click the adhkar nav item
    const adhkarNav = page.getByRole("button", { name: "الأذكار" }).first()
    await adhkarNav.click()
    await page.waitForURL("**/?view=adhkar-list", { timeout: 10000 })
    // Should show adhkar cards
    await expect(page.getByText("الأذكار اليومية")).toBeVisible({ timeout: 10000 })
  })

  test("can navigate to prayer times via bottom nav", async ({ page }) => {
    await page.goto("/")
    await page.waitForTimeout(3000)
    const prayerNav = page.getByRole("button", { name: "المواقيت" }).first()
    await prayerNav.click()
    await page.waitForURL("**/?view=prayer-times", { timeout: 10000 })
    await expect(page.getByText("مواقيت الصلاة")).toBeVisible({ timeout: 10000 })
  })
})

test.describe("Theme toggle", () => {
  test("chat stays visible in dark mode without the external icon font", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" })
    await page.route("**/font-awesome/**", route => route.abort())
    await page.goto("/")
    await expect(page.locator("html")).toHaveClass(/dark/)

    const chat = page.getByRole("button", { name: "المساعد الديني", exact: true })
    const icon = chat.locator("svg")
    await expect(icon).toBeVisible({ timeout: 15000 })
    await expect(icon).toBeInViewport()
    const background = await chat.evaluate(button => getComputedStyle(button).backgroundColor)
    await expect(icon).not.toHaveCSS("stroke", background)

    await chat.click()
    await expect(page.getByRole("dialog", { name: "المساعد الديني" })).toBeVisible()
    await page.getByRole("button", { name: "إغلاق المساعد الديني" }).click()
    await expect(icon).toBeVisible()
  })

  test("can toggle dark mode", async ({ page }) => {
    await page.goto("/")
    await page.waitForTimeout(3000)
    // Find the theme toggle button
    const themeBtn = page.getByRole("button", { name: /تبديل إلى الوضع/ }).first()
    await themeBtn.click()
    // The html element should have the dark class
    await expect(page.locator("html")).toHaveClass(/dark/)
  })
})

test.describe("Mobile shortcuts", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("quick menu fits between the header and navigation and opens Hadith search", async ({ page }) => {
    await page.goto("/?view=adhkar-list")
    await page.getByRole("button", { name: "فتح القائمة" }).click()
    const menu = page.getByRole("dialog", { name: "القائمة السريعة" })
    await expect(menu).toBeVisible()
    const bounds = await menu.boundingBox()
    expect(bounds!.width).toBeLessThan(300)
    expect(bounds!.y + bounds!.height).toBeLessThan(770)
    await menu.getByRole("button", { name: "تبديل إلى الوضع الليلي" }).click()
    await expect(page.locator("html")).toHaveClass(/dark/)
    await menu.getByRole("button", { name: "البحث في الأحاديث" }).click()
    await expect(menu).toBeHidden()
    await expect(page.getByPlaceholder("اكتب كلمة للبحث في الأحاديث...")).toBeFocused()
  })

  test("More restores the previous tab and supports back and forward", async ({ page }) => {
    await page.goto("/?view=adhkar-list")
    const more = page.getByRole("navigation").getByRole("button", { name: "المزيد" })
    await more.click()
    await page.getByRole("button", { name: /اتجاه القبلة/ }).click()
    await expect(page.getByText("اتجاه القبلة", { exact: true })).toBeInViewport()
    await page.goBack()
    await expect(more).toHaveAttribute("aria-current", "page")
    await page.goBack()
    await expect(page.getByText("الأذكار اليومية")).toBeVisible()
    await page.goForward()
    await expect(more).toHaveAttribute("aria-current", "page")
    await page.getByRole("button", { name: /التقويم الهجري والميلادي/ }).click()
    await expect(page).toHaveURL(/\?view=calendar$/)
  })

  test("daily categories keep deep links and the reminder shortcut", async ({ page }) => {
    await page.goto("/?view=adhkar-list")
    await page.getByRole("button", { name: /أذكار الصباح/ }).click()
    await expect(page).toHaveURL(/\?view=adhkar-list&id=morning$/)
    await page.getByRole("button", { name: "رجوع للأذكار" }).click()
    await page.getByRole("button", { name: /تذكير الأذكار/ }).click()
    await expect(page.getByRole("heading", { name: "تذكير الأذكار" })).toBeInViewport()
  })
})

test("home shortcuts fit narrow screens and lead to the right sections", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto("/")
  const shortcuts = page.locator(".daily-shortcuts")
  await expect(shortcuts).toBeVisible({ timeout: 15000 })
  await expect(page.getByRole("button", { name: "اتجاه القبلة" })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)

  for (const [label, target] of [
    ["ورد الصباح", "adhkar-list&id=morning"],
    ["ورد المساء", "adhkar-list&id=evening"],
    ["المصحف", "media&id=mushaf"],
    ["تسبيح", "tasbih"],
    ["التلاوات", "media&id=audio"],
    ["المكتبة", "media"],
    ["نشاطي", "dashboard"],
  ]) {
    await shortcuts.getByRole("button", { name: label }).click()
    await expect(page).toHaveURL(`/?view=${target}`)
    await page.goBack()
    await expect(shortcuts).toBeVisible()
  }

  await page.getByRole("button", { name: "اتجاه القبلة" }).click()
  await expect(page).toHaveURL("/?view=prayer-times")
  await expect(page.getByText("اتجاه القبلة", { exact: true })).toBeInViewport()
})

test("mobile home keeps the landscape inside the verse and centers shortcut labels", async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 833 })
  await page.emulateMedia({ colorScheme: "light" })
  await page.goto("/")
  const hero = page.locator(".home-hero-card")
  await expect(hero).toBeVisible({ timeout: 15000 })
  await expect(hero.getByRole("heading")).toHaveCSS("color", "rgb(25, 60, 96)")
  await expect(hero.locator(".verse-landscape")).toHaveCSS("position", "absolute")
  await expect(hero.locator(".verse-landscape svg")).toHaveCount(5)
  await page.evaluate(() => document.fonts.ready)
  const cards = page.locator(".home-action-card")
  await expect(cards).toHaveCount(6)
  for (const card of await cards.all()) {
    const centered = await card.evaluate(button => {
      const rect = button.getBoundingClientRect()
      const label = document.createRange()
      label.selectNodeContents(button.lastElementChild!)
      const icon = button.querySelector("svg")!.getBoundingClientRect()
      return [icon, label.getBoundingClientRect()].every(item =>
        Math.abs(item.left + item.width / 2 - (rect.left + rect.width / 2)) < 1
      )
    })
    expect(centered).toBe(true)
  }
})
