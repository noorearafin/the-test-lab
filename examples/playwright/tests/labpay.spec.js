const { test, expect } = require('@playwright/test');

// LabPay is a demo fintech wallet in /apps/pay.
// Money tests should check exact amounts, so we read balances as cents.
const ACCOUNTS = {
  nadia: { phone: '555 0101', pin: '246810' }, // verified, Tier 2
  omar: { phone: '555 0102', pin: '135790' },  // not verified, Tier 1
  lena: { phone: '555 0103', pin: '112233' }   // identity check rejected
};

async function signIn(page, who) {
  await page.getByTestId('login-phone').fill(ACCOUNTS[who].phone);
  await page.getByTestId('login-pin').fill(ACCOUNTS[who].pin);
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('balance-usd')).toBeVisible();
}

const toCents = s => Math.round(parseFloat(s.replace(/[^0-9.]/g, '')) * 100);
const usdBalance = async page => toCents(await page.getByTestId('balance-usd').innerText());

async function sendTo(page, contact, amount) {
  await page.getByTestId('nav-send').click();
  await page.getByTestId(`send-contact-${contact}`).click();
  await page.getByTestId('send-amount').fill(amount);
  await page.getByTestId('send-continue').click();
  await page.getByTestId('send-confirm').click();
  await page.getByTestId('pin-input').fill(ACCOUNTS.nadia.pin);
}

