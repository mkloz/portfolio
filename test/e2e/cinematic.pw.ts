import { expect, type Page, test } from '@playwright/test';

import { lerp } from '../../src/lib/cinematic/easing';
import { beatAt } from '../../src/lib/cinematic/score';
import { HOME_TIMELINE as K } from '../../src/lib/cinematic/timeline';
import { loaded, settle, SETTLE_MS, standAt } from '../support';

// Desktop visitors get the animated version; these check the paths they take through it.
test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

const watchErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

const sharedProject = async (page: Page, slug: string) => {
  await expect(page.locator(`#hero[data-project="${slug}"] h1`)).toBeVisible({ timeout: SETTLE_MS });
  await loaded(page);
  await expect(page.locator('.cin-home')).toHaveCount(0);
  await expect(page.locator('#gallery')).toBeAttached();
  await expect(page.locator('#tech-stack [role=tabpanel]')).toBeAttached();
  await expect(page.getByRole('link', { name: 'All projects', exact: true })).toHaveAttribute('href', '/#projects');
};
const rowLink = (page: Page) => page.locator('.wview').first();

/** Two thirds of the way through the paragraph: its first words are read, its last ones are not. */
const READING = lerp(...K.bridgeRead, 2 / 3);

test('chapter shortcuts track the visible section and move keyboard focus to it', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const chapters = page.getByRole('navigation', { name: 'Portfolio chapters' });
  // Inside the app, with the group found.
  await standAt(page, K.match[1] + 0.01);
  const picker = page.getByRole('combobox', { name: /Match as/ });
  await expect(picker).toBeVisible({ timeout: SETTLE_MS });
  const projects = chapters.getByRole('button', { name: 'Projects' });
  await projects.click();
  await expect(projects).toHaveAttribute('aria-current', 'location');
  await expect(picker).toBeHidden();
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
  // Near its top edge: lower down, the pointer would come to rest on the strip of pictures under the paragraph.
  await next.hover({ position: { x: 300, y: 12 } });
  const label = page.locator('.cin-cursor-label');
  await expect(label).toHaveClass(/is-on/);
  await standAt(page, READING);
  await expect(page.locator('.cin-bridge-statement')).toHaveCSS('opacity', '1', { timeout: SETTLE_MS });
  await expect(label).not.toHaveClass(/is-on/);
  await expect(next).toHaveCSS('filter', 'none');
});

test('no picture beside the paragraph is an empty frame, however soon a visitor is there', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await standAt(page, READING);
  await expect(page.locator('.cin-bridge-statement')).toHaveCSS('opacity', '1', { timeout: SETTLE_MS });
  /** A picture is itself, or printed in dots: its canvas never covers it with nothing. */
  const pictures = () =>
    page.locator('.cin-bridge-picture').evaluateAll((all) =>
      all.map((picture) => {
        const [image, dots] = [picture.querySelector('img')!, picture.querySelector('canvas')!];
        if (!dots.checkVisibility()) return image.naturalWidth ? 'picture' : 'empty';
        const { data } = dots.getContext('2d')!.getImageData(0, 0, dots.width, dots.height);
        return data.some(Boolean) ? 'dots' : 'empty';
      })
    );
  expect(await pictures()).not.toContain('empty');
  await expect.poll(async () => new Set(await pictures()), { timeout: 40_000 }).toEqual(new Set(['dots']));
});

