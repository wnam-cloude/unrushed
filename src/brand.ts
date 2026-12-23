// Brand config. The name is isolated here so a clearance-driven rename is a
// one-file change plus icons/manifest. In the UI we only ever show `wordmark`.
export const BRAND = {
  name: 'Unrushed',
  wordmark: 'unrushed',
  // Store-listing tagline only. Never rendered inside the app.
  tagline: 'Speaking practice, unrushed.',
};

// Preview build: everything is unlocked. Payments/watermark come later.
// Gating is display-only everywhere it appears so unlocking never re-computes
// anything — all metrics are always computed locally and stored with the round.
export const IS_PRO = true;
