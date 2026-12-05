// @ts-check

/**
 * @typedef {import("../generated/api").CartValidationsGenerateRunInput} CartValidationsGenerateRunInput
 * @typedef {import("../generated/api").CartValidationsGenerateRunResult} CartValidationsGenerateRunResult
 */

const PO_BOX = /\bp\.?\s*o\.?\s*box\b|\bpost\s+office\s+box\b/i;
const tagged = (line, tag) => line.merchandise.product?.hasTags.some((t) => t.tag === tag && t.hasTag) ?? false;

/**
 * Three checkout rules, settings from the validation's own JSON metafield:
 * 1. at most `maxPerOrder` of each product tagged limit-3   (this cart only: a Function can't see past orders)
 * 2. a minimum subtotal                                       (checked once the buyer is in checkout)
 * 3. no PO Box delivery address when the cart has a product tagged heavy
 * @param {CartValidationsGenerateRunInput} input
 * @returns {CartValidationsGenerateRunResult}
 */
export function cartValidationsGenerateRun(input) {
  const rules = input.validation.metafield?.jsonValue ?? {};
  const step = input.buyerJourney.step;
  const errors = [];

  // 1. quantity limit: every step, so the cart page shows it too
  const max = rules.maxPerOrder ?? 3;
  for (const line of input.cart.lines) {
    if (tagged(line, "limit-3") && line.quantity > max) {
      errors.push({
        message: `${line.merchandise.product.title}: limit ${max} per order. Remove ${line.quantity - max} to continue.`,
        target: "$.cart",
      });
    }
  }

  // 2. minimum order: only in checkout (not while the cart is still being filled)
  const min = Number(rules.minSubtotal ?? 0) * Number(input.presentmentCurrencyRate);
  const subtotal = Number(input.cart.cost.subtotalAmount.amount);
  const cur = input.cart.cost.subtotalAmount.currencyCode;
  if (min > 0 && step !== "CART_INTERACTION" && subtotal < min) {
    errors.push({
      message: `Minimum order is ${min.toFixed(2)} ${cur}. Add ${(min - subtotal).toFixed(2)} ${cur} more to check out.`,
      target: "$.cart",
    });
  }

  // 3. heavy items: no PO Box, error on the address field
  if (rules.noPoBoxForHeavy && input.cart.lines.some((l) => tagged(l, "heavy"))) {
    input.cart.deliveryGroups.forEach((group, i) => {
      const a = group.deliveryAddress;
      if (a && PO_BOX.test(`${a.address1 ?? ""} ${a.address2 ?? ""}`)) {
        errors.push({
          message: "Heavy items can't ship to a PO Box. Please use a street address.",
          target: `$.cart.deliveryGroups[${i}].deliveryAddress.address1`,
        });
      }
    });
  }

  return { operations: [{ validationAdd: { errors } }] };
}
