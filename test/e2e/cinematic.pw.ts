import { expect, type Page, test } from '@playwright/test';

// Desktop visitors get the animated version; these check the paths they take through it.
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

const SETTLE_MS = 20_000;

const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

/** The intro has handed over once its loader is gone. */
const settle = async (page: Page) => {
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
  await expect(page.locator('.cin-loader')).toHaveCount(0, { timeout: SETTLE_MS });
};

const projectPage = (page: Page) => page.locator('.cin-pj');
const allProjects = (page: Page) => projectPage(page).getByRole('button', { name: 'All projects', exact: true });
const rowLink = (page: Page) => page.locator('.wview').first();

test('chapter shortcuts track the visible section and move keyboard focus to it', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const chapters = page.getByRole('navigation', { name: 'Portfolio chapters' });
  await page.evaluate(() => window.scrollTo(0, 13950));
  const counter = page.locator('.proc-tnum');
  await expect(counter).toHaveCSS('opacity', '1', { timeout: SETTLE_MS });
  const projects = chapters.getByRole('button', { name: 'Projects' });
  await projects.click();
  await expect(projects).toHaveAttribute('aria-current', 'location');
  await expect(counter).toHaveCSS('opacity', '0');
  await expect(page.locator('.proc-tlab')).toHaveCSS('opacity', '0');
  await expect(rowLink(page)).toBeVisible();

  const contact = chapters.getByRole('button', { name: 'Contact' });
  await contact.focus();
  await page.keyboard.press('Enter');
  await expect(contact).toHaveAttribute('aria-current', 'location');
  await expect(projects).not.toHaveAttribute('aria-current', 'location');
  await expect(page.locator('.cin-foot-talk a')).toBeFocused();
});

test('a stationary pointer releases the project image when the reel scrolls away', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Skip to the projects' }).focus();
  await page.keyboard.press('Enter');
  await expect(rowLink(page)).toBeFocused();
  const next = page.getByTestId('cinematic-reel-image-1');
  await next.hover();
  const ring = page.locator('.cin-cursor-ring');
  await expect(ring).toHaveClass(/is-label/);
  await page.evaluate(() => window.scrollTo(0, 22300));
  await expect(page.locator('.cin-bridge-statement')).toHaveCSS('opacity', '1', { timeout: SETTLE_MS });
  await expect(ring).not.toHaveClass(/is-label/);
  await expect(page.locator('.reel-sheet')).toHaveCount(0);
});

test('hover lights a word without advancing the paragraph and carries the full stop', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 22300));
  const copy = page.locator('.cin-bridge-statement');
  await expect(copy).toHaveCSS('opacity', '1', { timeout: SETTLE_MS });
  const word = copy.locator('.cin-bridge-word').filter({ hasText: 'something' });
  await expect(word).toHaveCSS('opacity', '0.49');
  // The film tracks the pointer on the window. The words themselves let pointer events through.
  await word.hover({ force: true });
  await expect(word).toHaveCSS('opacity', '1');
  const stop = page.locator('.cin-bridge-bar.across');
  const top = () => stop.evaluate((node) => node.getBoundingClientRect().top);
  const initial = await top();
  await copy.locator('.cin-bridge-word').last().hover({ force: true });
  await expect.poll(top).toBeLessThan(initial - 4);
  await expect(word).toHaveCSS('opacity', '0.49');
  await page.mouse.move(50, 250);
  await expect.poll(top).toBe(initial);
  await expect(word).toHaveCSS('transform', 'none');
  expect(await page.evaluate(() => window.scrollY)).toBe(22300);
});

/** Closed: back on the film, the page gone and the scroll lock released. */
const expectClosed = async (page: Page) => {
  await expect(page).toHaveURL(/\/$/);
  await expect(projectPage(page)).toHaveCount(0, { timeout: 5_000 });
  await expect(page.locator('html')).not.toHaveAttribute('data-project-open');
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });
};

test('the Findafew page opens and closes back to its row', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await settle(page);
  await expect(projectPage(page).getByRole('heading', { level: 1, name: 'Findafew' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expectClosed(page);

  // Enter opens it again: the row's title flies into the page and focus lands on the way back.
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/projects\/findafew$/);
  await expect(page.locator('.cin-pj-flight')).toHaveCount(1);
  await expect(allProjects(page)).toBeFocused({ timeout: 5_000 });

  await allProjects(page).click();
  await expectClosed(page);
  expect(errors).toEqual([]);
});

test('closing after scrolling into the page still returns focus to the row', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await settle(page);
  await projectPage(page).evaluate((root, screens) => (root.scrollTop = innerHeight * screens), 1.5);
  await page.waitForTimeout(600);
  await page.keyboard.press('Escape');
  await expectClosed(page);
  expect(errors).toEqual([]);
});

test('skip links land focus inside their section, and Back and Forward close and reopen', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);

  await page.keyboard.press('Tab');
  const skip = page.getByRole('button', { name: 'Skip to the projects' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });

  const entries = await page.evaluate(() => history.length);
  await page.keyboard.press('Enter');
  await expect(allProjects(page)).toBeFocused({ timeout: 5_000 });
  await page.goBack();
  await expectClosed(page);
  await page.goForward();
  await expect(projectPage(page)).toBeVisible();
  // Escape waits until the opening flight has landed.
  await expect(page.locator('.cin-pj-flight')).toHaveCount(0, { timeout: 5_000 });
  await page.keyboard.press('Escape');
  await expectClosed(page);
  // Closing stepped back instead of adding an entry, so Back won't reopen the page.
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Skip to contact' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cin-foot-talk a')).toBeFocused({ timeout: 5_000 });
  expect(errors).toEqual([]);
});

