import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, ClipboardCheck, LoaderCircle, RefreshCw, Save, Search } from "lucide-react";
import { AssetsAPI } from "../../api";
import { ALL_ASSET_TYPES, ASSET_CLASSES, ASSET_CLASS_TYPES } from "../../utils/asset-categories";

const PAGE_SIZE = 10;

const SURVEY_FIELDS = [
  ["asset_id", "Asset ID"],
  ["asset_class", "Asset class"],
  ["equipment_category", "Asset type / item"],
  ["equipment_name", "Equipment name"],
  ["brand", "Make / brand"],
  ["model", "Model"],
  ["serial_id", "Serial number"],
  ["asset_tag_number", "Asset tag"],
  ["purchase_date", "Purchase date"],
  ["purchased_from", "Purchased / transferred from"],
  ["premises", "Premises / store"],
  ["maintained_by", "Maintained by"],
  ["division", "Division / unit"],
  ["assigned_officer", "Assigned officer"],
  ["designation", "Designation"],
  ["processor", "Processor"],
  ["ram", "RAM"],
  ["storage", "Hard disk / storage"],
  ["operating_system", "Operating system"],
  ["ip_address", "IP address"],
  ["manufacturer", "Manufacturer"],
  ["material", "Material"],
  ["asset_size", "Size"],
  ["color", "Colour"],
  ["shape", "Shape"],
  ["total_cost", "Total cost"],
  ["warranty", "Warranty"],
  ["equipment_condition", "Condition"],
  ["operational_status", "Status"],
  ["remarks", "Remarks"],
  ["other_info", "Other information"],
];

const emptyValue = (value) => value === null || value === undefined ? "" : String(value);

function SurveyAssetCard({ item, onChange, readOnly }) {
  const baseline = item.baseline_values || {};
  const proposed = item.proposed_values || {};
  const different = (field) => emptyValue(baseline[field]) !== emptyValue(proposed[field]);
  const onValue = (field, value) => onChange({
    ...item,
    proposed_values: { ...proposed, [field]: value },
  });
  const onInventoryDetails = (text) => {
    try {
      const values = { ...proposed };
      delete values.inventory_details_text;
      onChange({ ...item, proposed_values: { ...values, inventory_details: JSON.parse(text) } });
    } catch {
      onChange({ ...item, proposed_values: { ...proposed, inventory_details_text: text } });
    }
  };

  return (
    <article className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border-main)]">
        <div>
          <h3 className="font-bold text-[var(--text-main)]">{baseline.asset_id || item.asset_id}</h3>
          <p className="text-xs text-[var(--text-muted)]">
            {baseline.equipment_name || "Asset"} · {baseline.division || "Unassigned"}
          </p>
        </div>
        {item.conflict && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-3.5 h-3.5" /> Changed since survey opened
          </span>
        )}
      </header>

      <div className="grid md:grid-cols-2">
        <section className="p-4 border-b md:border-b-0 md:border-r border-[var(--border-main)]">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Before / current record</h4>
          <dl className="space-y-2">
            {SURVEY_FIELDS.map(([field, label]) => (
              <div key={field} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 text-xs">
                <dt className="text-[var(--text-muted)]">{label}</dt>
                <dd className="break-words font-medium text-[var(--text-main)]">
                  {field === "operational_status" ? baseline[field] || baseline.status || "—" : baseline[field] || "—"}
                </dd>
              </div>
            ))}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3 text-xs">
              <dt className="text-[var(--text-muted)]">Additional asset-type details</dt>
              <dd className="whitespace-pre-wrap break-words font-mono text-[10px] text-[var(--text-main)]">
                {JSON.stringify(baseline.inventory_details || {}, null, 2)}
              </dd>
            </div>
          </dl>
        </section>

        <section className="p-4">
          <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">After survey / proposed</h4>
          <div className="grid sm:grid-cols-2 gap-3">
            {SURVEY_FIELDS.map(([field, label]) => (
              <label key={field} className={`block text-xs ${different(field) ? "text-indigo-700 dark:text-indigo-300" : "text-[var(--text-muted)]"}`}>
                <span className="mb-1 block font-semibold">{label}</span>
                <input
                  type={field === "purchase_date" ? "date" : field === "total_cost" ? "number" : "text"}
                  step={field === "total_cost" ? "0.01" : undefined}
                  value={emptyValue(proposed[field])}
                  disabled={readOnly || field === "asset_id"}
                  onChange={(event) => onValue(field, event.target.value)}
                  className="w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-2.5 py-2 text-[var(--text-main)] focus:border-indigo-500 focus:outline-none disabled:opacity-70"
                />
              </label>
            ))}
            <label className="block text-xs text-[var(--text-muted)] sm:col-span-2">
              <span className="mb-1 block font-semibold">Additional asset-type details (JSON)</span>
              <textarea
                rows={5}
                value={proposed.inventory_details_text ?? JSON.stringify(proposed.inventory_details || {}, null, 2)}
                disabled={readOnly}
                onChange={(event) => onInventoryDetails(event.target.value)}
                className="w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-2.5 py-2 font-mono text-[10px] text-[var(--text-main)] focus:border-indigo-500 focus:outline-none disabled:opacity-70"
              />
              {Object.prototype.hasOwnProperty.call(proposed, "inventory_details_text") && (
                <span className="mt-1 block text-rose-600">Enter valid JSON before submitting.</span>
              )}
            </label>
          </div>
        </section>
      </div>
    </article>
  );
}

