import { expect, it } from 'vitest';

import { onRequest } from '../../functions/_middleware.js';

const NEXT = new Response('the page');
const answer = (url: string) => onRequest({ request: new Request(url), next: () => NEXT });

it('sends the other addresses to the same page of the canonical one, for good', async () => {
  for (const host of ['mkloz.com', 'me.mkloz.com', 'mkloz-portfolio.pages.dev', 'portfolio.mkloz.com']) {
    const response = await answer(`https://${host}/projects/uevent?from=cv`);
    expect(response.status).toBe(301);
    expect(response.headers.get('location')).toBe('https://www.mkloz.com/projects/uevent?from=cv');
  }
});

it('lets certificate checks through on another address', async () => {
  expect(await answer('https://me.mkloz.com/.well-known/acme-challenge/token')).toBe(NEXT);
});

it('serves the canonical address and the previews themselves', async () => {
  expect(await answer('https://www.mkloz.com/projects/uevent')).toBe(NEXT);
  expect(await answer('https://a1b2c3.mkloz-portfolio.pages.dev/')).toBe(NEXT);
});
