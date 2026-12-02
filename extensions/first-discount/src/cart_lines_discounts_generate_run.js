import {
  DiscountClass,
  ProductDiscountSelectionStrategy,
} from '../generated/api';

/**
 * @typedef {import("../generated/api").CartInput} RunInput
 * @typedef {import("../generated/api").CartLinesDiscountsGenerateRunResult} CartLinesDiscountsGenerateRunResult
 */

const PERCENT_OFF = 10;
const NO_DISCOUNT = {operations: []};

/**
 * 10% off every cart line whose product is tagged "sale-10".
 * @param {RunInput} input
 * @returns {CartLinesDiscountsGenerateRunResult}
 */
export function cartLinesDiscountsGenerateRun(input) {
  // 1. Only run when the merchant's discount includes the PRODUCT class.
  if (!input.discount.discountClasses.includes(DiscountClass.Product)) {
    return NO_DISCOUNT;
  }

  // 2. Keep the lines whose product has the sale-10 tag.
  const targets = input.cart.lines
    .filter(
      (line) =>
        line.merchandise.__typename === 'ProductVariant' &&
        line.merchandise.product.hasAnyTag,
    )
    .map((line) => ({cartLine: {id: line.id}}));

  console.log(`sale-10 lines: ${targets.length} of ${input.cart.lines.length}`);

  if (targets.length === 0) {
    return NO_DISCOUNT;
  }

  // 3. Tell Shopify what to discount. Shopify applies it.
  return {
    operations: [
      {
        productDiscountsAdd: {
          candidates: [
            {
              message: `${PERCENT_OFF}% OFF SALE`,
              targets,
              value: {percentage: {value: PERCENT_OFF}},
            },
          ],
          selectionStrategy: ProductDiscountSelectionStrategy.First,
        },
      },
    ],
  };
}