test('hover lights a word without advancing the paragraph and carries the full stop', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await standAt(page, READING);
  const stood = await page.evaluate(() => scrollY);
  const copy = page.locator('.cin-bridge-statement');
  await expect(copy).toHaveCSS('opacity', '1', { timeout: SETTLE_MS });
  const word = copy.locator('.cin-bridge-word').filter({ hasText: 'part' });
  await expect(word).toHaveCSS('opacity', '0.49');
  // The film tracks the pointer on the window. The words themselves let pointer events through.
  await word.hover({ force: true });
  await expect(word).toHaveCSS('opacity', '1');
  const stop = page.locator('.cin-bridge-bar');
  const top = () => stop.evaluate((node) => node.getBoundingClientRect().top);
  const initial = await top();
  await copy.locator('.cin-bridge-word').last().hover({ force: true });
  await expect.poll(top).toBeLessThan(initial - 4);
  await expect(word).toHaveCSS('opacity', '0.49');
  await page.mouse.move(50, 250);
  await expect.poll(top).toBe(initial);
  await expect(word).toHaveCSS('transform', 'none');
  expect(await page.evaluate(() => scrollY)).toBe(stood);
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

test('a shared project can open the next case study, and Back leads through both to the projects', async ({ page }) => {
  await page.goto('/projects/findafew');
  await sharedProject(page, 'findafew');
  await page.getByRole('link', { name: /Next project.*UEvent/i }).click();
  await sharedProject(page, 'uevent');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  const back = page.getByRole('link', { name: 'Back', exact: true });
  await back.click();
  await sharedProject(page, 'findafew');
  // There is no page before this one, so it goes to the projects.
  await back.click();
  await settle(page);
  await expect(page).toHaveURL(/\/#projects$/);
  await expect(page.getByTestId('cinematic-reel-image-0')).toBeInViewport();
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
  // The glass takes the picture's shape, and comes to lie exactly on it.
  const glass = page.locator('.cin-cursor-ring');
  await expect
    .poll(async () => {
      const [over, picture] = [await glass.boundingBox(), await tile.locator('.gallery-print').boundingBox()];
      const sides = ['x', 'y', 'width', 'height'] as const;
      return Math.max(...sides.map((side) => Math.abs((over?.[side] ?? 0) - (picture?.[side] ?? 100))));
    })
    .toBeLessThan(1);
  await tile.click();
  // A dialog lies over the page, so the pointer goes into it, and comes back out.
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.cin-cursor-ring')).toBeAttached();
  const close = dialog.getByRole('button', { name: 'Close gallery' });
  await close.hover();
  await expect.poll(async () => (await glass.boundingBox())?.width ?? 1000).toBeLessThan(80);
  await close.click();
  await expect(dialog).toHaveCount(0);
  await expect(glass).toBeAttached();
});

test('on a wide window what stands beside the stage answers the pointer, from its first letter', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 945 });
  await page.goto('/');
  await settle(page);
  // A trial does everything but press, and fails where the pointer would land on something else.
  const menu = page.getByRole('navigation', { name: 'Primary navigation' });
  // The last letter of the name comes loose right above it.
  await expect(page.locator('.cin-loose')).toBeAttached({ timeout: SETTLE_MS });
  await menu.getByRole('button', { name: 'Simple view' }).click({ trial: true });
  await page.getByRole('navigation', { name: 'Portfolio chapters' }).getByRole('button', { name: 'Contact' }).click();
  const footer = page.getByRole('contentinfo');
  await expect(footer).toHaveAttribute('data-reached', 'true', { timeout: SETTLE_MS });
  for (const name of ['GitHub', 'WhatsApp', "Let's talk"]) {
    await footer.getByRole('link', { name }).click({ trial: true, position: { x: 4, y: 16 } });
  }
  const sections = footer.getByRole('navigation', { name: 'Sections' });
  await sections.getByRole('link', { name: 'Skills' }).click({ trial: true });
  const list = page.getByRole('group', { name: 'Things to find' });
  await footer.getByRole('button', { name: /to find$|found$/ }).click();
  await expect(list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
});

