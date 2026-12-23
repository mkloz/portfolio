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

const sharedProject = async (page: Page, slug: string) => {
  await expect(page.locator(`#hero[data-project="${slug}"] h1`)).toBeVisible({ timeout: SETTLE_MS });
  await expect(page.getByRole('status', { name: /^Loading portfolio/ })).toHaveCount(0, { timeout: SETTLE_MS });
  await expect(page.locator('.cin-home, .cin-pj, .project-hero-art, .project-next-cursor')).toHaveCount(0);
  await expect(page.locator('#gallery')).toBeAttached();
  await expect(page.locator('#tech-stack .skills-rule')).toBeAttached();
  await expect(page.getByRole('link', { name: 'All projects', exact: true })).toHaveAttribute('href', '/#projects');
};
const rowLink = (page: Page) => page.locator('.wview').first();

test('chapter shortcuts track the visible section and move keyboard focus to it', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const chapters = page.getByRole('navigation', { name: 'Portfolio chapters' });
  await page.evaluate(() => window.scrollTo(0, 12900));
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
  await expect(page.locator('.print-sheet')).toHaveCount(0);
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

test('direct Findafew links use the shared case study and return to the cinematic reel', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/findafew');
  await sharedProject(page, 'findafew');
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  await settle(page);
  await expect(rowLink(page)).toBeFocused();
  expect(errors).toEqual([]);
});

test('a shared project can open the next case study and return to the cinematic hero', async ({ page }) => {
  await page.goto('/projects/findafew');
  await sharedProject(page, 'findafew');
  await page.getByRole('link', { name: /Next project.*UEvent/i }).click();
  await sharedProject(page, 'uevent');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.getByRole('link', { name: 'Mykhailo Kloz, home' }).click();
  await settle(page);
  await expect(page.locator('.cin-hero-meta')).toHaveJSProperty('inert', false);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('a project opens out of its picture, and All projects comes back to its row', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/projects/webster');
  await sharedProject(page, 'webster');
  await page.getByRole('link', { name: 'All projects', exact: true }).click();
  await settle(page);
  const webster = page.getByRole('link', { name: 'View project, Webster', exact: true });
  await expect(webster).toBeFocused({ timeout: 5_000 });

  await page.keyboard.press('Enter');
  await expect(page.locator('.flight')).toHaveCount(1);
  await sharedProject(page, 'webster');
  await expect(page.locator('.flight')).toHaveCount(0, { timeout: SETTLE_MS });
  const heading = page.getByRole('heading', { level: 1, name: 'Webster' });
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS('opacity', '1');
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(errors).toEqual([]);
});

test('nothing can scroll the film sideways inside its frame', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 930 });
  await page.goto('/#projects');
  await settle(page);
  const moved = await page.evaluate(() => {
    const frame = document.querySelector('.cin-home-pin')!;
    const stage = document.querySelector('.cin-home-stage')!;
    frame.scrollLeft = stage.scrollLeft = 300;
    for (const picture of document.querySelectorAll('.cin-reel .wimg')) picture.scrollIntoView({ inline: 'end' });
    return [frame.scrollLeft, stage.scrollLeft];
  });
  expect(moved).toEqual([0, 0]);
});

test('going back while a project opens leaves the film usable', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#projects');
  await settle(page);
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });
  await page.keyboard.press('Enter');
  await page.waitForURL('**/projects/findafew');
  await page.goBack();
  await settle(page);
  await expect(page.locator('.flight')).toHaveCount(0, { timeout: SETTLE_MS });
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });
  expect(errors).toEqual([]);
});

test('the animated project page has the film’s pointer, headings and lifted pictures', async ({ page }) => {
  await page.goto('/projects/uevent');
  await sharedProject(page, 'uevent');
  await expect(page.locator('html')).toHaveAttribute('data-version', 'motion');
  await expect(page.locator('html')).toHaveAttribute('data-pointer', 'film');
  await expect(page.locator('.cin-cursor-ring')).toHaveCSS('display', 'block');
  await expect(page.locator('main')).toHaveCSS('cursor', 'none');

  const title = page.getByRole('heading', { name: 'What it does' });
  await expect(title.locator('.step-title')).toHaveAttribute('data-waiting', '');
  await title.scrollIntoViewIfNeeded();
  await expect(title.locator('.step-title')).not.toHaveAttribute('data-waiting');

  const tile = page.getByRole('button', { name: /^Open .* full size$/ }).first();
  await tile.scrollIntoViewIfNeeded();
  await tile.hover();
  await expect(page.locator('.cin-cursor-label')).toHaveText('View');
  await expect(tile.locator('.is-sheet canvas')).toHaveCount(1);
  await tile.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog')).not.toHaveCSS('cursor', 'none');
});

