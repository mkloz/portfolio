import { expect, test } from '@playwright/test';

import { loaded } from '../support';

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  reducedMotion: 'reduce'
});

test('mobile Classic home and project routes', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const home = await page.goto('/');
  expect(home?.ok()).toBe(true);
  await expect(page.getByRole('heading', { name: 'Mykhailo Kloz', level: 1 })).toBeVisible();
  await loaded(page);
  await expect(page.getByTestId('cinematic-switch')).toHaveCount(0);
  await page.screenshot({ path: testInfo.outputPath('classic-390x844.png') });

  const project = await page.goto('/projects/findafew');
  expect(project?.ok()).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);
  expect(errors).toEqual([]);
});

test('mobile build stages, project selection and skill evidence', async ({ page }) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: /^Projects/ })
    .first()
    .click();
  const findafew = page.getByRole('button', { name: 'Findafew', exact: true });
  await findafew.click();
  await expect(findafew).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('button', { name: 'UEvent', exact: true }).click();
  await expect(page.locator('#mobile-project-panel-uevent')).toBeInViewport();
  const lab = page.locator('#lab');
  const stages = lab.getByRole('list', { name: 'Build stages' });
  await expect(stages.getByRole('heading')).toHaveText([/Data/, /Backend/, /Interface/, /Deployment/]);
  await expect(stages.getByRole('listitem')).toHaveText([/PostgreSQL/, /NestJS/, /React/, /GitHub Actions/]);
  const height = await stages.evaluate((el) => el.getBoundingClientRect().height);
  const data = stages.getByRole('button', { name: 'Data', exact: true });
  await data.tap();
  await expect(data).toHaveAttribute('aria-expanded', 'true');
  await expect(stages.getByText(/Each GroupMember/)).toBeVisible();
  const backend = stages.getByRole('button', { name: 'Backend' });
  await backend.press('Enter');
  await expect(data).toHaveAttribute('aria-expanded', 'false');
  await expect(stages.getByText(/Six people make 15 pairs/)).toBeVisible();
  await backend.press('Space');
  await expect(stages.getByText(/Six people make 15 pairs/)).toBeHidden();
  for (const name of ['Interface', 'Deployment']) {
    const button = stages.getByRole('button', { name });
    await button.tap();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(await stages.evaluate((el) => el.getBoundingClientRect().height)).toBeCloseTo(height, 1);
  }
  await expect(lab.getByRole('link', { name: 'How I built Findafew' })).toHaveAttribute('href', '/projects/findafew');
  expect(await stages.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const skills = page.locator('#skills');
  await skills.getByRole('button', { name: 'Konva' }).click();
  await expect(skills.getByRole('link')).toHaveAttribute('href', '/projects/webster');
});

