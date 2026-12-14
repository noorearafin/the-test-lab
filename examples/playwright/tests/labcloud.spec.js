const { test, expect } = require('@playwright/test');

// LabCloud is a demo team workspace in /apps/cloud.
// Most SaaS bugs are permission bugs, so these tests sign in as different roles.
const ACCOUNTS = {
  Owner: 'olivia@acme.test',
  Admin: 'aaron@acme.test',
  Member: 'mia@acme.test',
  Viewer: 'victor@acme.test'
};

async function signInAs(page, role) {
  await page.getByTestId('login-email').fill(ACCOUNTS[role]);
  await page.getByTestId('login-password').fill('Cloud@123');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('home-role')).toHaveText(role);
}

const seats = async page => (await page.getByTestId('seat-summary').innerText()).match(/\d+/g).map(Number);

test.describe('LabCloud', () => {
  test.beforeEach(async ({ page }) => {
    // Start every test from the seed data
    await page.goto('/apps/cloud/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  // One data-driven test: what each role can see
  for (const [role, canInvite, billing] of [
    ['Owner', true, 'edit'],
    ['Admin', true, 'read-only'],
    ['Member', false, 'denied'],
    ['Viewer', false, 'denied']
  ]) {
    test(`${role} sees the right controls`, async ({ page }) => {
      await signInAs(page, role);

      await page.getByTestId('nav-members').click();
      await expect(page.getByTestId('invite-open')).toHaveCount(canInvite ? 1 : 0);

      await page.getByTestId('nav-billing').click();
      if (billing === 'denied') await expect(page.getByTestId('access-denied')).toBeVisible();
      if (billing === 'read-only') await expect(page.getByTestId('billing-readonly')).toBeVisible();
      if (billing === 'edit') await expect(page.getByTestId('plan-save')).toBeVisible();

      await page.getByTestId('nav-projects').click();
      await expect(page.getByTestId('add-task')).toHaveCount(role === 'Viewer' ? 0 : 1);
    });
  }

  test('inviting a member uses a seat, and a full workspace blocks invites', async ({ page }) => {
    await signInAs(page, 'Owner');
    await page.getByTestId('nav-members').click();
    const [usedBefore, total] = await seats(page);

    await page.getByTestId('invite-open').click();
    await page.getByTestId('invite-email').fill('new.hire@acme.test');
    await page.getByTestId('invite-send').click();
    await expect(page.getByTestId('invite-row')).toHaveCount(2);
    const [usedAfter] = await seats(page);
    expect(usedAfter).toBe(usedBefore + 1);
    expect(usedAfter).toBe(total);

    await page.getByTestId('invite-open').click();
    await page.getByTestId('invite-email').fill('one.more@acme.test');
    await page.getByTestId('invite-send').click();
    await expect(page.getByTestId('invite-error')).toContainText('seats are in use');
  });

  test('dragging a task to Done updates the board and the audit log', async ({ page }) => {
    await signInAs(page, 'Owner');
    // Close the guide so all four columns fit on screen; dragTo needs both cards and columns in view
    if (await page.getByTestId('guide-close').isVisible()) await page.getByTestId('guide-close').click();
    await page.getByTestId('nav-projects').click();
    await expect(page.getByTestId('count-done')).toHaveText('2');

    await page.getByTestId('task-t1').dragTo(page.getByTestId('col-done'));
    await expect(page.getByTestId('col-done')).toContainText('Write launch announcement');
    await expect(page.getByTestId('count-done')).toHaveText('3');

    await page.getByTestId('nav-audit').click();
    await expect(page.getByTestId('audit-action').first()).toHaveText('task.moved');
  });

  test('annual billing takes 20% off', async ({ page }) => {
    await signInAs(page, 'Owner');
    await page.getByTestId('nav-billing').click();
    await page.getByTestId('period-annual').click();
    await page.getByTestId('seats-plus').click();
    await page.getByTestId('seats-plus').click();

    // 12 seats × $12 × 12 months, minus 20%
    await expect(page.getByTestId('sum-subtotal')).toHaveText('$1,728.00');
    await expect(page.getByTestId('sum-total')).toHaveText('$1,382.40');
  });

  test('a slow save shows Saving… and then finishes', async ({ page }) => {
    await signInAs(page, 'Owner');
    // The guide starts open on wide screens and closed on narrow ones
    if (await page.getByTestId('guide-tab-accts').isHidden()) await page.getByTestId('lab-guide-toggle').click();
    await page.getByTestId('guide-tab-accts').click();
    await page.getByTestId('lab-net-slow').check();

    await page.getByTestId('nav-settings').click();
    await page.getByTestId('ws-name').fill('Beta Labs');
    await expect(page.getByTestId('ws-url')).toHaveText('labcloud.app/beta-labs');
    await page.getByTestId('ws-save').click();
    await expect(page.getByTestId('ws-save')).toHaveText('Saving…');
    // No fixed sleep: wait for the result instead
    await expect(page.getByTestId('ws-label')).toHaveText('Beta Labs');
  });

  test('deleting the workspace needs the exact name', async ({ page }) => {
    await signInAs(page, 'Owner');
    await page.getByTestId('nav-settings').click();
    await page.getByTestId('delete-workspace').click();
    await page.getByTestId('delete-confirm-name').fill('acme inc');
    await expect(page.getByTestId('delete-confirm')).toBeDisabled();
    await page.getByTestId('delete-confirm-name').fill('Acme Inc');
    await expect(page.getByTestId('delete-confirm')).toBeEnabled();
  });
});
