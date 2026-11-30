import { expect, test } from '@playwright/test'

test('landing and progress are available without an account', async ({ page }) => {
  await page.goto('/')
  const openGroomly = page.getByRole('link', { name: /open groomly/i })
  await expect(openGroomly).toBeVisible()
  await openGroomly.click()
  await expect(page).toHaveURL(/\/dashboard\/?$/)
  await expect(page.getByText(/your profile and scans are stored in this browser/i)).toBeVisible()
  await expect(page.getByRole('link', { name: /Groomly Intelligence/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Groomly Studio/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Groomly Care/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Groomly Market/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /Groomly Connect/i })).toBeVisible()
  await page.getByRole('link', { name: /progress/i }).first().click()
  await expect(page).toHaveURL(/\/dashboard\/progress\/?$/)
  await expect(page.getByText(/your journal begins/i)).toBeVisible()
})

test('grooming focus persists in local browser storage', async ({ page }) => {
  await page.goto('/dashboard')
  const focus = page.getByLabel('Scan focus')
  await expect(focus).toHaveValue('general')
  await focus.selectOption('beard')
  await page.reload()
  await expect(page.getByLabel('Scan focus')).toHaveValue('beard')
})

test('camera preview can be opened and released on-device', async ({ page, context }) => {
  await context.grantPermissions(['camera'], { origin: 'http://127.0.0.1:3000' })
  await page.goto('/dashboard/scan')
  await page.getByRole('checkbox', { name: /i agree to local face geometry and image analysis/i }).check()
  await page.getByRole('button', { name: /allow camera & start/i }).click()
  await expect(page.locator('video')).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: /turn camera off/i }).click()
  await expect(page.getByRole('button', { name: /allow camera & start/i })).toBeVisible()
})

test('bundled models process a local illustration fixture and the quality gate rejects saving it', async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto('/dashboard/scan')
  await page.getByRole('checkbox', { name: /i agree to local face geometry and image analysis/i }).check()
  const faceModelResponse = page.waitForResponse((response) => response.url().endsWith('/models/face_landmarker.task') && response.status() === 200)
  const hairModelResponse = page.waitForResponse((response) => response.url().endsWith('/models/hair_segmentation.tflite') && response.status() === 200)
  await page.getByLabel(/choose a photo for the front view/i).setInputFiles('public/groomly-hero.png')
  await Promise.all([faceModelResponse, hairModelResponse])

  await expect(page.getByText(/478 points/)).toBeVisible({ timeout: 90_000 })
  await expect(page.getByText(/head-hair mask returned/)).toBeVisible()
  await expect(page.getByText(/view not accepted/i)).toBeVisible()
  await expect(page.getByText(/no result was saved/i)).toBeVisible()
  await page.goto('/dashboard/progress')
  await expect(page.getByText(/your journal begins with one scan/i)).toBeVisible()
})