test('each line in the list of finds is a link to the thing, here, elsewhere in the film and on another page', async ({
  page
}) => {
  await page.goto('/');
  await settle(page);
  const footer = page.getByRole('contentinfo');
  const words = page.locator('.lead-words');
  const list = async () => {
    await page.getByRole('navigation', { name: 'Portfolio chapters' }).getByRole('button', { name: 'Contact' }).click();
    await expect(footer).toHaveAttribute('data-reached', 'true', { timeout: SETTLE_MS });
    await footer.getByRole('button', { name: /to find$|found$/ }).click();
  };
  const finds = page.getByRole('group', { name: 'Things to find' });
  await list();
  await finds.getByRole('link', { name: 'Press Manchester.' }).click();
  await expect(finds).toBeHidden();
  await expect(words).toHaveText('Press it');
  await expect(words).toHaveAttribute('data-on', 'true');
  // The clock is one of the places it rains from.
  await footer.getByRole('button', { name: /^Manchester \d\d:\d\d/ }).click();
  await expect(footer.getByText('Manchester, as advertised')).toHaveAttribute('aria-hidden', 'false');
  await expect(footer.getByRole('button', { name: '1 of 12 found' })).toBeVisible();
  await expect(words).toHaveCount(0);

  // A found one still leads there.
  await footer.getByRole('button', { name: '1 of 12 found' }).click();
  await expect(finds.getByRole('link', { name: 'Press Manchester.' })).toHaveAttribute('href', '/#find-rain');
  await expect(finds.getByRole('listitem').filter({ hasText: 'Press Manchester.' })).toHaveAttribute(
    'data-found',
    'true'
  );
  await finds.getByRole('link', { name: 'Sweep the mouse across all the ribbons.' }).click();
  await expect(words).toHaveText('Sweep across', { timeout: SETTLE_MS });
  await expect(words).toHaveAttribute('data-on', 'true', { timeout: SETTLE_MS });
  await expect(page.locator('.cin-skills-paper')).toBeVisible();

  await list();
  await expect(finds.getByRole('link', { name: 'Open a page that is not there.' })).toHaveAttribute(
    'href',
    '/wrong-turn'
  );
  await finds.getByRole('link', { name: "Press a project's name on its page." }).click();
  await sharedProject(page, 'findafew');
  // The one before may still be on its way out.
  await expect(words.last()).toHaveAttribute('data-on', 'true', { timeout: SETTLE_MS });

  // Back leads to where the film was, and the simple version's loader never shows.
  await page.getByRole('link', { name: 'Back', exact: true }).click();
  await expect(footer).toHaveAttribute('data-reached', 'true', { timeout: SETTLE_MS });
});

const foundOnes = (page: Page) => page.evaluate(() => localStorage.getItem('mk-secrets') ?? '');

test('the last name comes off the wall, goes back up, and the find goes into the corner with its list', async ({
  page
}) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);
  const corner = page.locator('.finds-count');
  await expect(corner).toBeHidden();
  const letters = page.locator('.cin-hero-letter');
  const loose = page.locator('.cin-loose');
  // What the letters fall by is there once the first of them hangs loose.
  await expect(loose).toHaveCount(1, { timeout: SETTLE_MS });
  for (const index of [12, 11, 10, 9]) {
    // One that falls past may take the press for another.
    await expect
      .poll(async () => {
        const box = await letters.nth(index).boundingBox();
        const visible = await letters.nth(index).evaluate((letter) => letter.style.visibility !== 'hidden');
        if (box && (visible || index === 12)) await page.mouse.click(box.x + box.width / 2, box.y + box.height * 0.3);
        return letters.nth(index).evaluate((letter) => letter.style.visibility);
      })
      .toBe('hidden');
  }
  await expect.poll(() => foundOnes(page)).toContain('drop');
  await expect(corner).toBeVisible({ timeout: 12_000 });
  await expect(corner).toHaveAccessibleName('1 / 12 hidden things found');
  // Left alone, they are all in the name again.
  await expect(loose).toHaveCount(0, { timeout: 2 * SETTLE_MS });
  await corner.click();
  const line = page.getByRole('listitem').filter({ hasText: 'Knock KLOZ off the wall.' });
  await expect(line).toHaveAttribute('data-found', 'true');
  await page.getByRole('link', { name: 'Kick the last full stop after the projects.' }).click();
  await expect(page.locator('.lead-words')).toHaveText('Kick it', { timeout: SETTLE_MS });
  expect(errors).toEqual([]);
});

test('the ribbons are strummed, and the skills are knocked off the portrait', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await standAt(page, 14.6);
  await expect
    .poll(
      async () => {
        await page.mouse.move(900, 4);
        await page.mouse.move(900, 890, { steps: 12 });
        return foundOnes(page);
      },
      { timeout: SETTLE_MS }
    )
    .toContain('strum');

  await page.getByRole('navigation', { name: 'Portfolio chapters' }).getByRole('button', { name: 'Contact' }).click();
  await expect(page.getByRole('contentinfo')).toHaveAttribute('data-reached', 'true', { timeout: SETTLE_MS });
  await page.mouse.click(720, 640);
  await expect.poll(() => foundOnes(page)).toContain('face');
});

