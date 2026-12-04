// @ts-check

/**
 * @typedef {import("../generated/api").CartTransformRunInput} CartTransformRunInput
 * @typedef {import("../generated/api").CartTransformRunResult} CartTransformRunResult
 * @typedef {import("../generated/api").Operation} Operation
 */

const MAX_QUANTITY = 2000; // Shopify's limit for expanded and merged quantities

/**
 * Two jobs in one Function (one cart transform per app):
 *  1. lineExpand - a bundle variant with a custom.bundle metafield becomes its components,
 *     and the bundle price is split across them.
 *  2. linesMerge - the merge rules stored on the cart transform's own metafield turn
 *     separate component lines into one parent line with a percentage off.
 * @param {CartTransformRunInput} input
 * @returns {CartTransformRunResult}
 */
export function cartTransformRun(input) {
  /** @type {Operation[]} */
  const operations = [];

  // 1. EXPAND: "Night Skincare Kit" -> Retinol serum + Face oil + Roller
  for (const line of input.cart.lines) {
    const variant = line.merchandise;
    if (variant.__typename !== "ProductVariant" || !variant.bundle) continue;
    const components = variant.bundle.jsonValue?.components ?? [];
    if (components.length === 0) continue;
    if (components.some((c) => c.qty * line.quantity > MAX_QUANTITY)) continue;

    const bundlePrice = Number(line.cost.amountPerQuantity.amount);
    operations.push({
      lineExpand: {
        cartLineId: line.id,
        expandedCartItems: splitPrice(bundlePrice, components).map((c) => ({
          merchandiseId: c.id,
          quantity: c.qty,
          price: { adjustment: { fixedPricePerUnit: { amount: c.price } } },
        })),
      },
    });
  }

  // 2. MERGE: Niacinamide serum + Retinol serum -> "Serum Duo" at 15% off
  const rules = input.cartTransform.mergeRules?.jsonValue?.merges ?? [];
  for (const rule of rules) {
    const lines = rule.components.map((id) =>
      input.cart.lines.find(
        (l) => l.merchandise.__typename === "ProductVariant" && l.merchandise.id === id,
      ),
    );
    if (lines.some((l) => !l)) continue; // every component must be in the cart

    const sets = Math.min(MAX_QUANTITY, ...lines.map((l) => l.quantity));
    operations.push({
      linesMerge: {
        parentVariantId: rule.parent,
        title: rule.title,
        cartLines: lines.map((l) => ({ cartLineId: l.id, quantity: sets })),
        price: { percentageDecrease: { value: rule.percentOff } },
      },
    });
  }

  return { operations };
}

/**
 * Split the bundle price across the components by their retail weights.
 * Rounding each share to cents can lose or gain a cent, so the LAST component
 * takes whatever is left: the shares always add up to the bundle price exactly.
 */
export function splitPrice(bundlePrice, components) {
  const retailTotal = components.reduce((sum, c) => sum + c.retail * c.qty, 0);
  let left = Math.round(bundlePrice * 100); // work in cents
  return components.map((c, i) => {
    const last = i === components.length - 1;
    const cents = last
      ? Math.round(left / c.qty)
      : Math.round(((bundlePrice * c.retail) / retailTotal) * 100);
    left -= cents * c.qty;
    return { ...c, price: (cents / 100).toFixed(2) };
  });
}
