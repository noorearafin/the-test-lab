const { test, expect } = require('@playwright/test');
const fs = require('fs');

// LabMart is a demo online shop in /apps/mart.
// Product cards carry data-price in cents, so tests compare numbers, not text.
const EMAIL = { ava: 'ava@mart.test', ben: 'ben@mart.test', cara: 'cara@mart.test' };
const APP = '/apps/mart/index.html';

async function signIn(page, who) {
  await page.goto(APP + '#login');
  await page.getByTestId('login-email').fill(EMAIL[who]);
  await page.getByTestId('login-password').fill('Mart@123');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('logout')).toBeAttached();
}

// Install the fake clock, then reload so the app's timers are created on it.
async function useFakeClock(page, time) {
  await page.clock.install(time ? { time } : undefined);
  await page.reload();
}

const cents = s => Math.round(parseFloat(s.replace(/[^0-9.]/g, '')) * 100);

// Go through checkout with Ava's saved address and card, up to the review step
async function checkoutToReview(page, shipping = 'standard') {
  await page.goto(APP + '#checkout');
  await page.getByTestId('ck-continue').click(); // saved address
  await page.getByTestId('ship-' + shipping).check();
  await page.getByTestId('ck-continue').click();
  await page.getByTestId('ck-continue').click(); // saved card
  await expect(page.getByTestId('place-order')).toBeVisible();
}

