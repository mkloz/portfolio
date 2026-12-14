// @vitest-environment jsdom

import { describe, expect, it } from 'vitest';

import { createOdometer } from '@/pages/cinematic/home/odometer';

describe('rolling counters', () => {
  it('gives each digit a wheel, keeps separators as text, and reads as the number', () => {
    const element = document.createElement('div');
    createOdometer(element).set('1,024');
    expect(element.querySelector('.cin-sr')?.textContent).toBe('1,024');
    const face = element.querySelector('.odo');
    expect(face?.getAttribute('aria-hidden')).toBe('true');
    expect(element.querySelectorAll('.odo-w')).toHaveLength(4);
    expect(face?.children[1]?.textContent).toBe(',');
  });

  it('turns the same wheels while the digits fit, and lays out new ones when they do not', () => {
    const element = document.createElement('div');
    const odometer = createOdometer(element);
    odometer.set('038');
    const wheels = [...element.querySelectorAll('.odo-w')];
    odometer.set('047');
    expect([...element.querySelectorAll('.odo-w')]).toEqual(wheels);
    expect(element.querySelector('.cin-sr')?.textContent).toBe('047');
    odometer.set('1,000');
    expect(element.querySelectorAll('.odo-w')).toHaveLength(4);
    expect(element.querySelector('.odo-w')).not.toBe(wheels[0]);
  });
});