test('HIRE, typed anywhere, leads to the contacts', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await standAt(page, 10);
  await expect
    .poll(
      async () => {
        await page.keyboard.type('hire');
        return page.locator('.hire').count();
      },
      { timeout: SETTLE_MS }
    )
    .toBe(1);
  await expect(page.getByRole('contentinfo')).toHaveAttribute('data-reached', 'true', { timeout: SETTLE_MS });
  await expect.poll(() => foundOnes(page)).toContain('hire');
  await expect(page.locator('.hire')).toHaveCount(0);
});

test('the address of a find opens the film at it, and becomes an ordinary one again', async ({ page }) => {
  await page.goto('/#find-strum');
  const words = page.locator('.lead-words');
  await expect(words).toHaveText('Sweep across', { timeout: 2 * SETTLE_MS });
  await expect(words).toHaveAttribute('data-on', 'true', { timeout: SETTLE_MS });
  await expect(page).toHaveURL(/\/$/);
});

test('the side menu opens for the layers of the build, and each one pressed plays', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const chapters = page.getByRole('navigation', { name: 'Portfolio chapters' });
  const layers = page.locator('.cin-layers');
  await expect(layers).toHaveAttribute('data-open', 'false');
  await chapters.getByRole('button', { name: 'The build' }).click();
  await expect(layers).toHaveAttribute('data-open', 'true', { timeout: SETTLE_MS });
  await expect(layers.getByRole('button')).toHaveText(['Interface', 'API', 'Modules', 'Data']);
  // The camera goes to the one that is pressed, and the way back out of it is offered.
  const back = page.locator('.proc-back');
  await expect(back).toBeHidden();
  await layers.getByRole('button', { name: 'Data' }).click();
  await expect(page.locator('[data-playing="true"]')).toBeAttached({ timeout: SETTLE_MS });
  await expect(back).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(back).toBeHidden({ timeout: SETTLE_MS });
  await chapters.getByRole('button', { name: 'Projects' }).click();
  await expect(layers).toHaveAttribute('data-open', 'false', { timeout: SETTLE_MS });
});

test('a layer lights up under the pointer and can be pressed as soon as the stack comes apart', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  const process = page.locator('.cin-process');
  const lit = page.locator('.lay[data-lit="true"]');
  // While the boards still draw apart, long before they rest.
  await page.mouse.move(4, height - 4);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), 1000 * beatAt('apart', 0.75));
  await expect(page.locator('.lay').first()).toBeVisible({ timeout: SETTLE_MS });
  await expect(lit).toHaveCount(0);
  await page.mouse.move(0.6 * width, 0.5 * height, { steps: 3 });
  await expect(lit).toHaveCount(1, { timeout: SETTLE_MS });
  await page.mouse.down();
  await page.mouse.up();
  await expect(process).toHaveAttribute('data-playing', 'true', { timeout: SETTLE_MS });
  await page.keyboard.press('Escape');
  await expect(process).toHaveAttribute('data-playing', 'false', { timeout: SETTLE_MS });
  // The camera is on its way in already: it comes back out, and then the layer plays.
  await page.mouse.move(4, height - 4);
  const deep = 1000 * beatAt('enter', 0.25);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), deep);
  // The interface is up and away before it sets off.
  await expect(page.locator('.lay').last()).toBeHidden({ timeout: SETTLE_MS });
  await page.mouse.move(0.4 * width, 0.7 * height, { steps: 3 });
  await expect(lit).toHaveCount(1, { timeout: SETTLE_MS });
  await page.mouse.down();
  await page.mouse.up();
  await expect(process).toHaveAttribute('data-playing', 'true', { timeout: 2 * SETTLE_MS });
  expect(await page.evaluate(() => scrollY)).toBeLessThan(deep - 100);
});

