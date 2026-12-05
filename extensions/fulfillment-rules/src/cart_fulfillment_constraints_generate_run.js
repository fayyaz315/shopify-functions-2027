// @ts-check

/**
 * @typedef {import("../generated/api").CartFulfillmentConstraintsGenerateRunInput} CartFulfillmentConstraintsGenerateRunInput
 * @typedef {import("../generated/api").CartFulfillmentConstraintsGenerateRunResult} CartFulfillmentConstraintsGenerateRunResult
 */

const product = (line) =>
  line.merchandise.__typename === "ProductVariant" ? line.merchandise.product : null;

/**
 * Two fulfillment rules (tags + location names come from the rule's metafield via input_variables):
 * 1. fragile products must ship from the named location(s), e.g. "Warehouse"
 * 2. products tagged as a set must ship together, from ONE location
 * If an item isn't stocked where a rule sends it, checkout shows no shipping rates - so keep stock in sync.
 * @param {CartFulfillmentConstraintsGenerateRunInput} input
 * @returns {CartFulfillmentConstraintsGenerateRunResult}
 */
export function cartFulfillmentConstraintsGenerateRun(input) {
  const lines = input.cart.deliverableLines;
  const operations = [];

  // 1. fragile -> only from the packing location
  const fragile = lines.filter((l) => product(l)?.fragile);
  const locationIds = input.locations.map((loc) => loc.id);
  if (fragile.length > 0 && locationIds.length > 0) {
    operations.push({
      deliverableLinesMustFulfillFromAdd: {
        deliverableLineIds: fragile.map((l) => l.id),
        locationIds,
      },
    });
  } else if (fragile.length > 0) {
    // a typo in the location name must not block checkout: skip the rule and leave a log line
    console.error("fragile items in cart, but no location matches fragileLocations - rule skipped");
  }

  // 2. sets -> one shipment from the same location
  const together = lines.filter((l) => product(l)?.shipTogether);
  if (together.length > 1) {
    operations.push({
      deliverableLinesMustFulfillFromSameLocationAdd: {
        deliverableLineIds: together.map((l) => l.id),
      },
    });
  }

  return { operations };
}
