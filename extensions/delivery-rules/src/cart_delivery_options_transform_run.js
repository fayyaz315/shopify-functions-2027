// @ts-check

/**
 * @typedef {import("../generated/api").CartDeliveryOptionsTransformRunInput} CartDeliveryOptionsTransformRunInput
 * @typedef {import("../generated/api").CartDeliveryOptionsTransformRunResult} CartDeliveryOptionsTransformRunResult
 * @typedef {import("../generated/api").Operation} Operation
 */

// Shopify Functions 2027 Ep06: one Delivery Customization, three rules, all read from the
// customization's own JSON metafield ($app:delivery-rules / function-configuration):
// {
//   "hideForPoBox":  "Express",                                    // title contains -> hidden for PO Box addresses
//   "renames":       [{ "country": "US", "from": "Standard", "to": "Standard - 3 to 5 business days" }],
//   "cheapestFirst": true                                          // shipping options sorted by price
// }

const PO_BOX = /\b(p\.?\s*o\.?\s*box|post\s+office\s+box)\b/i;

/**
 * @param {CartDeliveryOptionsTransformRunInput} input
 * @returns {CartDeliveryOptionsTransformRunResult}
 */
export function cartDeliveryOptionsTransformRun(input) {
  const config = input.deliveryCustomization?.metafield?.jsonValue ?? {};
  /** @type {Operation[]} */
  const operations = [];

  for (const group of input.cart.deliveryGroups) {
    const address = group.deliveryAddress;
    const street = `${address?.address1 ?? ""} ${address?.address2 ?? ""}`;
    const isPoBox = PO_BOX.test(street);

    // Rule 1: no express couriers to PO boxes.
    const hidden = new Set();
    if (isPoBox && config.hideForPoBox) {
      for (const option of group.deliveryOptions) {
        if (option.title?.toLowerCase().includes(config.hideForPoBox.toLowerCase())) {
          hidden.add(option.handle);
          operations.push({ deliveryOptionHide: { deliveryOptionHandle: option.handle } });
        }
      }
    }

    // Rule 2: rename an option for one country.
    for (const rule of config.renames ?? []) {
      if (address?.countryCode !== rule.country) continue;
      for (const option of group.deliveryOptions) {
        if (option.title === rule.from && !hidden.has(option.handle)) {
          operations.push({ deliveryOptionRename: { deliveryOptionHandle: option.handle, title: rule.to } });
        }
      }
    }

    // Rule 3: cheapest shipping option first (never push a pricier option to the top).
    if (config.cheapestFirst) {
      const shipping = group.deliveryOptions
        .filter((o) => o.deliveryMethodType === "SHIPPING" && !hidden.has(o.handle))
        .sort((a, b) => Number(a.cost.amount) - Number(b.cost.amount));
      shipping.forEach((option, index) => {
        operations.push({ deliveryOptionMove: { deliveryOptionHandle: option.handle, index } });
      });
    }
  }

  return { operations };
}