test.describe('LabPay', () => {
  test.beforeEach(async ({ page }) => {
    // Start every test from the seed data
    await page.goto('/apps/pay/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  // One data-driven test: each account shows its own tier and banner
  for (const [who, tier, banner] of [
    ['nadia', 'Tier 2', null],
    ['omar', 'Tier 1', 'none'],
    ['lena', 'Tier 1', 'rejected']
  ]) {
    test(`${who} sees ${tier}`, async ({ page }) => {
      await signIn(page, who);
      await expect(page.getByTestId('tier-badge')).toContainText(tier);
      if (banner) {
        await expect(page.getByTestId('kyc-banner')).toHaveAttribute('data-state', banner);
      } else {
        await expect(page.getByTestId('kyc-banner')).toHaveCount(0);
      }
    });
  }

  test('a user who is not verified cannot send money', async ({ page }) => {
    await signIn(page, 'omar');
    await page.getByTestId('nav-send').click();
    await expect(page.getByTestId('send-blocked')).toBeVisible();
    await expect(page.getByTestId('send-amount')).toHaveCount(0);
  });

  test('top-up adds the card fee to the total', async ({ page }) => {
    await signIn(page, 'nadia');
    const before = await usdBalance(page);

    await page.getByTestId('nav-topup').click();
    await page.getByTestId('topup-amount').fill('50');
    // 2.9% of $50 is $1.45, plus $0.30
    await expect(page.getByTestId('topup-fee')).toHaveText('$1.75');
    await expect(page.getByTestId('topup-total')).toHaveText('$51.75');

    await page.getByTestId('lab-card-ok').click();
    await page.getByTestId('topup-submit').click();
    await expect(page.getByTestId('topup-result')).toHaveAttribute('data-status', 'completed');

    await page.getByTestId('nav-home').click();
    expect(await usdBalance(page)).toBe(before + 5000);
  });

  test('a declined card adds a failed top-up', async ({ page }) => {
    await signIn(page, 'nadia');
    await page.getByTestId('nav-topup').click();
    await page.getByTestId('topup-amount').fill('20');
    await page.getByTestId('lab-card-declined').click();
    await page.getByTestId('topup-submit').click();
    await expect(page.getByTestId('topup-result')).toHaveAttribute('data-status', 'failed');

    await page.getByTestId('nav-activity').click();
    await page.getByTestId('act-type').selectOption('topup');
    await page.getByTestId('act-status').selectOption('failed');
    await expect(page.getByTestId('tx-row').filter({ hasText: 'Just now' })).toHaveCount(1);
  });

  test('3-D Secure runs inside an iframe', async ({ page }) => {
    await signIn(page, 'nadia');
    await page.getByTestId('nav-topup').click();
    await page.getByTestId('topup-amount').fill('120');
    await page.getByTestId('lab-card-ok').click();
    await page.getByTestId('topup-submit').click();

    // The bank's page is in a frame, so switch into it
    const bank = page.frameLocator('[data-testid=threeds-frame]');
    await bank.getByTestId('threeds-code').fill('0000');
    await bank.getByTestId('threeds-submit').click();
    await expect(bank.getByTestId('threeds-error')).toContainText('2 tries left');

    await bank.getByTestId('threeds-code').fill('1234');
    await bank.getByTestId('threeds-submit').click();
    await expect(page.getByTestId('topup-result')).toHaveAttribute('data-status', 'completed');
  });

  test('double-clicking Pay sends the money once', async ({ page }) => {
    await signIn(page, 'nadia');
    const before = await usdBalance(page);

    await sendTo(page, 'sam', '25');
    await page.getByTestId('pin-confirm').dblclick();
    await expect(page.getByTestId('send-status')).toHaveText('Completed');

    await page.getByTestId('nav-activity').click();
    const newRows = page.getByTestId('tx-row').filter({ hasText: 'Sam Rivera' }).filter({ hasText: 'Just now' });
    await expect(newRows).toHaveCount(1);

    await page.getByTestId('nav-home').click();
    expect(await usdBalance(page)).toBe(before - 2500);
  });

  test('money to a number not on LabPay stays pending and can be cancelled', async ({ page }) => {
    await signIn(page, 'nadia');
    const before = await usdBalance(page);

    await page.getByTestId('nav-send').click();
    await page.getByTestId('send-phone').fill('555 0177');
    await page.getByTestId('send-amount').fill('10');
    await page.getByTestId('send-continue').click();
    await expect(page.getByTestId('review-arrives')).toContainText('claim');
    await page.getByTestId('send-confirm').click();
    await page.getByTestId('pin-input').fill(ACCOUNTS.nadia.pin);
    await page.getByTestId('pin-confirm').click();
    await expect(page.getByTestId('send-status')).toHaveText('Pending');

    await page.getByTestId('nav-activity').click();
    await page.getByTestId('tx-row').filter({ hasText: '555 0177' }).click();
    await page.getByTestId('tx-cancel').click();
    await expect(page.getByTestId('detail-status')).toHaveText('Cancelled');
    await page.getByTestId('detail-close').click();

    await page.getByTestId('nav-home').click();
    expect(await usdBalance(page)).toBe(before);
  });

  test('an expired exchange quote is refused', async ({ page }) => {
    // A fake clock lets us skip the 30-second wait
    await page.clock.install();
    await page.reload();
    await signIn(page, 'nadia');

    await page.getByTestId('nav-exchange').click();
    await page.getByTestId('fx-amount').fill('100');
    await page.getByTestId('fx-get-quote').click();
    await expect(page.getByTestId('fx-quote')).toHaveAttribute('data-expired', 'false');

    await page.clock.fastForward('00:31');
    await expect(page.getByTestId('fx-quote')).toHaveAttribute('data-expired', 'true');
    await page.getByTestId('fx-confirm').click();
    await expect(page.getByTestId('fx-error')).toContainText('expired');
  });

  test('identity check: under 18 is refused, then review ends in Verified', async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await signIn(page, 'omar');
    await page.getByTestId('kyc-start').click();

    // Step 1: a 17-year-old is refused
    const now = new Date(await page.evaluate(() => Date.now()));
    const seventeen = new Date(now);
    seventeen.setFullYear(now.getFullYear() - 17);
    await page.getByTestId('kyc-dob').fill(seventeen.toISOString().slice(0, 10));
    await page.getByTestId('kyc-nat').selectOption('US');
    await page.getByTestId('kyc-next').click();
    await expect(page.getByTestId('kyc-error')).toContainText('18 or older');
    await page.getByTestId('kyc-dob').fill('1990-05-01');
    await page.getByTestId('kyc-next').click();

    // Step 2: postcode rules depend on the country
    await page.getByTestId('kyc-country').selectOption('UK');
    await page.getByTestId('kyc-line1').fill('1 High Street');
    await page.getByTestId('kyc-city').fill('London');
    await page.getByTestId('kyc-postcode').fill('12345');
    await page.getByTestId('kyc-next').click();
    await expect(page.getByTestId('kyc-error')).toContainText('postcode');
    await page.getByTestId('kyc-postcode').fill('SW1A 1AA');
    await page.getByTestId('kyc-next').click();

    // Step 3: upload a document
    await page.getByTestId('kyc-file').setInputFiles({
      name: 'passport.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(1024 * 1024)
    });
    await page.getByTestId('kyc-next').click();

    // Step 4: the liveness check takes about 3 seconds
    await page.getByTestId('kyc-liveness-start').click();
    await page.clock.fastForward('00:04');
    await page.getByTestId('kyc-next').click();

    // Step 5: consent, submit, then the review takes 10 seconds
    await page.getByTestId('kyc-consent').check();
    await page.getByTestId('kyc-submit').click();
    await expect(page.getByTestId('kyc-status')).toHaveText('In review');
    await page.clock.fastForward('00:11');
    await expect(page.getByTestId('kyc-status')).toContainText('Tier 2');
  });
});
