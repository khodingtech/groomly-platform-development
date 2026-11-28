import { expect, test } from '@playwright/test'

test('landing and progress are available without an account', async ({ page }) => {
  await page.goto('/')
  const openGroomly = page.getByRole('link', { name: /open groomly/i })
  await expect(openGroomly).toBeVisible()
  await openGroomly.click()
  await expect(page).toHaveURL(/\/dashboard\/?$/)
  await expect(page.getByText(/no account\. no cloud sync/i)).toBeVisible()
  await page.getByRole('link', { name: /progress/i }).first().click()
  await expect(page).toHaveURL(/\/dashboard\/progress\/?$/)
  await expect(page.getByText(/your journal begins/i)).toBeVisible()
})

test('grooming focus persists in local browser storage', async ({ page }) => {
  await page.goto('/dashboard')
  const focus = page.getByLabel('What would you like to track?')
  await expect(focus).toHaveValue('general')
  await focus.selectOption('beard')
  await page.reload()
  await expect(page.getByLabel('What would you like to track?')).toHaveValue('beard')
})

test('camera preview can be opened and released on-device', async ({ page, context }) => {
  await context.grantPermissions(['camera'], { origin: 'http://127.0.0.1:3000' })
  await page.goto('/dashboard/scan')
  await page.getByRole('checkbox', { name: /i agree to local facial landmark and image-texture analysis/i }).check()
  await page.getByRole('button', { name: /allow camera & start/i }).click()
  await expect(page.locator('video')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /turn camera off/i }).click()
  await expect(page.getByRole('button', { name: /allow camera & start/i })).toBeVisible()
})

test('a local photo scan stores an actual landmark result', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/dashboard/scan')
  await page.getByRole('checkbox', { name: /i agree to local facial landmark and image-texture analysis/i }).check()
  await page.getByLabel(/choose a photo to scan/i).setInputFiles('public/groomly-hero.png')

  await expect(page.getByRole('heading', { name: /your visual notes/i })).toBeVisible({ timeout: 90_000 })
  await expect(page.getByText(/478 landmarks/i)).toBeVisible()
  await page.goto('/dashboard/progress')
  await expect(page.getByText(/1 saved scan/i)).toBeVisible()
})
