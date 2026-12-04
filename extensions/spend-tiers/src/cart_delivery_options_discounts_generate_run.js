import {DeliveryDiscountSelectionStrategy, DeliveryMethod, DiscountClass} from '../generated/api';

/**
 * @typedef {import("../generated/api").DeliveryInput} RunInput
 * @typedef {import("../generated/api").CartDeliveryOptionsDiscountsGenerateRunResult} CartDeliveryOptionsDiscountsGenerateRunResult
 */

export const FREE_EXPRESS_MINIMUM = 150;

/**
 * @param {RunInput} input
 * @returns {CartDeliveryOptionsDiscountsGenerateRunResult}
 */
export function cartDeliveryOptionsDiscountsGenerateRun(input) {
  if (!input.discount.discountClasses.includes(DiscountClass.Shipping)) {
    return {operations: []};
  }

  // Delivery candidates have no conditions field, so we check the subtotal ourselves.
  const subtotal = Number(input.cart.cost.subtotalAmount.amount);
  if (subtotal < FREE_EXPRESS_MINIMUM) {
    return {operations: []};
  }

  // Target only the Express option in each delivery group (not the whole group).
  const targets = input.cart.deliveryGroups.flatMap((group) =>
    group.deliveryOptions
      .filter((option) => option.deliveryMethodType === DeliveryMethod.Shipping && /express/i.test(option.title || ''))
      .map((option) => ({deliveryOption: {handle: option.handle}})),
  );

  if (!targets.length) {
    return {operations: []};
  }

  return {
    operations: [
      {
        deliveryDiscountsAdd: {
          candidates: [
            {
              message: `FREE EXPRESS OVER $${FREE_EXPRESS_MINIMUM}`,
              targets,
              value: {percentage: {value: 100}},
            },
          ],
          selectionStrategy: DeliveryDiscountSelectionStrategy.All,
        },
      },
    ],
  };
}