for (const [path, section] of [
  ['/', '#skills'],
  ['/projects/uevent', '#tech-stack']
]) {
  test(`${section} keeps the previous artwork while a tab loads and ignores late responses`, async ({ page }) => {
    let release!: () => void;
    const blocked = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/editorial/*system-database*.webp', async (route) => {
      await blocked;
      await route.continue();
    });
    const pending = page.waitForRequest(/system-database.*\.webp/);
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    const panel = page.locator(section);
    await panel.scrollIntoViewIfNeeded();
    const image = (name: string) => panel.locator(`[role="tabpanel"] img[src*="system-${name}"]`).first();
    const loaded = (name: string) => image(name).evaluate((img: HTMLImageElement) => img.naturalWidth > 0);
    try {
      await expect.poll(() => loaded('frontend')).toBe(true);
      // On a phone a picture is fetched when its tab is opened.
      await expect(image('database')).toHaveCount(0);
      await panel.getByRole('tab', { name: 'Database' }).click();
      await pending;
      await expect(panel.getByRole('heading', { name: 'Database' })).toBeVisible();
      await expect(image('frontend')).toHaveCSS('opacity', '1');
      await panel.getByRole('tab', { name: 'Backend' }).click();
      await expect(image('backend')).toHaveCSS('opacity', '1');
    } finally {
      release();
    }
    await expect(image('backend')).toHaveCSS('opacity', '1');
    await panel.getByRole('tab', { name: 'Database' }).click();
    await expect(image('database')).toHaveCSS('opacity', '1');
  });
}

test('recordings load on request and return focus after switching devices', async ({ page }) => {
  const requests: string[] = [];
  await page.route('**/*.mp4', (route) => {
    requests.push(route.request().url());
    return route.fulfill({ status: 404, body: '' });
  });
  await page.goto('/projects/uevent');
  const strip = page.locator('#demo');
  const start = strip.getByRole('button', { name: /Play recording, tablet/i });
  await expect(strip.getByRole('button')).toHaveCount(3);
  expect(requests).toHaveLength(0);
  await start.press('Enter');
  const player = page.getByRole('dialog', { name: /UEvent screen recordings/i });
  await expect(player.getByRole('alert')).toContainText("The recording didn't load");
  expect(requests.at(-1)).toContain('uevent-tablet-demo.mp4');
  await player.getByRole('button', { name: /^Mobile$/i }).click();
  await expect.poll(() => requests.at(-1)).toContain('uevent-mobile-demo.mp4');
  await expect(player.getByRole('button', { name: /^Mobile$/i })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(player).toHaveCount(0);
  await expect(start).toBeFocused();
  await page.goto('/projects/webster');
  await expect(strip.getByRole('button')).toHaveCount(1);
  await strip.getByRole('button').click();
  await expect(page.getByRole('group', { name: 'Choose demo device' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Close recording' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('the screenshot wall follows the hero and returns to the same tile on Back', async ({ page }) => {
  await page.goto('/projects/uevent#gallery');
  const gallery = page.locator('#hero + #gallery');
  const tile = gallery.locator('.gallery-tile').first();
  await expect(tile).toHaveAccessibleName(/Home page/);
  await expect(gallery.locator('.gallery-grid')).toHaveCSS('grid-template-columns', /^\S+ \S+$/);
  await tile.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('img', { name: 'Cover', exact: true })).toBeVisible();
  await page.goBack();
  await expect(tile).toBeFocused();
  await expect(page).toHaveURL(/uevent#gallery$/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(gallery.locator('.gallery-grid')).toHaveCSS('grid-template-columns', /^\S+( \S+){3}$/);
});

test('the gallery keeps the selection and zoom in sync with the active filter', async ({ page }) => {
  await page.goto('/projects/uevent');
  const gallery = page.locator('#gallery');
  await gallery.getByRole('button', { name: /^Diagrams/ }).click();
  const first = gallery.getByRole('button', { name: /^Open Database schema/ });
  await first.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Image gallery' });
  await expect(dialog.getByRole('group', { name: 'Gallery thumbnails' }).getByRole('button')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Zoom in' }).click();
  await expect(dialog.getByRole('button', { name: /Reset zoom/ })).toContainText('150%');
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByRole('img', { name: 'Use case diagram' })).toBeVisible();
  await expect(dialog.getByRole('button', { name: /Reset zoom/ })).toContainText('100%');
  await expect(dialog.getByRole('button', { name: 'View Use case diagram' })).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Escape');
  await expect(first).toBeFocused();
  await expect(gallery.getByRole('button', { name: /^Diagrams/ })).toHaveAttribute('aria-pressed', 'true');
});

test('the next picture comes at a click of the arrow, and the viewer stays where it is', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('/projects/uevent');
  await page.locator('.gallery-tile').nth(6).click();
  const dialog = page.getByRole('dialog', { name: 'Image gallery' });
  const next = dialog.getByRole('button', { name: 'Next image' });
  const place = await next.boundingBox();
  for (const picture of ['Database schema', 'Organiser news']) {
    // Where the arrow was, not where it may have gone.
    await page.mouse.click((place?.x ?? 0) + 20, (place?.y ?? 0) + 20);
    await expect(dialog.getByRole('button', { name: `View ${picture}` })).toHaveAttribute('aria-current', 'true');
    await page.waitForTimeout(700);
    expect(await dialog.evaluate((viewer) => viewer.scrollLeft)).toBe(0);
  }
});

test('project footer supports the next case study, top and work index', async ({ page }) => {
  await page.goto('/projects/usof');
  await page.getByRole('link', { name: /Next project.*Citywheels/i }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByRole('link', { name: /Next project.*Findafew/i })).toHaveAttribute(
    'href',
    '/projects/findafew'
  );
  await page.getByRole('link', { name: 'Back to top' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  await page.getByRole('link', { name: 'All projects' }).click();
  await expect(page.locator('#projects')).toBeInViewport();
  // The projects open on the one just read.
  await expect(page.getByRole('link', { name: 'View project, Citywheels' })).toBeVisible();
});

test('the footer counts what has been found and says how to find the rest', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await footer.getByRole('button', { name: /things to find/ }).click();
  const list = page.getByRole('group', { name: 'Things to find' });
  await expect(list.getByText('Press the © at the foot of the page.')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();

  const negative = footer.getByRole('button', { name: /negative/i });
  await negative.click();
  await expect(page.locator('html')).toHaveAttribute('data-negative', '');
  await expect(footer.getByRole('button', { name: /^1 of \d found$/ })).toBeVisible();
  await negative.click();
  await expect(page.locator('html')).not.toHaveAttribute('data-negative');
});

test('printed, any page is a CV on one sheet, A4 or Letter', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome prints to a file.');
  await page.goto('/projects/usof');
  await expect(page.getByRole('heading', { level: 1, name: 'Usof' })).toBeVisible();
  // The sheet is fetched once the page has settled.
  for (const format of ['A4', 'Letter']) {
    await expect
      .poll(async () => (await page.pdf({ format })).toString('latin1').match(/\/Type \/Page\b(?!s)/g)?.length)
      .toBe(1);
  }
});

test('the header leads to GitHub in a new tab, and from every page to where the contacts are', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.addInitScript(() => {
    window.addEventListener('click', (event) => {
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (link?.host !== 'github.com') return;
      // The router must leave this one to the browser. It once swallowed the click.
      document.documentElement.dataset.left = `${link.href} ${event.defaultPrevented ? 'stopped' : 'let through'}`;
      event.preventDefault();
    });
  });
  for (const path of ['/', '/projects/uevent', '/wrong-turn']) {
    await page.goto(path);
    const menu = page.getByRole('navigation', { name: 'Primary navigation' });
    const github = menu.getByRole('link', { name: 'GitHub' });
    await expect(github).toHaveAttribute('target', '_blank');
    await github.click();
    await expect(page.locator('html')).toHaveAttribute('data-left', 'https://github.com/mkloz let through');
    await menu.getByRole('link', { name: 'Get in touch' }).click();
    await expect(page).toHaveURL(/\/#contact$/);
    await expect(page.getByRole('button', { name: 'Copy email' })).toBeInViewport({ timeout: 10_000 });
  }
});

test('a page whose files a release has taken away loads again by itself, and asks if that did not help', async ({
  page
}) => {
  await page.goto('/');
  await loaded(page);
  let gone = true;
  await page.route('**/assets/route-*.js', (route) => (gone ? route.fulfill({ status: 404 }) : route.fallback()));
  const document = page.waitForRequest((request) => request.isNavigationRequest());
  await page.evaluate(() => {
    window.history.pushState({}, '', '/projects/findafew');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  await document;
  await expect(page.getByRole('heading', { name: "Didn't load" })).toBeVisible();
  gone = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/Findafew/i);
});