test('Back and Forward restore the cinematic reel and the shared case study', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Skip to the projects' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(rowLink(page)).toBeFocused({ timeout: 5_000 });
  const top = await page.evaluate(() => scrollY);
  await page.keyboard.press('Enter');
  await sharedProject(page, 'findafew');
  await page.goBack();
  await settle(page);
  await expect(rowLink(page)).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(top);
  await page.goForward();
  await sharedProject(page, 'findafew');
  await page.goBack();
  await settle(page);
  await page.getByRole('button', { name: 'Skip to contact' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.cin-foot-talk a')).toBeFocused();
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
  const reachable = (label: string) =>
    page.evaluate(
      (text) =>
        [...document.querySelectorAll('button')].filter(
          (button) => button.textContent?.trim() === text && !button.closest('[inert]')
        ).length,
      label
    );
  await page.goto('/projects/findafew');
  await sharedProject(page, 'findafew');
  expect(await reachable('Simple view')).toBe(0);

  await page.goto('/');
  await settle(page);
  await page.getByRole('button', { name: 'Simple view' }).first().click();
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page).toHaveURL(/\/$/);

  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await page.goto('/projects/uevent');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/UEvent/i);
  expect(await reachable('Cinematic view')).toBe(0);

  await page.goto('/');
  await page.getByRole('button', { name: 'Cinematic view' }).first().click();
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
    await page.getByRole('button', { name: 'Cinematic view' }).first().click();
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
    // Asked for, the film plays; the project pages still hold still.
    await page.goto('/projects/uevent');
    await sharedProject(page, 'uevent');
    await expect(page.locator('html')).not.toHaveAttribute('data-version');
    await expect(page.locator('.step-title, .cin-cursor-ring')).toHaveCount(0);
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
      await sharedProject(page, 'findafew');
      expect(await page.locator('main').evaluate((root) => getComputedStyle(root).cursor)).not.toBe('none');
    });
  });
}

test.describe('a 4K monitor at 300%', () => {
  test.use({ viewport: { width: 1280, height: 585 }, deviceScaleFactor: 3 });

  test('gets the film, though its window reads as a small one', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
    await expect(page.locator('.cin-home')).toHaveCount(1);
  });
});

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
    'contentinfo',
    'navigation Portfolio chapters'
  ]);
});

test('a different player can be matched and a centred reel image opens its case study', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 9150));
  const picker = page.getByRole('combobox', { name: /Match as/ });
  await expect(page.locator('.proc-match-text')).toContainText('Matched group:', { timeout: SETTLE_MS });
  await expect(page.locator('.act small')).toHaveCount(0);
  await picker.click({ timeout: SETTLE_MS });
  await expect(page.getByRole('gridcell')).toHaveCount(51);
  await picker.press('End');
  await picker.press('Escape');
  await expect(picker).toHaveText('Person 01');
  await picker.click();
  await page.getByRole('gridcell', { name: 'Person 51' }).click();
  await expect(picker).toHaveText('Person 51');
  await expect(picker).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('.proc-match-text')).toContainText('Matched group: You, person 7, person 20');
  await page
    .getByRole('navigation', { name: 'Portfolio chapters' })
    .getByRole('button', { name: 'Projects' })
    .press('Enter');
  await expect(rowLink(page)).toBeFocused();
  const picture = page.getByTestId('cinematic-reel-image-1');
  await picture.click();
  await expect(picture).toHaveAttribute('data-cursor', 'Open', { timeout: SETTLE_MS });
  await picture.hover();
  const color = picture.locator('.reel-layer-0 img.c');
  await expect
    .poll(() =>
      picture.evaluate((image) => {
        const ink = image.querySelector<HTMLElement>('.reel-layer-0 img.c')?.style.opacity;
        return image.classList.contains('is-sheet') ? ink === '0' : ink === '1';
      })
    )
    .toBe(true);
  await page.mouse.move(90, 400);
  await expect(color).toHaveCSS('opacity', '0');
  await expect(page.locator('.cin-cursor-label')).toHaveText('');
  await picture.click();
  await expect(page).toHaveURL(/\/projects\/uevent$/);
});

test('moving from Chronos to Webster releases the previous image and cursor fill', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.evaluate(() => window.scrollTo(0, 18395));
  const chronos = page.getByTestId('cinematic-reel-image-3');
  const webster = page.getByTestId('cinematic-reel-image-2');
  const label = page.locator('.cin-cursor-label');
  await expect(chronos).toHaveAttribute('data-cursor', 'Open', { timeout: SETTLE_MS });
  await chronos.hover();
  await expect(label).toHaveText('Open');
  await webster.hover();
  await expect(label).toHaveText('View');
  await expect(chronos.locator('.print-sheet')).toHaveCount(0);
  await expect(chronos.locator('.reel-layer-0 img.c')).toHaveCSS('opacity', '0');
  await page.mouse.move(90, 400);
  await expect(label).toBeHidden();
  await expect(page.locator('.cin-cursor-ring')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(page.locator('.print-sheet')).toHaveCount(0);
  await expect(webster.locator('.reel-layer-0 img.c')).toHaveCSS('opacity', '0');
});