test('the full stop of "Skills." runs over the letters when it is pressed, and comes back', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await standAt(page, lerp(...K.word, 0.5));
  const stop = page.locator('.cin-word-stop');
  await expect(stop).toBeVisible({ timeout: SETTLE_MS });
  const at = async () => (await stop.boundingBox())?.x ?? 0;
  const home = await at();
  await stop.click();
  await expect.poll(at, { intervals: [60] }).toBeLessThan(home - 100);
  await expect.poll(async () => Math.abs((await at()) - home), { timeout: SETTLE_MS }).toBeLessThan(2);
});

test('in a list of links the glass goes round one word and off the next, and the others step back', async ({
  page
}) => {
  await page.goto('/');
  await settle(page);
  const menu = page.getByRole('navigation', { name: 'Primary navigation' });
  const [projects, github] = [menu.getByRole('link').nth(0), menu.getByRole('link').nth(1)];
  await projects.hover();
  await expect(github).toHaveCSS('opacity', '0.42');
  await expect(projects).toHaveCSS('opacity', '1');
  const [word, next] = [await projects.boundingBox(), await github.boundingBox()];
  const glass = page.locator('.cin-cursor-ring');
  await expect.poll(async () => (await glass.boundingBox())?.width ?? 0).toBeGreaterThan(word?.width ?? 1000);
  await expect
    .poll(async () => {
      const box = await glass.boundingBox();
      return (box?.x ?? 0) + (box?.width ?? 0);
    })
    .toBeLessThan(next?.x ?? 0);
  // However soon the pointer leaves, a word that has begun to roll over is finished.
  await page.mouse.move(700, 600);
  await expect(projects.locator('.roll')).not.toHaveAttribute('data-rolling');
  await expect(github).toHaveCSS('opacity', '1');
  await expect(glass).toBeVisible();
});

test('the word beside the address closes where it stands', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await page.getByRole('navigation', { name: 'Portfolio chapters' }).getByRole('button', { name: 'Contact' }).click();
  const address = page.locator('.cin-foot-mail');
  const label = page.locator('.cin-cursor-label');
  // The page is still on its way there.
  await expect
    .poll(async () => {
      await address.hover();
      return (await label.boundingBox())?.x ?? 0;
    })
    .toBeGreaterThan(await address.evaluate((node) => node.getBoundingClientRect().right));
  const left = await label.evaluate((node) => node.getBoundingClientRect().left);
  await page.mouse.move(40, 40);
  await expect(label).not.toHaveClass(/is-on/);
  expect(await label.evaluate((node) => node.getBoundingClientRect().left)).toBeCloseTo(left, 0);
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
  await page.setViewportSize({ width: 900, height: 800 });
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
  await expect(page.getByRole('heading', { name: 'Mykhailo Kloz', level: 1 })).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await settle(page);
  expect(errors).toEqual([]);
});

test('the film stays while the tools of the browser take room beside it', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const film = page.locator('.cin-home');
  await page.setViewportSize({ width: 900, height: 800 });
  // The window is judged a moment after it last changed.
  await page.waitForTimeout(600);
  await expect(film).toHaveCount(1);
  await page.setViewportSize({ width: 700, height: 800 });
  await expect(film).toHaveCount(0);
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

test('a browser that cannot draw the build gets the simple version', async ({ page }) => {
  await page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    Object.assign(HTMLCanvasElement.prototype, {
      getContext(this: HTMLCanvasElement, ...asked: Parameters<typeof getContext>) {
        return asked[0] === 'webgl2' ? null : getContext.apply(this, asked);
      }
    });
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Mykhailo Kloz', level: 1 })).toBeVisible({ timeout: SETTLE_MS });
  await expect(page.locator('html')).not.toHaveAttribute('data-experience', 'cinematic');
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
  // A turn of the wheel just before the scroll is let go is lost.
  await expect
    .poll(async () => {
      await page.mouse.wheel(0, 600);
      return page.evaluate(() => scrollY);
    })
    .toBeGreaterThan(0);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('html')).toHaveAttribute('data-experience', 'cinematic', { timeout: SETTLE_MS });
  await expect(page.locator('.cin-home')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a screen reader meets the sections in the order of the film', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chrome shows its accessibility tree.');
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
    'region The build: Findafew, layer by layer',
    'region Skills',
    'contentinfo',
    'navigation Portfolio chapters'
  ]);
});

