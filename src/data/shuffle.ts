import type { Prompt } from './prompts';

// Shuffle-bag with no repeats until the bag is exhausted. Starter prompts
// always come out first (gentle ramp), then the rest. History is persisted so
// no-repeat survives reloads without ever repeating the last few.
export class PromptBag {
  private all: Prompt[] = [];
  private starters: Prompt[] = [];
  private rest: Prompt[] = [];
  private history: string[] = [];

  constructor(prompts: Prompt[]) {
    this.all = prompts;
    this.starters = shuffle(prompts.filter((p) => p.s)).slice(0, 8);
    this.rest = shuffle(prompts.filter((p) => !p.s));
  }

  next(): Prompt {
    // Prefer starters while any remain.
    if (this.starters.length > 0) {
      const p = this.starters.pop()!;
      this.push(p);
      return p;
    }
    // When the rest run out, refill from the full set minus the recent few.
    if (this.rest.length === 0) this.rest = shuffle(this.remaining());
    const p = this.rest.pop()!;
    this.push(p);
    return p;
  }

  private remaining(): Prompt[] {
    const seen = new Set(this.history.slice(-4));
    return this.all.filter((p) => !seen.has(p.t));
  }

  private push(p: Prompt) {
    this.history.push(p.t);
    if (this.history.length > 32) this.history.shift();
  }

  save(): string[] {
    return [...this.history];
  }

  load(saved: string[] | null) {
    this.history = (saved ?? []).slice(-32);
  }
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
