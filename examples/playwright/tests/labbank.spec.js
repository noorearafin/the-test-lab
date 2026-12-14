const { test, expect } = require('@playwright/test');

// LabBank is a demo bank in /apps/bank. Money is shown as "$1,234.56",
// so tests convert it to cents before comparing.
const toCents = text => {
  const n = Math.round(parseFloat(text.replace(/[^0-9.]/g, '')) * 100);
  return /[−-]/.test(text) ? -n : n;
};

async function signIn(page, user = 'alex') {
  await page.getByTestId('login-username').fill(user);
  await page.getByTestId('login-password').fill('Bank@123');
  await page.getByTestId('login-submit').click();
  await page.getByTestId('otp-input').fill('123456');
  await page.getByTestId('otp-submit').click();
  await expect(page).toHaveURL(/#overview/);
}

test.describe('LabBank', () => {
  test.beforeEach(async ({ page }) => {
    // Start every test from the seed data
    await page.goto('/apps/bank/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('signs in with a one-time code', async ({ page }) => {
    await signIn(page);
    await expect(page.getByTestId('header-user')).toHaveText('Alex Morgan');
  });

  test('three wrong passwords lock the account', async ({ page }) => {
    for (const left of ['2 tries left', '1 try left']) {
      await page.getByTestId('login-username').fill('alex');
      await page.getByTestId('login-password').fill('wrong');
      await page.getByTestId('login-submit').click();
      await expect(page.getByTestId('login-error')).toContainText(left);
    }
    await page.getByTestId('login-password').fill('wrong');
    await page.getByTestId('login-submit').click();
    await expect(page.getByTestId('login-error')).toContainText('locked');
  });

  test('an expired code is rejected', async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await page.getByTestId('login-username').fill('alex');
    await page.getByTestId('login-password').fill('Bank@123');
    await page.getByTestId('login-submit').click();
    await page.clock.fastForward('01:01');
    await page.getByTestId('otp-input').fill('123456');
    await page.getByTestId('otp-submit').click();
    await expect(page.getByTestId('otp-error')).toContainText('expired');
  });

  test('available balance is the ledger balance minus holds', async ({ page }) => {
    await signIn(page);
    const available = toCents(await page.getByTestId('account-cur-available').innerText());
    const ledger = toCents(await page.getByTestId('account-cur-ledger').innerText());
    expect(ledger - available).toBe(6000); // the $60.00 fuel hold
  });

  test('a transfer lowers the available balance by exactly the amount', async ({ page }) => {
    await signIn(page);
    const before = toCents(await page.getByTestId('account-cur-available').innerText());

    await page.getByTestId('quick-transfer').click();
    await page.getByTestId('transfer-to').selectOption({ label: 'Anika Rahman' });
    await page.getByTestId('transfer-amount').fill('100');
    await page.getByTestId('transfer-reference').fill('Dinner');
    await page.getByTestId('transfer-continue').click();
    await expect(page.getByTestId('review-total')).toHaveText('$100.00');
    await page.getByTestId('transfer-confirm').click();
    await expect(page.getByTestId('success-status')).toHaveText('Completed');

    await page.getByTestId('nav-overview').click();
    const after = toCents(await page.getByTestId('account-cur-available').innerText());
    expect(before - after).toBe(10000);
  });

  test('statement closing balance adds up', async ({ page }) => {
    await signIn(page);
    await page.getByTestId('nav-statement').click();
    await page.getByTestId('statement-from').fill('2026-11-01');
    await page.getByTestId('statement-to').fill('2026-11-30');

    const amounts = await page.getByTestId('statement-row').locator('td:nth-child(4)').allInnerTexts();
    const total = amounts.map(toCents).reduce((a, b) => a + b, 0);
    const opening = toCents(await page.getByTestId('sum-opening').innerText());
    const closing = toCents(await page.getByTestId('sum-closing').innerText());

    expect(amounts).toHaveLength(9);
    expect(opening + total).toBe(closing);
  });
});
