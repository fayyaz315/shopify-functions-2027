import "@shopify/ui-extensions/preact";
import {render} from "preact";
import {useState, useEffect, useMemo} from "preact/hooks";

// Admin UI for the volume-tiers discount Function.
// Saves {tiers, collectionIds} as JSON in the discount metafield $app:function-configuration.
// The Function reads it twice: tiers via discount.metafield.jsonValue, collectionIds via input_variables.
const DEFAULT_TIERS = [
  {minQuantity: 3, percentage: 5},
  {minQuantity: 5, percentage: 10},
  {minQuantity: 10, percentage: 15},
];

export default async () => {
  render(<App />, document.body);
};

function App() {
  const {i18n} = shopify;
  const {loading, tiers, initialTiers, setTier, save, reset, collections, initialCollections,
    appliesTo, onAppliesToChange, pickCollections, removeCollection} = useSettings();
  const [error, setError] = useState();

  // The Function only returns product discounts, so the discount is always class "product".
  const classes = shopify.discounts?.discountClasses?.value ?? [];
  useEffect(() => {
    if (classes.length !== 1 || classes[0] !== "product") shopify.discounts?.updateDiscountClasses?.(["product"]);
  }, [classes.join(",")]);

  if (loading) return <s-text>{i18n.translate("loading")}</s-text>;

  return (
    <s-function-settings
      onSubmit={(event) => {
        event.waitUntil?.(save().then((r) => setError(r?.type === "error" ? i18n.translate("error") : undefined)));
      }}
      onReset={reset}
    >
      <s-heading>{i18n.translate("title")}</s-heading>
      <s-section>
        <s-stack gap="base">
          {error ? <s-banner tone="critical">{error}</s-banner> : null}
          <s-text color="subdued">{i18n.translate("help")}</s-text>
          {tiers.map((tier, i) => (
            <s-stack direction="inline" gap="base" alignItems="end" key={i}>
              <s-box inlineSize="200px">
                <s-number-field
                  label={`${i18n.translate("tier", {number: i + 1})} · ${i18n.translate("minQuantity")}`}
                  name={`tier${i}-min`}
                  value={String(tier.minQuantity)}
                  defaultValue={String(initialTiers[i].minQuantity)}
                  min={1}
                  max={999}
                  suffix={i18n.translate("units")}
                  onChange={(e) => setTier(i, "minQuantity", e.currentTarget.value)}
                />
              </s-box>
              <s-box inlineSize="200px">
                <s-number-field
                  label={i18n.translate("percentage")}
                  name={`tier${i}-pct`}
                  value={String(tier.percentage)}
                  defaultValue={String(initialTiers[i].percentage)}
                  min={0}
                  max={100}
                  suffix="%"
                  onChange={(e) => setTier(i, "percentage", e.currentTarget.value)}
                />
              </s-box>
            </s-stack>
          ))}
        </s-stack>
      </s-section>
      <s-section>
        <s-box display="none">
          <s-text-field label="" name="collectionsIds"
            value={collections.map(({id}) => id).join(",")}
            defaultValue={initialCollections.map(({id}) => id).join(",")} />
        </s-box>
        <s-stack gap="base">
          <s-stack direction="inline" alignItems="end" gap="base">
            <s-select label={i18n.translate("collections.appliesTo")} name="appliesTo" value={appliesTo}
              onChange={(e) => onAppliesToChange(e.currentTarget.value)}>
              <s-option value="all">{i18n.translate("collections.allProducts")}</s-option>
              <s-option value="collections">{i18n.translate("collections.collections")}</s-option>
            </s-select>
            {appliesTo === "all" ? null : (
              <s-button onClick={pickCollections}>{i18n.translate("collections.buttonLabel")}</s-button>
            )}
          </s-stack>
          {collections.map((c) => (
            <s-stack direction="inline" alignItems="center" justifyContent="space-between" key={c.id}>
              <s-text>{c.title}</s-text>
              <s-button variant="tertiary" onClick={() => removeCollection(c.id)}><s-icon type="x-circle" /></s-button>
            </s-stack>
          ))}
        </s-stack>
      </s-section>
    </s-function-settings>
  );
}

function useSettings() {
  const {applyMetafieldChange, data, resourcePicker, query} = shopify;
  const saved = useMemo(() => parse(data?.metafields?.find((m) => m.key === "function-configuration")?.value),
    [data?.metafields]);
  const [initialTiers, setInitialTiers] = useState(saved.tiers);
  const [tiers, setTiers] = useState(saved.tiers);
  const [initialCollections, setInitialCollections] = useState([]);
  const [collections, setCollections] = useState([]);
  const [appliesTo, setAppliesTo] = useState("all");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      if (!saved.collectionIds.length) return;
      setLoading(true);
      const r = await query(`query($ids: [ID!]!) { nodes(ids: $ids) { ... on Collection { id title } } }`,
        {variables: {ids: saved.collectionIds}});
      const list = (r?.data?.nodes ?? []).filter(Boolean);
      setInitialCollections(list);
      setCollections(list);
      setAppliesTo(list.length ? "collections" : "all");
      setLoading(false);
    })();
  }, [saved.collectionIds, query]);

  const setTier = (i, field, value) =>
    setTiers((prev) => prev.map((t, j) => (j === i ? {...t, [field]: Number(value)} : t)));

  const save = async () => {
    const result = await applyMetafieldChange({
      type: "updateMetafield",
      namespace: "$app",
      key: "function-configuration",
      value: JSON.stringify({tiers, collectionIds: appliesTo === "all" ? [] : collections.map(({id}) => id)}),
      valueType: "json",
    });
    if (result?.type === "success") {
      setInitialTiers(tiers);
      setInitialCollections(collections);
    }
    return result;
  };

  const reset = () => {
    setTiers(initialTiers);
    setCollections(initialCollections);
    setAppliesTo(initialCollections.length ? "collections" : "all");
  };

  const onAppliesToChange = (value) => {
    setAppliesTo(value);
    if (value === "all") setCollections([]);
  };

  const pickCollections = async () => {
    const selection = await resourcePicker({type: "collection", action: "select", multiple: true,
      selectionIds: collections.map(({id}) => ({id}))});
    if (selection) setCollections(selection);
  };

  const removeCollection = (id) => setCollections((prev) => prev.filter((c) => c.id !== id));

  return {loading, tiers, initialTiers, setTier, save, reset, collections, initialCollections,
    appliesTo, onAppliesToChange, pickCollections, removeCollection};
}

function parse(value) {
  try {
    const v = JSON.parse(value || "{}");
    const tiers = Array.isArray(v.tiers) && v.tiers.length === 3 ? v.tiers : DEFAULT_TIERS;
    return {tiers, collectionIds: Array.isArray(v.collectionIds) ? v.collectionIds : []};
  } catch {
    return {tiers: DEFAULT_TIERS, collectionIds: []};
  }
}
