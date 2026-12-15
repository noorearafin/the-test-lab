const { test, expect } = require('@playwright/test');
const fs = require('fs');

// LabTax is a demo tax e-filing portal in /apps/tax.
// Tax tests should work out the expected numbers from the rules, then compare.
const TIN = { amina: '123-456-789', daniel: '234-567-890', grace: '345-678-901' };

async function signIn(page, who) {
  await page.getByTestId('login-tin').fill(TIN[who]);
  await page.getByTestId('login-password').fill('Tax@123');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/#dashboard/);
}

// Click "Save and continue" and wait for the next step to show
async function nextStep(page, title) {
  await page.getByTestId('return-next').click();
  await expect(page.getByTestId('step-title')).toHaveText(title);
}

const toCents = s => Math.round(parseFloat(s.replace(/[^0-9.]/g, '')) * 100);

test.describe('LabTax', () => {
  test.beforeEach(async ({ page }) => {
    // Start every test from the seed data
    await page.goto('/apps/tax/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  // One data-driven test: each account starts in a different state
  for (const [who, status] of [['amina', 'Not started'], ['daniel', 'Draft'], ['grace', 'Assessed']]) {
    test(`${who}'s return is ${status}`, async ({ page }) => {
      await signIn(page, who);
      await expect(page.getByTestId('dash-return-status')).toHaveText(status);
    });
  }

  test('register checks each password rule and refuses a taken TIN', async ({ page }) => {
    await page.getByTestId('register-link').click();
    await page.getByTestId('reg-password').fill('aA1');
    await expect(page.getByTestId('pw-rule-up')).toHaveClass(/ok/);
    await expect(page.getByTestId('pw-rule-len')).not.toHaveClass(/ok/);
    await page.getByTestId('reg-password').fill('Abcdef1@');
    for (const rule of ['len', 'up', 'num', 'sym']) {
      await expect(page.getByTestId(`pw-rule-${rule}`)).toHaveClass(/ok/);
    }

    await page.getByTestId('reg-name').fill('Test User');
    await page.getByTestId('reg-tin').fill('123456789');
    await page.getByTestId('reg-dob').fill('1990-01-01');
    await page.getByTestId('reg-email').fill('test@mail.test');
    await page.getByTestId('reg-confirm').fill('Abcdef1@');
    await page.getByTestId('reg-submit').click();
    await expect(page.getByTestId('reg-error')).toContainText('already registered');
  });

  test('Amina files her return and owes $1,080', async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await signIn(page, 'amina');
    await page.getByTestId('dash-start').click();
    await page.getByTestId('return-start').click();
    await nextStep(page, 'Income');

    await page.getByTestId('employer').fill('Lakeside Foods');
    await page.getByTestId('salary').fill('68,000');
    await page.getByTestId('withheld').fill('5200');
    await page.getByTestId('interest').fill('400');
    await nextStep(page, 'Deductions');
    await nextStep(page, 'Review');

    // $68,400 income − $12,000 standard deduction = $56,400 taxable
    // 0% of $10,000 + 10% of $30,000 + 20% of $16,400 = $6,280 tax
    await expect(page.getByTestId('calc-taxable')).toHaveText('$56,400.00');
    await expect(page.getByTestId('calc-tax')).toHaveText('$6,280.00');
    await expect(page.getByTestId('calc-result')).toHaveAttribute('data-kind', 'owe');
    await expect(page.getByTestId('calc-balance')).toHaveText('$1,080.00');
    await nextStep(page, 'Declare');

    await page.getByTestId('declare').check();
    await page.getByTestId('signature').fill('Amina Rahman');
    await page.getByTestId('return-submit').click();
    await expect(page.getByTestId('return-status')).toHaveText('Submitted');

    // Assessment takes 10 seconds
    await page.clock.fastForward('00:11');
    await expect(page.getByTestId('return-status')).toHaveText('Assessed');
    await page.getByTestId('nav-payments').click();
    await expect(page.getByTestId('due-remaining')).toHaveText('$1,080.00');
  });

  test('each tax band is taxed at its own rate (joint filer)', async ({ page }) => {
    await signIn(page, 'daniel');
    await page.getByTestId('dash-continue').click();
    await nextStep(page, 'Deductions');
    await nextStep(page, 'Review');

    for (const row of await page.getByTestId('slab-row').all()) {
      const rate = Number(await row.getAttribute('data-rate'));
      const inBand = toCents(await row.getByTestId('slab-amount').innerText());
      const tax = toCents(await row.getByTestId('slab-tax').innerText());
      expect(tax).toBe(Math.round(inBand * rate / 100));
    }
    // $64,500 − $24,000 = $40,500 taxable; 10% of $20,500 = $2,050; minus $500 credit
    await expect(page.getByTestId('calc-balance')).toHaveText('$1,550.00');
  });

  test('removing a freelance row removes that row', async ({ page }) => {
    await signIn(page, 'daniel');
    await page.getByTestId('dash-continue').click();
    await page.getByTestId('free-add').click();
    await page.getByTestId('free-client').last().fill('Gamma Co');
    await page.getByTestId('free-amount').last().fill('500');

    // Rows: Northwind Ltd, Blue Owl Studio, Gamma Co. Remove the middle one.
    await page.getByTestId('free-remove').nth(1).click();
    await expect(page.getByTestId('free-client')).toHaveCount(2);
    const clients = await page.getByTestId('free-client').evaluateAll(els => els.map(e => e.value));
    expect(clients).toEqual(['Northwind Ltd', 'Gamma Co']);
  });

  test('the draft keeps your answers after a reload', async ({ page }) => {
    await signIn(page, 'daniel');
    await page.getByTestId('dash-continue').click();
    await nextStep(page, 'Deductions');
    await page.getByTestId('ded-itemised').check();
    await page.getByTestId('donations').fill('1,200');
    await expect(page.getByTestId('draft-status')).toContainText('Draft saved');

    await page.reload();
    await expect(page.getByTestId('step-title')).toHaveText('Deductions');
    await expect(page.getByTestId('ded-itemised')).toBeChecked();
    await expect(page.getByTestId('donations')).toHaveValue('1,200');
  });

  test('pension is capped at 10% of income', async ({ page }) => {
    await signIn(page, 'daniel');
    await page.getByTestId('dash-continue').click();
    await nextStep(page, 'Deductions');
    await page.getByTestId('ded-itemised').check();
    await page.getByTestId('pension').fill('20000');
    await nextStep(page, 'Review');
    // 10% of $64,500 income
    await expect(page.getByTestId('calc-deduction')).toHaveText('−$6,450.00');
  });

  test('pay part of a balance and download the receipt', async ({ page }) => {
    await signIn(page, 'daniel');
    await page.getByTestId('nav-payments').click();
    await page.getByTestId('pay-open').click();
    await page.getByTestId('pay-amount').fill('100');
    await page.getByTestId('lab-card-ok').click();
    await page.getByTestId('pay-submit').click();
    await expect(page.getByTestId('due-remaining')).toHaveText('$250.00');

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('receipt-download').first().click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^LabTax-RCPT-\d+\.pdf$/);
    const text = fs.readFileSync(await download.path(), 'latin1');
    expect(text.startsWith('%PDF')).toBe(true);
    expect(text).toContain('Amount: $100.00');
  });

  test('a bad routing number is refused, then the refund is paid', async ({ page }) => {
    await page.clock.install();
    await page.reload();
    await signIn(page, 'grace');
    await expect(page.getByTestId('dash-refund-status')).toContainText('On hold');
    await page.getByTestId('nav-profile').click();

    await page.getByTestId('bank-routing').fill('011000016');
    await page.getByTestId('bank-account').fill('000123456789');
    await page.getByTestId('bank-save').click();
    await expect(page.getByTestId('bank-error')).toContainText("isn't valid");

    await page.getByTestId('bank-routing').fill('011000015');
    await page.getByTestId('bank-save').click();
    await expect(page.getByTestId('bank-saved')).toBeVisible();

    await page.getByTestId('nav-dashboard').click();
    await expect(page.getByTestId('dash-refund-status')).toHaveText('Processing');
    await page.clock.fastForward('00:11');
    await expect(page.getByTestId('dash-refund-status')).toHaveText('Paid');
  });

  test('filing after the deadline adds a $100 late fee', async ({ page }) => {
    await page.clock.install();
    await page.reload();
    // The deadline is 45 days after the data was reset. Jump 46 days ahead.
    await page.clock.setSystemTime(Date.now() + 46 * 24 * 60 * 60 * 1000);
    await page.reload();
    await signIn(page, 'daniel');
    await expect(page.getByTestId('deadline-banner')).toHaveAttribute('data-state', 'late');

    await page.getByTestId('dash-continue').click();
    await nextStep(page, 'Deductions');
    await nextStep(page, 'Review');
    await expect(page.getByTestId('calc-late-fee')).toHaveText('$100.00');
    await expect(page.getByTestId('calc-balance')).toHaveText('$1,650.00');
  });
});
