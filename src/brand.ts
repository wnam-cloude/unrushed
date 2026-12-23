// Brand + pricing config. The name is isolated here so a clearance-driven
// rename is a one-file change plus icons/manifest. In the UI we only show `wordmark`.
export const BRAND = {
  name: 'Unrushed',
  wordmark: 'unrushed',
  // Store-listing tagline only. Never rendered inside the app.
  tagline: 'Speaking practice, unrushed.',
};

// One-time Pro unlock. Entitlement lives in `settings.pro` (on-device only).
// All metrics are always computed and stored locally; the free-tier gate is
// display-only, so unlocking reveals values instantly without recomputing.
export const PRICING = {
  product: 'Pro',
  price: '$4.99',
  // Hosted one-time checkout (Stripe Payment Link, Lemon Squeezy, Gumroad…).
  // Leave empty in this preview build: the unlock flow is exercised locally
  // with no charge. See src/features/pro/purchase.ts for the integration point.
  checkoutUrl: '',
};
