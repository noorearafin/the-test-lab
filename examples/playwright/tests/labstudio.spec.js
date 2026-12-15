const { test, expect } = require('@playwright/test');

// LabStudio is a demo video editing and live streaming app in /apps/studio.
// Clips expose data-start, data-duration, data-in and data-out (in seconds),
// so timeline tests check numbers instead of pixels.
const EMAIL = { maya: 'maya@studio.test', leo: 'leo@studio.test', nora: 'nora@studio.test' };
const PX_PER_SECOND = 24; // the default zoom

async function signIn(page, who) {
  await page.getByTestId('login-email').fill(EMAIL[who]);
  await page.getByTestId('login-password').fill('Studio@123');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL(/#library/);
}

async function openTeaser(page) {
  await signIn(page, 'maya');
  await page.getByTestId('project-open').first().click();
  await expect(page.getByTestId('editor-project-name')).toHaveText('Product launch teaser');
}

// Install the fake clock, then reload so the app's timers are created on it.
// Timers made before install() keep running on the real clock.
async function useFakeClock(page) {
  await page.clock.install();
  await page.reload();
}

const clip = (page, name) => page.getByTestId('clip').filter({ hasText: name });

// Drag horizontally with the mouse, starting from the centre of a locator
async function dragBy(page, locator, dx) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y, { steps: 6 });
  await page.mouse.up();
}

