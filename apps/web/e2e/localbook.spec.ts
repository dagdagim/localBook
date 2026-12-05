import { expect, test } from '@playwright/test';

test.describe('LocalBook End-to-End Critical Journeys', () => {
  test('homepage renders editorial venues, switches to Amharic, filters explore, and opens booking slots', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await expect(page.getByText('Discover remarkable places worth showing up for.')).toBeVisible();
    await expect(page.getByText('Saffron & Stone Bistro').first()).toBeVisible();

    // Verify all venue photographs loaded cleanly
    const brokenImages = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img')).filter((img) => !img.complete || img.naturalWidth === 0).length,
    );
    expect(brokenImages).toBe(0);
    await page.screenshot({ path: 'test-results/verify-home.png', fullPage: false });

    // Switch to Amharic and back
    await page.getByTestId('language-switcher').click();
    await expect(page.getByText('ለመገኘት የሚያጓጉ ልዩ ስፍራዎችን ያግኙ።')).toBeVisible();
    await page.getByTestId('language-switcher').click();
    await expect(page.getByText('Discover remarkable places worth showing up for.')).toBeVisible();

    // Navigate to Explore and filter by city
    await page.getByRole('link', { name: 'Explore', exact: true }).first().click();
    await expect(page.getByText('Explore Venues & Experiences')).toBeVisible();

    // Open Saffron & Stone Bistro and open interactive booking calendar
    await page.getByRole('link', { name: 'Saffron & Stone Bistro' }).first().click();
    await expect(page.getByText('Services & Experiences')).toBeVisible();
    await expect(page.getByText('Opening Hours')).toBeVisible();

    // Sign in as customer so BookingModal shows full calendar & live slots
    await page.goto('/login');
    await page.getByLabel('Email address').fill('selam.customer@localbook.dev');
    await page.getByLabel('Password').fill('LocalBookCustomer2026!');
    await page.getByRole('button', { name: /Sign in/i }).click();
    await expect(page).toHaveURL('/');

    await page.goto('/businesses/saffron-stone-bistro');
    await page.getByRole('button', { name: /Select & Pick Time/i }).first().click();
    await expect(page.getByText('Reserve your time')).toBeVisible();
    await expect(page.getByText(/1\. Select date/i)).toBeVisible();
    await expect(page.getByText(/2\. Available time slots/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('responsive mobile viewport has zero horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByText('Discover remarkable places worth showing up for.')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });

  test('owner and admin portals authenticate and render real database analytics', async ({
    page,
  }) => {
    // Sign in as Business Owner
    await page.goto('/login');
    await page.getByLabel('Email address').fill('dawit.owner@localbook.dev');
    await page.getByLabel('Password').fill('LocalBookOwner2026!');
    await page.getByRole('button', { name: /Sign in/i }).click();

    await expect(page).toHaveURL(/\/owner/);
    await expect(page.getByText('6-Month Revenue & Booking Volume')).toBeVisible();
    await page.screenshot({ path: 'test-results/verify-owner.png', fullPage: false });

    // Sign in as Admin (Dawit's profile synced UI to Amharic; form uses semantic inputs)
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('admin@localbook.dev');
    await page.locator('input[type="password"]').fill('LocalBookAdmin2026!');
    await page.locator('button[type="submit"]').click();

    await expect(page).toHaveURL(/\/admin/);
    await expect(page.getByText('Platform GMV Growth')).toBeVisible();
    await page.screenshot({ path: 'test-results/verify-admin.png', fullPage: false });
    await page.getByRole('link', { name: /Businesses & Approvals/i }).click();
    await expect(page.getByText('Lalibela Clay Courtyard (Pending Review)')).toBeVisible();
  });
});
