# shopify-functions-2027
Free code for the **Shopify Functions 2027** YouTube course (API version **2027-01**, JavaScript). Every Function here ran on a
real development store, and every episode has its own git tag (`ep01` … `ep09`), so you can check out the code exactly as
it was in the video.

Playlist: **Shopify Functions 2027** on YouTube (9 episodes, plus Shorts in "Shopify Functions 2027 Shorts").

| Ep | Topic | Function (folder in `extensions/`) | API / target | Tag |
|---|---|---|---|---|
| 01 | What Shopify Functions are + all 9 Function APIs | `functions-check` | Discount | `ep01` |
| 02 | Your first Function: 10% off products tagged `sale-10` | `first-discount` | `cart.lines.discounts.generate.run` | `ep02` |
| 03 | Tiered order discount + free express shipping | `spend-tiers` | lines + delivery discount targets | `ep03` |
| 04 | Volume tiers the merchant edits in the admin (metafield + UI extension) | `volume-tiers`, `volume-tiers-ui` | Discount + admin UI extension | `ep04` |
| 05 | Bundles and mix-and-match | `bundle-builder` | `cart.transform.run` | `ep05` |
| 06 | Hide / rename / reorder shipping methods | `delivery-rules` | `cart.delivery-options.transform.run` | `ep06` |
| 07 | Hide / rename / reorder payment methods | `payment-rules` | `cart.payment-methods.transform.run` | `ep07` |
| 08 | Cart and checkout validation (limit per order, minimum order, no PO Box) | `checkout-rules` | `cart.validations.generate.run` | `ep08` |
| 09 | Fulfillment constraints: fragile items ship from the Warehouse, gift sets ship together (finale) | `fulfillment-rules` | `cart.fulfillment-constraints.generate.run` | `ep09` |

Videos: [Ep01](https://youtu.be/kxX6LUc1f70) · [Ep02](https://youtu.be/qJtDdPgktns) · [Ep03](https://youtu.be/CpVIC-gykpY) ·
[Ep04](https://youtu.be/4Fcea8_852I) · [Ep05](https://youtu.be/82AWOVxKd5s) · [Ep06](https://youtu.be/rIeD8DCj9Jk) ·
[Ep07](https://youtu.be/LiDad_h57a4) · [Ep08](https://youtu.be/Af-AjVeooW4) · [Ep09 (finale)](https://youtu.be/H18WPAJc0nw)

## Use a Function in your own app
1. Copy `extensions/<name>` into your Shopify app (`shopify app init`, any template).
2. Add the access scope the episode names to your app's TOML (for example `write_fulfillment_constraint_rules`).
3. `shopify app dev`, then activate the Function with the mutation from the episode (for example
   `fulfillmentConstraintRuleCreate(functionHandle: "fulfillment-rules", …)`) and its JSON settings metafield.

## Run them without a store
`npm install`, then `shopify app function build --path extensions/<name>` and
`shopify app function run --path extensions/<name> --input extensions/<name>/tests/input/<file>.json --export <export>`.
The `tests/fixtures` are real Function logs from the dev store; `npm test` replays them with Vitest. The GitHub Actions
workflow does both on Linux (handy on Windows PCs where Smart App Control blocks `function-runner.exe`).

## Notes
- Every extension pins `api_version = "2027-01"` and uses `input_variables` per target (the 2027-01 replacement for
  `[extensions.input.variables]`).
- Custom apps with Functions need Shopify Plus in production; development stores and App Store apps work on any plan.

MIT licence.