test('what the visitor starts in the matching plays to its end, though the page has not been scrolled that far', async ({
  page
}) => {
  await page.goto('/');
  await settle(page);
  // All the pairs are scored, and the search has only begun.
  await standAt(page, K.match[0] + (K.match[1] - K.match[0]) * 0.47);
  await expect(page.locator('.pair-count .cin-sr')).toHaveText('1,275', { timeout: SETTLE_MS });
  const grid = page.locator('.proc-mgrid');
  const text = page.locator('.proc-match-text');
  const box = await grid.boundingBox();
  if (!box) throw new Error('The grid is not there.');
  await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.44, { steps: 3 });
  await page.mouse.down();
  await page.mouse.up();
  await expect(text).toContainText('Matched group:', { timeout: SETTLE_MS });
  const first = await text.textContent();
  const again = page.getByRole('button', { name: 'Run again' });
  await expect(again).toHaveAttribute('aria-disabled', 'false');
  await again.click();
  await expect(text).toBeEmpty();
  await expect(text).toContainText('Matched group:', { timeout: SETTLE_MS });
  expect(await text.textContent()).not.toBe(first);
});

test('the glass has a tint on every easter egg, found or not, and none on a link', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  const glass = page.locator('.cin-cursor-ring');
  const place = page.locator('.cin-hero-meta [data-secret="rain"]');
  await place.hover();
  await expect(glass).toHaveClass(/is-egg/);
  await page.getByRole('navigation', { name: 'Primary navigation' }).getByText('GitHub').first().hover();
  await expect(glass).not.toHaveClass(/is-egg/);
  await place.click();
  await page.mouse.move(700, 500);
  await place.hover();
  await expect(glass).toHaveClass(/is-egg/);
});

test('a different player can be matched and a centred reel image opens its case study', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  // The group has been found, and the film waits for another player.
  await standAt(page, K.match[1] + 0.01);
  const picker = page.getByRole('combobox', { name: /Match as/ });
  await expect(page.locator('.proc-match-text')).toContainText('Matched group:', { timeout: SETTLE_MS });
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
  await page.mouse.move(90, 400);
  await expect(page.locator('.cin-cursor-label')).not.toHaveClass(/is-on/);
  await picture.click();
  await expect(page).toHaveURL(/\/projects\/uevent$/);
});

test('moving from Chronos to Webster gives the pointer the other word, and off both its drop back', async ({
  page
}) => {
  await page.goto('/');
  await settle(page);
  // The fourth of the six projects.
  await standAt(page, lerp(...K.rows, 3 / 5));
  const chronos = page.getByTestId('cinematic-reel-image-3');
  const webster = page.getByTestId('cinematic-reel-image-2');
  const label = page.locator('.cin-cursor-label');
  await expect(chronos).toHaveAttribute('data-cursor', 'Open', { timeout: SETTLE_MS });
  await chronos.hover();
  await expect(label).toHaveText('Open');
  await webster.hover();
  await expect(label).toHaveText('View');
  await page.mouse.move(90, 400);
  await expect(label).not.toHaveClass(/is-on/);
  // The glass is a drop again, and no picture's.
  const glassWidth = () => page.locator('.cin-cursor-ring').evaluate((ring: HTMLElement) => ring.offsetWidth);
  await expect.poll(glassWidth).toBeLessThan(100);
});

test('the row of the loader opens into the pictures round the name, and the photo opens large', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await settle(page);
  const photo = page.getByRole('button', { name: 'See the photo large' });
  const viewer = page.getByRole('dialog', { name: 'Photo' });
  await photo.click();
  await expect(viewer).toBeVisible();
  // What draws the pointer has gone along, or it would be under the dialog.
  await expect(viewer.locator('.cin-cursor-dot')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(page.locator('.cin-home > .cin-cursor-dot')).toHaveCount(1);
  await expect(photo).toBeFocused();
  // The keyboard opens it too, and a turn of the wheel puts it back.
  await page.keyboard.press('Enter');
  await expect(viewer).toBeVisible();
  await page.waitForTimeout(700);
  await page.mouse.wheel(0, 120);
  await expect(viewer).toHaveCount(0);
  expect(errors).toEqual([]);
});