export function AssetSurveyPage({ assets, onBack, onCompleted }) {
  const [surveys, setSurveys] = useState([]);
  const [activeSurvey, setActiveSurvey] = useState(null);
  const [items, setItems] = useState([]);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [description, setDescription] = useState("Annual Departmental Survey of Government Property");
  const [division, setDivision] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [surveySearch, setSurveySearch] = useState("");
  const [visibleSurveyCount, setVisibleSurveyCount] = useState(PAGE_SIZE);
  const [assetSearch, setAssetSearch] = useState("");
  const [assetClassFilter, setAssetClassFilter] = useState("");
  const [assetTypeFilter, setAssetTypeFilter] = useState("");
  const [assetDivisionFilter, setAssetDivisionFilter] = useState("");
  const [visibleAssetCount, setVisibleAssetCount] = useState(PAGE_SIZE);
  const [selectedSurveyItemId, setSelectedSurveyItemId] = useState(null);

  const divisions = useMemo(
    () => [...new Set(assets.map((asset) => asset.division).filter(Boolean))].sort(),
    [assets]
  );
  const filteredSurveys = useMemo(() => {
    const query = surveySearch.trim().toLowerCase();
    if (!query) return surveys;
    return surveys.filter((survey) =>
      [survey.description, survey.year, survey.division, survey.status]
        .some((value) => String(value ?? "").toLowerCase().includes(query))
    );
  }, [surveys, surveySearch]);
  const assetClasses = useMemo(
    () => [...new Set([
      ...ASSET_CLASSES,
      ...items.map((item) => item.baseline_values?.asset_class).filter(Boolean),
    ])].sort(),
    [items]
  );
  const assetTypes = useMemo(
    () => [...new Set([
      ...(assetClassFilter ? ASSET_CLASS_TYPES[assetClassFilter] || [] : ALL_ASSET_TYPES),
      ...items
        .filter((item) => !assetClassFilter || item.baseline_values?.asset_class === assetClassFilter)
        .map((item) => item.baseline_values?.equipment_category)
        .filter(Boolean),
    ])].sort(),
    [items, assetClassFilter]
  );
  const surveyDivisions = useMemo(
    () => [...new Set(items.map((item) => item.baseline_values?.division || "Unassigned"))].sort(),
    [items]
  );
  const filteredItems = useMemo(() => {
    const query = assetSearch.trim().toLowerCase();
    return items.filter((item) =>
      (!assetClassFilter || item.baseline_values?.asset_class === assetClassFilter)
      && (!assetTypeFilter || item.baseline_values?.equipment_category === assetTypeFilter)
      && (!assetDivisionFilter || (item.baseline_values?.division || "Unassigned") === assetDivisionFilter)
      && (!query || [
        item.baseline_values?.asset_id,
        item.asset_id,
        item.baseline_values?.equipment_name,
        item.baseline_values?.asset_class,
        item.baseline_values?.equipment_category,
        item.baseline_values?.division || "Unassigned",
      ].some((value) => String(value ?? "").toLowerCase().includes(query)))
    );
  }, [items, assetSearch, assetClassFilter, assetTypeFilter, assetDivisionFilter]);
  const selectedSurveyItem = filteredItems.find((item) => item.id === selectedSurveyItemId)
    || filteredItems[0]
    || null;

  const loadSurveys = async () => {
    setLoading(true);
    try {
      const response = await AssetsAPI.listSurveys();
      setSurveys(response.data);
    } catch (loadError) {
      setError(loadError?.response?.data?.error || "Failed to load surveys.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    AssetsAPI.listSurveys()
      .then((response) => {
        if (active) setSurveys(response.data);
      })
      .catch((loadError) => {
        if (active) setError(loadError?.response?.data?.error || "Failed to load surveys.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const openSurvey = async (surveyId) => {
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const response = await AssetsAPI.getSurvey(surveyId);
      setActiveSurvey(response.data.survey);
      const surveyItems = response.data.items.map((item) => ({
        ...item,
        expected_updated_at: item.baseline_values.updated_at,
        proposed_values: item.proposed_values || { ...item.baseline_values },
        conflict: new Date(item.current_values.updated_at).getTime() !== new Date(item.baseline_values.updated_at).getTime(),
      }));
      setItems(surveyItems);
      setSelectedSurveyItemId(surveyItems[0]?.id ?? null);
      setAssetSearch("");
      setAssetClassFilter("");
      setAssetTypeFilter("");
      setAssetDivisionFilter("");
      setVisibleAssetCount(PAGE_SIZE);
    } catch (loadError) {
      setError(loadError?.response?.data?.error || "Failed to open survey.");
    } finally {
      setLoading(false);
    }
  };

  const createSurvey = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const response = await AssetsAPI.createSurvey({ year, description, division });
      await loadSurveys();
      await openSurvey(response.data.id);
    } catch (createError) {
      setError(createError?.response?.data?.error || "Failed to start survey.");
    }
  };

  const applySurveyAsset = async () => {
    if (!selectedSurveyItem) return;
    setError("");
    setNotice("");
    const invalidJson = Object.prototype.hasOwnProperty.call(
      selectedSurveyItem.proposed_values,
      "inventory_details_text"
    );
    if (invalidJson) {
      setError("Fix invalid component / furniture JSON before submitting.");
      return;
    }
    const assetNumber = selectedSurveyItem.baseline_values?.asset_id || selectedSurveyItem.asset_id;
    if (!window.confirm(`Apply reviewed changes to ${assetNumber} only?`)) return;

    setSaving(true);
    try {
      const response = await AssetsAPI.submitSurvey(activeSurvey.id, {
        items: [{
          id: selectedSurveyItem.id,
          expected_updated_at: selectedSurveyItem.expected_updated_at,
          expected_values: selectedSurveyItem.baseline_values,
          values: selectedSurveyItem.proposed_values,
        }],
      });
      const currentValues = response.data.current_values;
      setItems((currentItems) => currentItems.map((item) => (
        item.id === selectedSurveyItem.id
          ? {
            ...item,
            baseline_values: currentValues,
            current_values: currentValues,
            proposed_values: currentValues,
            expected_updated_at: currentValues.updated_at,
            item_status: "Surveyed",
            conflict: false,
          }
          : item
      )));
      const surveyCompleted = response.data.survey_completed;
      setNotice(surveyCompleted
        ? "This asset was applied and the survey is complete."
        : `Changes for ${assetNumber} were applied. Select another asset to continue.`);
      if (surveyCompleted) setActiveSurvey({ ...activeSurvey, status: "Completed" });
      await loadSurveys();
      onCompleted?.();
    } catch (submitError) {
      const response = submitError?.response;
      if (response?.status === 409 && Array.isArray(response.data?.conflicts)) {
        const conflictById = new Map(response.data.conflicts.map((item) => [item.id, item]));
        setItems((currentItems) => currentItems.map((item) => {
          const conflict = conflictById.get(item.id);
          if (!conflict) return item;
          return {
            ...item,
            baseline_values: conflict.current_values,
            current_values: conflict.current_values,
            expected_updated_at: conflict.current_values.updated_at,
            conflict: true,
          };
        }));
        setError("Some records changed during the survey. Compare the refreshed left-side values with your proposed right-side values, resolve them, then submit again.");
      } else {
        setError(response?.data?.error || "Failed to submit survey.");
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading && !surveys.length && !activeSurvey) {
    return <div className="py-16 text-center text-sm text-[var(--text-muted)]">Loading surveys…</div>;
  }

  if (activeSurvey) {
    const editable = activeSurvey.status === "Open";
    const visibleItems = filteredItems.slice(0, visibleAssetCount);
    const surveyedCount = items.filter((item) => item.item_status === "Surveyed").length;
    return (
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <button onClick={() => { setActiveSurvey(null); loadSurveys(); }} className="rounded-lg border border-[var(--border-main)] p-2 text-[var(--text-muted)] hover:text-[var(--text-main)]" title="Back to surveys">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">Board of Survey · {activeSurvey.year}</p>
              <h2 className="text-xl font-bold text-[var(--text-main)]">{activeSurvey.description}</h2>
              <p className="text-sm text-[var(--text-muted)]">{activeSurvey.division} · {activeSurvey.supervisor || "Supervisor"} · {surveyedCount}/{items.length} assets applied</p>
            </div>
          </div>
          {editable && selectedSurveyItem && (
            <button onClick={applySurveyAsset} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Apply this asset only
            </button>
          )}
        </header>
        {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}
        {notice && <p className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</p>}
        {items.length === 0 ? (
          <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-8 text-center text-sm text-[var(--text-muted)]">
            No assets were assigned to this division when the survey started.
          </div>
        ) : (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)]">
            <aside className="space-y-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-4 lg:sticky lg:top-4">
              <div>
                <h3 className="font-bold text-[var(--text-main)]">Survey assets</h3>
                <p className="mt-1 text-xs text-[var(--text-muted)]">{items.length} assets in this survey</p>
              </div>
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={assetSearch}
                  onChange={(event) => {
                    setAssetSearch(event.target.value);
                    setVisibleAssetCount(PAGE_SIZE);
                  }}
                  placeholder="Search asset number, class, or type..."
                  aria-label="Search survey assets by asset number, class, or type"
                  className="w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] py-2 pl-9 pr-3 text-sm text-[var(--text-main)]"
                />
              </label>
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                Asset class
                <select
                  value={assetClassFilter}
                  onChange={(event) => {
                    setAssetClassFilter(event.target.value);
                    setAssetTypeFilter("");
                    setVisibleAssetCount(PAGE_SIZE);
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-sm text-[var(--text-main)]"
                >
                  <option value="">All classes</option>
                  {assetClasses.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                Division / unit
                <select
                  value={assetDivisionFilter}
                  onChange={(event) => {
                    setAssetDivisionFilter(event.target.value);
                    setVisibleAssetCount(PAGE_SIZE);
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-sm text-[var(--text-main)]"
                >
                  <option value="">All divisions</option>
                  {surveyDivisions.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[var(--text-muted)]">
                Asset type
                <select
                  value={assetTypeFilter}
                  onChange={(event) => {
                    setAssetTypeFilter(event.target.value);
                    setVisibleAssetCount(PAGE_SIZE);
                  }}
                  className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-sm text-[var(--text-main)]"
                >
                  <option value="">All types</option>
                  {assetTypes.map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <div className="max-h-[60vh] space-y-2 overflow-y-auto">
                {visibleItems.map((item) => {
                  const assetNumber = item.baseline_values?.asset_id || item.asset_id;
                  const selected = item.id === selectedSurveyItem?.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedSurveyItemId(item.id)}
                      aria-pressed={selected}
                      className={`w-full rounded-xl border p-3 text-left ${selected ? "border-indigo-500 bg-indigo-500/10" : "border-[var(--border-main)] hover:border-indigo-300"}`}
                    >
                      <span className="block truncate text-sm font-bold text-[var(--text-main)]">{assetNumber}</span>
                      <span className="mt-1 block truncate text-xs text-[var(--text-muted)]">{item.baseline_values?.equipment_name || "Asset"}</span>
                      <span className="mt-1 block truncate text-[10px] text-[var(--text-muted)]">
                        {[item.baseline_values?.asset_class, item.baseline_values?.equipment_category].filter(Boolean).join(" · ") || "Class/type not set"}
                      </span>
                      <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.item_status === "Surveyed" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300"}`}>
                        {item.item_status || "Pending"}
                      </span>
                    </button>
                  );
                })}
                {filteredItems.length === 0 && (
                  <p className="py-4 text-center text-sm text-[var(--text-muted)]">No matching assets found.</p>
                )}
              </div>
              {visibleAssetCount < filteredItems.length && (
                <button
                  type="button"
                  onClick={() => setVisibleAssetCount((count) => count + PAGE_SIZE)}
                  className="w-full rounded-lg border border-[var(--border-main)] px-3 py-2 text-sm font-semibold text-[var(--text-main)] hover:border-indigo-400"
                >
                  Show more assets
                </button>
              )}
            </aside>
            <div className="min-w-0 space-y-4">
              {selectedSurveyItem ? (
              <SurveyAssetCard
                key={selectedSurveyItem.id}
                item={selectedSurveyItem}
                readOnly={!editable}
                onChange={(updated) => setItems((current) => current.map((entry) => entry.id === updated.id ? updated : entry))}
              />
              ) : (
                <p className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-8 text-center text-sm text-[var(--text-muted)]">
                  Select an asset from the list to review it.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button onClick={onBack} className="rounded-lg border border-[var(--border-main)] p-2 text-[var(--text-muted)] hover:text-[var(--text-main)]" title="Back to assets">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">Asset inventory</p>
            <h2 className="text-xl font-bold text-[var(--text-main)]">Board of Survey</h2>
            <p className="text-sm text-[var(--text-muted)]">Review current records against observed details before applying updates.</p>
          </div>
        </div>
        <button onClick={loadSurveys} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-main)] px-3 py-2 text-xs font-semibold text-[var(--text-main)]">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </header>

      {error && <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">{error}</p>}

      <form onSubmit={createSurvey} className="grid gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-4 md:grid-cols-4">
        <label className="text-xs font-semibold text-[var(--text-muted)]">
          Survey year
          <input required type="number" min="2000" max="2100" value={year} onChange={(event) => setYear(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-[var(--text-main)]" />
        </label>
        <label className="text-xs font-semibold text-[var(--text-muted)] md:col-span-2">
          Description
          <input required value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-[var(--text-main)]" />
        </label>
        <label className="text-xs font-semibold text-[var(--text-muted)]">
          Division / unit
          <select required value={division} onChange={(event) => setDivision(event.target.value)} className="mt-1 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] px-3 py-2 text-[var(--text-main)]">
            <option value="">Select division</option>
            {divisions.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </label>
        <div className="md:col-span-4">
          <button disabled={!division || !assets.some((asset) => asset.division === division)} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            <ClipboardCheck className="h-4 w-4" /> Start division survey
          </button>
          <span className="ml-3 text-xs text-[var(--text-muted)]">{assets.filter((asset) => asset.division === division).length} assets will be snapshotted.</span>
        </div>
      </form>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-[var(--text-main)]">Surveys</h3>
          {surveys.length > 0 && (
            <label className="relative block w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
              <input
                type="search"
                value={surveySearch}
                onChange={(event) => {
                  setSurveySearch(event.target.value);
                  setVisibleSurveyCount(PAGE_SIZE);
                }}
                placeholder="Search surveys..."
                aria-label="Search surveys"
                className="w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-soft)] py-2 pl-9 pr-3 text-sm text-[var(--text-main)]"
              />
            </label>
          )}
        </div>
        {surveys.length === 0 ? (
          <p className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-6 text-sm text-[var(--text-muted)]">No surveys have been started yet.</p>
        ) : filteredSurveys.length === 0 ? (
          <p className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-6 text-sm text-[var(--text-muted)]">No matching surveys found.</p>
        ) : (
          <>
            {filteredSurveys.slice(0, visibleSurveyCount).map((survey) => (
              <button key={survey.id} onClick={() => openSurvey(survey.id)} className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] px-4 py-3 text-left hover:border-indigo-400">
                <span>
                  <span className="block font-bold text-[var(--text-main)]">{survey.description} · {survey.year}</span>
                  <span className="mt-1 block text-xs text-[var(--text-muted)]">{survey.division} · {survey.supervisor || "Supervisor"} · {survey.surveyed_count || 0}/{survey.asset_count} assets</span>
                </span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${survey.status === "Open" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"}`}>{survey.status}</span>
              </button>
            ))}
            {visibleSurveyCount < filteredSurveys.length && (
              <button
                type="button"
                onClick={() => setVisibleSurveyCount((count) => count + PAGE_SIZE)}
                className="w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-panel)] px-4 py-3 text-sm font-semibold text-[var(--text-main)] hover:border-indigo-400"
              >
                Show more surveys
              </button>
            )}
          </>
        )}
      </section>
    </div>
  );
}