test('the hero menu link to the projects keeps keyboard focus', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  // The menu fades in just after the loader hands over, and takes focus once it shows.
  await expect(page.locator('.cin-hero-meta')).toHaveJSProperty('inert', false);
  await page.locator('.cin-hero-nav a', { hasText: 'Projects' }).focus();
  await page.keyboard.press('Enter');
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });
});

test('the version switch sits on the home only, keeps the page both ways and is remembered', async ({ page }) => {
  const errors = watchErrors(page);
  // A project page keeps the home film inert underneath it, so count only the switches a visitor can reach.
  const reachable = (label: string) =>
    page.evaluate(
      (text) =>
        [...document.querySelectorAll('button')].filter(
          (button) => button.textContent?.trim() === text && !button.closest('[inert]')
        ).length,
      label
    );
  await page.goto('/projects/findafew');
  await settle(page);
  expect(await reachable('View without motion')).toBe(0);

  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'View without motion' }).first().click();
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page).toHaveURL(/\/$/);

  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await page.goto('/projects/uevent');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/UEvent/i);
  expect(await reachable('View with motion')).toBe(0);

  await page.goto('/');
  await page.getByRole('button', { name: 'View with motion' }).first().click();
  await settle(page);
  expect(errors).toEqual([]);
});

test('a window narrower than a desktop gets the simple version', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);

  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page.getByRole('heading', { name: 'Mykhailo Kloz', level: 1 })).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await settle(page);
  expect(errors).toEqual([]);
});

test.describe('a phone with motion on', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });

  test('gets the simple version with no switch', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Mykhailo Kloz', level: 1 })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
    await expect(page.getByTestId('cinematic-switch')).toHaveCount(0);
  });
});

test.describe('a desktop that asks for reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('starts on the simple version and can opt in', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Mykhailo Kloz', level: 1 })).toBeVisible();
    await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
    await page.getByRole('button', { name: 'View with motion' }).first().click();
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
  });
});

/** Whether the custom pointer is drawn, and which pointer the page asks the system for. */
const pointerState = (page: Page) =>
  page.evaluate(() => ({
    ring: getComputedStyle(document.querySelector('.cin-cursor-ring')!).display,
    dot: getComputedStyle(document.querySelector('.cin-cursor-dot')!).display,
    page: getComputedStyle(document.querySelector('.cin-home-pin')!).cursor
  }));

test('a mouse gets the custom pointer in place of the system one', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  expect(await pointerState(page)).toEqual({ ring: 'block', dot: 'block', page: 'none' });
});

for (const [setting, options] of [
  ['forced colours', { forcedColors: 'active' }],
  ['more contrast', { contrast: 'more' }]
] as const) {
  test.describe(`a desktop that asks for ${setting}`, () => {
    test.use(options);

    test('keeps the system pointer, on the film and on the Findafew page', async ({ page }) => {
      await page.goto('/');
      await settle(page);
      expect(await pointerState(page)).toEqual({ ring: 'none', dot: 'none', page: 'auto' });
      await page.goto('/projects/findafew');
      await settle(page);
      await expect(page.locator('.cin-pj-cursor')).toBeHidden();
      expect(await projectPage(page).evaluate((root) => getComputedStyle(root).cursor)).toBe('auto');
    });
  });
}

test('zooming to 200% drops to a simple version that scrolls, and zooming out brings the film back', async ({
  page
}) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);
  await page.evaluate(() => scrollTo(0, 12_000));
  // 200% zoom on a 1440 × 900 window leaves a 720 × 450 viewport.
  await page.setViewportSize({ width: 720, height: 450 });
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page.locator('.cin-home, .cin-loader')).toHaveCount(0);
  // The simple site's own intro holds the scroll for a moment, then lets go.
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).overflow), { timeout: 6_000 })
    .toBe('visible');
  await page.mouse.move(360, 300);
  await page.mouse.wheel(0, 600);
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
  await expect(page.locator('.cin-home')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a screen reader meets the sections in the order of the film', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Skip to contact' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cin-foot')).toBeVisible();
  // The order of the landmarks in Chrome's accessibility tree, which screen readers read from.
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as {
    nodes: {
      nodeId: string;
      ignored?: boolean;
      role?: { value: string };
      name?: { value: string };
      childIds?: string[];
    }[];
  };
  const byId = new Map(nodes.map((node) => [node.nodeId, node]));
  const landmarks: string[] = [];
  const walk = (id: string) => {
    const node = byId.get(id);
    if (!node) return;
    const role = node.role?.value ?? '';
    const landmark = !node.ignored && ['region', 'navigation', 'contentinfo'].includes(role);
    if (landmark) landmarks.push(`${role} ${node.name?.value ?? ''}`.trim());
    // Landmarks inside a landmark, such as the footer's own navigation, are not part of the order.
    if (landmark) return;
    node.childIds?.forEach(walk);
  };
  walk(nodes[0].nodeId);
  expect(landmarks).toEqual([
    'navigation Skip links',
    'region Introduction',
    'region The build: Findafew, from a table to a live app',
    'region Skills',
    'contentinfo'
  ]);
});
