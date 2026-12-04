import {DiscountClass, ProductDiscountSelectionStrategy} from '../generated/api';

/**
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

// Used only when the merchant has not saved any settings yet.
const DEFAULT_TIERS = [
  {minQuantity: 3, percentage: 5},
  {minQuantity: 5, percentage: 10},
  {minQuantity: 10, percentage: 15},
];

/**
 * Volume discount: the more units of one product line, the bigger the percentage.
 * The tiers live in a JSON metafield on the discount ($app:function-configuration),
 * written by the admin UI extension volume-tiers-ui.
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  if (!input.discount.discountClasses.includes(DiscountClass.Product)) {
    return {operations: []};
  }

  const config = input.discount.metafield?.jsonValue ?? {};
  const tiers = (Array.isArray(config.tiers) && config.tiers.length ? config.tiers : DEFAULT_TIERS)
    .filter((t) => t.minQuantity > 0 && t.percentage > 0)
    .sort((a, b) => b.minQuantity - a.minQuantity); // biggest tier first
  const limitToCollections = Array.isArray(config.collectionIds) && config.collectionIds.length > 0;

  const candidates = [];
  for (const line of input.cart.lines) {
    if (line.merchandise.__typename !== 'ProductVariant') continue;
    if (limitToCollections && !line.merchandise.product.inAnyCollection) continue;
    const tier = tiers.find((t) => line.quantity >= t.minQuantity);
    if (!tier) continue;
    candidates.push({
      message: `BUY ${tier.minQuantity}+ SAVE ${tier.percentage}%`,
      targets: [{cartLine: {id: line.id}}],
      value: {percentage: {value: tier.percentage}},
    });
  }

  if (!candidates.length) return {operations: []};
  return {
    operations: [
      {productDiscountsAdd: {candidates, selectionStrategy: ProductDiscountSelectionStrategy.All}},
    ],
  };
}