test.describe('LabMart', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(APP);
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('shop: search ignores capitals and matches categories', async ({ page }) => {
    await page.getByTestId('search').fill('MUG');
    await page.getByTestId('search').press('Enter');
    await expect(page.getByTestId('result-count')).toHaveText('Showing 1–2 of 2 products for “MUG”');

    await page.getByTestId('search').fill('home');
    await page.getByTestId('search').press('Enter');
    await expect(page.getByTestId('product-card')).toHaveCount(6);
  });

  test('shop: sorting by price, opened from the URL', async ({ page }) => {
    await page.goto(APP + '#shop?sort=price-asc');
    await expect(page.getByTestId('result-count')).toHaveText('Showing 1–8 of 24 products');
    const prices = await page.getByTestId('product-card').evaluateAll(cards => cards.map(c => Number(c.dataset.price)));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    await page.getByTestId('page-2').click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId('result-count')).toHaveText('Showing 9–16 of 24 products');
  });

  test('product: a size is required and quantity stops at the stock', async ({ page }) => {
    await page.goto(APP + '#product/p1');
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('pd-error')).toHaveText('Choose a size.');
    await expect(page.getByTestId('size-M')).toBeDisabled(); // sold out in M

    await page.goto(APP + '#product/p15');
    await expect(page.getByTestId('pd-stock')).toHaveText('Only 3 left');
    await page.getByTestId('qty-plus').click();
    await page.getByTestId('qty-plus').click();
    await expect(page.getByTestId('qty')).toHaveValue('3');
    await expect(page.getByTestId('qty-plus')).toBeDisabled();
  });

  test('cart: a guest cart joins the account cart on sign-in', async ({ page }) => {
    await page.goto(APP + '#product/p9');
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('cart-count')).toHaveText('1');

    await page.getByTestId('header-cart').click();
    await page.getByTestId('checkout').click();
    await expect(page).toHaveURL(/#login\?next=checkout/);
    await page.getByTestId('fill-ava').click();
    await page.getByTestId('login-submit').click();
    await expect(page).toHaveURL(/#checkout$/);

    // Ava already had 2 mugs: now 3
    await page.goto(APP + '#cart');
    const mug = page.locator('[data-testid=cart-line][data-id=p9]');
    await expect(mug.getByTestId('line-qty')).toHaveValue('3');
  });

  test('cart: total = subtotal − discount + shipping + tax on the discounted amount', async ({ page }) => {
    await signIn(page, 'ava');
    await page.goto(APP + '#cart');
    await page.getByTestId('coupon-input').fill('save10');
    await page.getByTestId('coupon-apply').click();
    await expect(page.getByTestId('coupon-applied')).toBeVisible();

    const sub = cents(await page.getByTestId('sum-subtotal').innerText());
    const disc = Math.round(sub * 0.10);
    const tax = Math.round((sub - disc) * 0.0825);
    const shipping = sub - disc >= 7500 ? 0 : 599;
    expect(cents(await page.getByTestId('sum-discount').innerText())).toBe(disc);
    expect(cents(await page.getByTestId('sum-tax').innerText())).toBe(tax);
    expect(cents(await page.getByTestId('sum-total').innerText())).toBe(sub - disc + shipping + tax);
  });

  test('cart: promo code rules', async ({ page }) => {
    await signIn(page, 'ava');
    await page.goto(APP + '#cart');
    const tryCode = async code => {
      await page.getByTestId('coupon-input').fill(code);
      await page.getByTestId('coupon-apply').click();
    };
    await tryCode('SPRING5');
    await expect(page.getByTestId('coupon-error')).toHaveText('This code expired on Mar 31.');
    await tryCode('WELCOME15');
    await expect(page.getByTestId('coupon-error')).toHaveText('This code is for your first order only.');

    // Cara: one $14 mug is under the $50 minimum for SAVE10
    await page.getByTestId('logout').click();
    await signIn(page, 'cara');
    await page.goto(APP + '#product/p9');
    await page.getByTestId('add-to-cart').click();
    await page.goto(APP + '#cart');
    await tryCode('SAVE10');
    await expect(page.getByTestId('coupon-error')).toContainText('Spend $50.00 or more');
  });

  test('cart: remove and undo; a sold-out item blocks checkout', async ({ page }) => {
    await signIn(page, 'ava');
    await page.goto(APP + '#cart');
    const lines = page.getByTestId('cart-line');
    await expect(lines).toHaveCount(2);
    await lines.first().getByTestId('line-remove').click();
    await expect(lines).toHaveCount(1);
    await page.getByTestId('toast-action').click();
    await expect(lines).toHaveCount(2);
    await expect(lines.first()).toHaveAttribute('data-id', 'p9');

    // The lab sells out the earbuds that are in Ava's cart
    await page.getByTestId('guide-tab-accts').click();
    await page.getByTestId('lab-sell-out').click();
    await expect(page.getByTestId('line-issue')).toContainText('Sold out');
    await expect(page.getByTestId('checkout-blocked')).toBeVisible();
  });

  test('checkout: declined card, then one order however many clicks', async ({ page }) => {
    await signIn(page, 'ava');
    await page.goto(APP + '#orders');
    const before = await page.getByTestId('order-row').count();

    await page.goto(APP + '#checkout');
    await page.getByTestId('ck-continue').click();
    await page.getByTestId('ck-continue').click();
    await page.getByTestId('ck-card-new').check();
    await page.getByTestId('lab-card-declined').click();
    await page.getByTestId('ck-continue').click();
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('ck-error').last()).toHaveText('Your card was declined. Try another card.');

    await page.getByTestId('ck-edit-3').click();
    await page.getByTestId('ck-card-cd1').check();
    await page.getByTestId('ck-continue').click();
    await page.getByTestId('place-order').dblclick();
    await expect(page.getByTestId('od-status')).toHaveText('Placed');

    await page.goto(APP + '#orders');
    await expect(page.getByTestId('order-row')).toHaveCount(before + 1);
  });

  test('checkout: delivery dates skip the weekend', async ({ page }) => {
    // Friday 3 pm: too late for today, so it leaves on Monday
    await useFakeClock(page, new Date('2027-01-15T15:00:00'));
    await signIn(page, 'ava');
    await page.goto(APP + '#checkout');
    await page.getByTestId('ck-continue').click();
    await expect(page.getByTestId('eta-standard')).toHaveText('Mon, Jan 25');
    await expect(page.getByTestId('eta-express')).toHaveText('Wed, Jan 20');
  });

  test('orders: statuses follow the clock; cancel goes once shipped', async ({ page }) => {
    await useFakeClock(page);
    await signIn(page, 'ava');
    await checkoutToReview(page);
    await page.getByTestId('place-order').click();
    await expect(page.getByTestId('od-status')).toHaveText('Placed');
    await expect(page.getByTestId('order-cancel')).toBeVisible();

    await page.clock.fastForward('01:10');
    await expect(page.getByTestId('od-status')).toHaveText('Packed');
    await page.clock.fastForward('02:00');
    await expect(page.getByTestId('od-status')).toHaveText('Shipped');
    await expect(page.getByTestId('order-cancel')).toHaveCount(0);
  });

  test('orders: return part of an order and check the refund', async ({ page }) => {
    await useFakeClock(page);
    await signIn(page, 'ava');
    await page.goto(APP + '#orders/LM-104812');
    await page.getByTestId('order-return').click();
    // 2 mugs at $14.00, no discount, plus 8.25% tax = $30.31
    await page.getByTestId('return-item').first().check();
    await expect(page.getByTestId('return-refund')).toHaveText('Refund: $30.31');
    await page.getByTestId('return-reason').selectOption("Doesn't fit");
    await page.getByTestId('return-submit').click();
    await expect(page.getByTestId('od-return')).toContainText('Return requested');

    await page.clock.fastForward('01:05');
    await expect(page.getByTestId('od-return')).toContainText('$30.31 refunded');
  });

  test('orders: the invoice PDF has the right name and total', async ({ page }) => {
    await signIn(page, 'ava');
    await page.goto(APP + '#orders/LM-104812');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('order-invoice').click(),
    ]);
    expect(download.suggestedFilename()).toBe('LabMart-invoice-LM-104812.pdf');
    const pdf = fs.readFileSync(await download.path(), 'latin1');
    expect(pdf.startsWith('%PDF')).toBe(true);
    expect(pdf).toContain('Total: $108.25');
  });

  test('bug hunt: price sorting breaks when bugs are on', async ({ page }) => {
    await page.getByTestId('lab-bug-hunt').click();
    await page.goto(APP + '#shop?sort=price-asc');
    await expect(page.getByTestId('product-price').first()).toHaveText('$109.00');
  });
});
