import {DiscountClass, OrderDiscountSelectionStrategy} from '../generated/api';

/**
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

// Spend more, save more. Ep04 moves these numbers into a metafield.
export const TIERS = [
  {minimum: 100, percentage: 5},
  {minimum: 150, percentage: 10},
];

/**
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  // Only act if the merchant gave this discount the ORDER class.
  if (!input.cart.lines.length || !input.discount.discountClasses.includes(DiscountClass.Order)) {
    return {operations: []};
  }

  return {
    operations: [
      {
        orderDiscountsAdd: {
          // One candidate per tier. Shopify checks each condition against the order subtotal...
          candidates: TIERS.map((tier) => ({
            message: `${tier.percentage}% OFF ORDERS OVER $${tier.minimum}`,
            targets: [{orderSubtotal: {excludedCartLineIds: []}}],
            value: {percentage: {value: tier.percentage}},
            conditions: [{orderMinimumSubtotal: {minimumAmount: tier.minimum, excludedCartLineIds: []}}],
          })),
          // ...and MAXIMUM applies the biggest one that qualifies (FIRST would take the first in the list).
          selectionStrategy: OrderDiscountSelectionStrategy.Maximum,
        },
      },
    ],
  };
}