test.describe('LabStudio', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/apps/studio/index.html');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
  });

  test('plans: Pro and Free accounts get different limits', async ({ page }) => {
    await signIn(page, 'maya');
    await expect(page.getByTestId('header-plan')).toHaveText('Pro');
    await page.getByTestId('logout').click();

    await signIn(page, 'leo');
    await expect(page.getByTestId('header-plan')).toHaveText('Free');
    await page.getByTestId('lab-file-huge').click();
    await expect(page.getByTestId('upload-error')).toContainText('limited to 500 MB');
    await page.getByTestId('lab-file-pdf').click();
    await expect(page.getByTestId('upload-error')).toContainText("isn't supported");

    // Free can't export 4K
    await page.getByTestId('nav-exports').click();
    await expect(page.locator('[data-testid=export-res] option[value="4K"]')).toBeDisabled();
  });

  test('upload: waits for the upload to finish, then the file is in the library', async ({ page }) => {
    await signIn(page, 'maya');
    await page.getByTestId('upload-input').setInputFiles({
      name: 'my-clip.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(2048),
    });
    await expect(page.getByTestId('upload-row').last()).toHaveAttribute('data-status', 'done');
    await expect(page.getByTestId('asset-name').filter({ hasText: 'my-clip.mp4' })).toBeVisible();
  });

  test('editor: dragging a clip snaps to 0.5 s and overlaps are refused', async ({ page }) => {
    await openTeaser(page);
    const text = clip(page, 'Launching soon');
    await expect(text).toHaveAttribute('data-start', '2');

    // 1.3 s to the right lands on the 0.5 s grid: 3.5
    await dragBy(page, text, PX_PER_SECOND * 1.3);
    await expect(text).toHaveAttribute('data-start', '3.5');

    // Moving intro 3 s right would overlap interview, so it goes back
    const intro = clip(page, 'intro.mp4');
    await dragBy(page, intro, PX_PER_SECOND * 3);
    await expect(intro).toHaveAttribute('data-start', '0');
  });

  test('editor: trim with the edge handle, then undo and redo', async ({ page }) => {
    await openTeaser(page);
    const interview = clip(page, 'interview.mp4');
    await expect(interview).toHaveAttribute('data-duration', '20');

    // Drag the right edge 4 s to the left
    await dragBy(page, interview.getByTestId('trim-end-handle'), -PX_PER_SECOND * 4);
    await expect(interview).toHaveAttribute('data-duration', '16');
    await expect(interview).toHaveAttribute('data-out', '26');

    // Can't trim past the end of the 42 s source
    await dragBy(page, interview.getByTestId('trim-end-handle'), PX_PER_SECOND * 40);
    await expect(interview).toHaveAttribute('data-out', '42');

    await page.keyboard.press('Control+z');
    await expect(interview).toHaveAttribute('data-out', '26');
    await page.keyboard.press('Control+Shift+z');
    await expect(interview).toHaveAttribute('data-out', '42');
  });

  test('editor: split keeps the total length, ripple delete closes the gap', async ({ page }) => {
    await openTeaser(page);
    await page.getByTestId('scrubber').fill('18');
    await clip(page, 'interview.mp4').click();
    await page.keyboard.press('s');

    const parts = clip(page, 'interview.mp4');
    await expect(parts).toHaveCount(2);
    const lengths = await parts.evaluateAll(els => els.map(e => Number(e.dataset.duration)));
    expect(lengths[0] + lengths[1]).toBe(20);

    // Ripple delete the first part: the second part moves left by its length
    await parts.first().click();
    await page.getByTestId('clip-ripple-delete').click();
    await expect(clip(page, 'interview.mp4')).toHaveCount(1);
    await expect(clip(page, 'interview.mp4')).toHaveAttribute('data-start', '8');
    await expect(page.getByTestId('project-duration')).toHaveText('00:00:28:00');
  });

  test('editor: trim validation and locked tracks', async ({ page }) => {
    await openTeaser(page);
    await clip(page, 'intro.mp4').click();
    await page.getByTestId('clip-in').fill('5');
    await page.getByTestId('clip-out').fill('2');
    await page.getByTestId('clip-apply').click();
    await expect(page.getByTestId('clip-error')).toHaveText('Out must be at least 0.5 s after In.');
    await expect(clip(page, 'intro.mp4')).toHaveAttribute('data-duration', '8');

    // A locked track ignores drags and keys
    await page.getByTestId('track-v-lock').click();
    await dragBy(page, clip(page, 'intro.mp4'), PX_PER_SECOND * 2);
    await page.keyboard.press('Delete');
    await expect(clip(page, 'intro.mp4')).toHaveAttribute('data-start', '0');
    await expect(page.getByTestId('clip-apply')).toBeDisabled();
  });

  test('exports: the size estimate follows the formula', async ({ page }) => {
    await openTeaser(page);
    await page.getByTestId('editor-export').click();
    // 1080p is 8 Mbps; 28 s project; MB = Mbps × fps factor × format factor × seconds ÷ 8
    await expect(page.getByTestId('export-estimate')).toHaveText('28.0 MB');
    await page.getByTestId('export-fps').selectOption('60');
    await expect(page.getByTestId('export-estimate')).toHaveText('42.0 MB');
    await page.getByTestId('export-format').selectOption('webm');
    await expect(page.getByTestId('export-estimate')).toHaveText('33.6 MB');
  });

  test('exports: render finishes and downloads with the right name', async ({ page }) => {
    await useFakeClock(page);
    await openTeaser(page);
    await page.getByTestId('editor-export').click();
    await page.getByTestId('export-start').click();
    const job = page.getByTestId('job').first();
    await expect(job).toHaveAttribute('data-status', 'rendering');
    await page.clock.fastForward(9000);
    await expect(job).toHaveAttribute('data-status', 'done');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('job-download').first().click(),
    ]);
    expect(download.suggestedFilename()).toBe('product-launch-teaser-1080p.mp4');
  });

  test('live: go live, the timer counts, ending shows a summary', async ({ page }) => {
    await useFakeClock(page);
    await signIn(page, 'maya');
    await page.getByTestId('nav-live').click();

    await page.getByTestId('live-go').click();
    await expect(page.getByTestId('live-error')).toContainText('Add a title');
    await page.getByTestId('live-title').fill('Friday Q&A');
    await page.getByTestId('live-go').click();
    await expect(page.getByTestId('live-error')).toContainText('Start your streaming app');

    await page.getByTestId('lab-encoder-start').click();
    await page.clock.fastForward(2500);
    await expect(page.getByTestId('live-badge')).toHaveText('PREVIEW');
    await page.getByTestId('live-go').click();
    await expect(page.getByTestId('live-badge')).toHaveText('LIVE');

    await page.clock.fastForward('01:00');
    await expect(page.getByTestId('live-timer')).toHaveText(/^00:01:0\d$/);

    await page.getByTestId('live-end').click();
    await page.getByTestId('confirm-ok').click();
    await expect(page.getByTestId('summary-reason')).toHaveText('You ended the stream');
  });

  test('live: blocked words are hidden whatever the capitals', async ({ page }) => {
    await useFakeClock(page);
    await signIn(page, 'maya');
    await page.getByTestId('nav-live').click();
    await page.getByTestId('live-title').fill('Chat test');
    await page.getByTestId('lab-encoder-start').click();
    await page.clock.fastForward(2500);
    await expect(page.getByTestId('live-badge')).toHaveText('PREVIEW');
    await page.getByTestId('live-go').click();
    await expect(page.getByTestId('live-badge')).toHaveText('LIVE');

    // A chat message arrives every 3 s. The 3rd says "...SPAM" and the 6th "...Scam...".
    // fastForward fires due timers once, so step 3 s at a time: one message per step.
    for (let i = 0; i < 10; i++) await page.clock.fastForward(3000);
    await expect(page.getByTestId('chat-msg')).toHaveCount(10);
    const hidden = page.locator('[data-testid=chat-msg][data-removed=true]');
    await expect(hidden).toHaveCount(2);
  });

  test('live: a new channel unlocks 24 hours after turning it on', async ({ page }) => {
    await useFakeClock(page);
    await signIn(page, 'nora');
    await page.getByTestId('nav-live').click();
    await page.getByTestId('live-enable').click();
    await expect(page.getByTestId('live-wait')).toHaveText('24 h 0 min');

    await page.clock.setSystemTime(Date.now() + 24 * 60 * 60 * 1000 + 60000);
    await page.clock.runFor(500);
    await expect(page.getByTestId('live-stage')).toBeVisible();
  });

  test('bug hunt: turning it on plants the 60 fps bug', async ({ page }) => {
    await page.getByTestId('lab-bug-hunt').click();
    await openTeaser(page);
    await page.getByTestId('editor-export').click();
    await page.getByTestId('export-fps').selectOption('60');
    // With the bug, 60 fps no longer changes the size
    await expect(page.getByTestId('export-estimate')).toHaveText('28.0 MB');
  });
});
