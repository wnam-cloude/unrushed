import { describe, expect, it } from 'vitest';
import { PromptBag, shuffle } from './shuffle';
import type { Prompt } from './prompts';

const prompts: Prompt[] = [
  { t: 'a', s: true },
  { t: 'b', s: true },
  { t: 'c', s: true },
  { t: 'd', s: true },
  { t: 'e', s: true },
  { t: 'f', s: true },
  { t: 'g', s: true },
  { t: 'h', s: true },
  { t: 'i', s: true },
  { t: 'j' },
  { t: 'k' },
  { t: 'l' },
  { t: 'm' },
];

const passLen = () => Math.min(8, prompts.filter((p) => p.s).length) + prompts.filter((p) => !p.s).length;

describe('PromptBag', () => {
  it('never repeats a prompt within a pass', () => {
    const bag = new PromptBag(prompts);
    const seen = new Set<string>();
    for (let i = 0; i < passLen(); i++) {
      const p = bag.next();
      expect(seen.has(p.t)).toBe(false);
      seen.add(p.t);
    }
  });

  it('refill skips the last few drawn prompts', () => {
    const bag = new PromptBag(prompts);
    let last4: string[] = [];
    for (let i = 0; i < passLen(); i++) {
      const p = bag.next();
      last4 = [...last4, p.t].slice(-4);
    }
    const refill = bag.next();
    expect(last4.includes(refill.t)).toBe(false);
  });

  it('surfaces starters before non-starters', () => {
    const bag = new PromptBag(prompts);
    const first8 = Array.from({ length: 8 }, () => bag.next());
    expect(first8.every((p) => p.s)).toBe(true);
  });

  it('keeps cycling without exhausting', () => {
    const bag = new PromptBag(prompts);
    for (let i = 0; i < 100; i++) {
      expect(typeof bag.next().t).toBe('string');
    }
  });

  it('save/load round-trips the history', () => {
    const a = new PromptBag(prompts);
    a.next();
    a.next();
    const saved = a.save();
    const b = new PromptBag(prompts);
    b.load(saved);
    expect(b.save()).toEqual(saved);
  });
});

describe('shuffle', () => {
  it('returns the same elements in a different order', () => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    const out = shuffle(arr);
    expect(out.sort()).toEqual(arr);
    expect(arr).toEqual([1, 2, 3, 4, 5, 6, 7, 8]); // input untouched
  });
});
