// @ts-check
// Functions 2027 Ep07: payment rules. The merchant's rules live as JSON on the payment customization itself
// ($app:payment-rules / function-configuration), for example:
// {
//   "hide":   [{"method": "Cash on Delivery", "overTotal": 500},          // shop currency (USD here)
//              {"method": "Cash on Delivery", "countries": ["CA"]}],
//   "rename": [{"method": "Bank Deposit", "to": "Bank transfer (within 3 days)"}],
//   "first":  "Bank Deposit"
// }

/**
 * @typedef {import("../generated/api").CartPaymentMethodsTransformRunInput} CartPaymentMethodsTransformRunInput
 * @typedef {import("../generated/api").CartPaymentMethodsTransformRunResult} CartPaymentMethodsTransformRunResult
 * @typedef {import("../generated/api").Operation} Operation
 */

const has = (name, part) => name.toLowerCase().includes(String(part).toLowerCase());

/**
 * @param {CartPaymentMethodsTransformRunInput} input
 * @returns {CartPaymentMethodsTransformRunResult}
 */
export function cartPaymentMethodsTransformRun(input) {
  const rules = input.paymentCustomization?.metafield?.jsonValue ?? {};
  // The cart total is in the buyer's currency; thresholds are in the shop's currency -> convert them.
  const total = Number(input.cart.cost.totalAmount.amount);
  const rate = Number(input.presentmentCurrencyRate);
  // Early checkout runs can come without an address: then countries are unknown and country rules don't fire.
  const countries = input.cart.deliveryGroups.map((g) => g.deliveryAddress?.countryCode).filter(Boolean);

  /** @type {Operation[]} */
  const operations = [];
  const hidden = new Set();

  // Rule 1: hide a method above a cart total, or for some countries.
  for (const rule of rules.hide ?? []) {
    const tooBig = rule.overTotal != null && total > rule.overTotal * rate;
    const blockedCountry = (rule.countries ?? []).some((c) => countries.includes(c));
    if (!tooBig && !blockedCountry) continue;
    for (const method of input.paymentMethods) {
      if (has(method.name, rule.method) && !hidden.has(method.id)) {
        operations.push({paymentMethodHide: {paymentMethodId: method.id}});
        hidden.add(method.id);
      }
    }
  }

  // Rule 2: rename (methods with a logo, like Shop Pay or wallets, can't be renamed — Shopify ignores those).
  for (const rule of rules.rename ?? []) {
    const method = input.paymentMethods.find((m) => has(m.name, rule.method) && !hidden.has(m.id));
    if (method) operations.push({paymentMethodRename: {paymentMethodId: method.id, name: rule.to}});
  }

  // Rule 3: move one method to the top of the list.
  if (rules.first) {
    const method = input.paymentMethods.find((m) => has(m.name, rules.first) && !hidden.has(m.id));
    if (method) operations.push({paymentMethodMove: {paymentMethodId: method.id, index: 0}});
  }

  return {operations};
}
