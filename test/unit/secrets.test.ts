// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('secrets and hints', () => {
  beforeEach(() => {
    vi.resetModules();
    window.localStorage.clear();
  });

  it('counts each secret once, tells whoever is listening, and remembers it', async () => {
    const { findSecret, foundSecrets, onSecretFound } = await import('@/lib/secrets');
    const heard = vi.fn();
    const stop = onSecretFound(heard);
    expect(findSecret('rain')).toBe(true);
    expect(findSecret('rain')).toBe(false);
    stop();
    findSecret('turn');
    expect(heard.mock.calls).toEqual([['rain']]);
    expect(foundSecrets()).toEqual(['rain', 'turn']);

    vi.resetModules();
    expect((await import('@/lib/secrets')).foundSecrets()).toEqual(['rain', 'turn']);
  });

  it('asks only for what can be found in this version, and keeps what was found in the other', async () => {
    const { secretsFor } = await import('@/lib/secrets');
    const ids = (...args: Parameters<typeof secretsFor>) => secretsFor(...args).map(({ id }) => id);
    expect(ids('film', true, [])).not.toContain('combo');
    expect(ids('simple', false, [])).not.toContain('console');
    expect(ids('simple', false, [])).not.toContain('idle');
    expect(ids('simple', false, ['idle'])).toContain('idle');
  });

  it('ignores what it does not know in storage', async () => {
    window.localStorage.setItem('mk-secrets', '["rain","nonsense",4]');
    window.localStorage.setItem('mk-hints', 'not json');
    expect((await import('@/lib/secrets')).foundSecrets()).toEqual(['rain']);
    expect((await import('@/lib/hints')).hintWanted('keys')).toBe(true);
  });

  it('shows a hint four times at most, and never after it is learned', async () => {
    const { hintShown, hintWanted, learnHint } = await import('@/lib/hints');
    for (let i = 0; i < 3; i++) hintShown('keys');
    expect(hintWanted('keys')).toBe(true);
    hintShown('keys');
    expect(hintWanted('keys')).toBe(false);
    learnHint('cut');
    expect(hintWanted('cut')).toBe(false);
  });
});
