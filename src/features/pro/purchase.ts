import { PRICING } from '../../brand';

export interface PurchaseResult {
  unlocked: boolean;
  external?: boolean;
}

// Single integration point for real payments.
// - With PRICING.checkoutUrl set, open the hosted one-time checkout; unlocking
//   then happens on confirmation (license/key hand-off — next integration).
// - In this preview build (no provider configured) it returns unlocked: true so
//   the full free → Pro experience can be used with no charge.
export async function purchasePro(): Promise<PurchaseResult> {
  if (PRICING.checkoutUrl) {
    window.open(PRICING.checkoutUrl, '_blank', 'noopener,noreferrer');
    return { unlocked: false, external: true };
  }
  return { unlocked: true };
}
