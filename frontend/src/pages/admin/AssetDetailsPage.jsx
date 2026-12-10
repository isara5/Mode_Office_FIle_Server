import React from "react";
import { ArrowLeft, ClipboardList, Pencil, Printer } from "lucide-react";
import { BASE_URL } from "../../api";

const DETAIL_GROUPS = [
  {
    title: "Identification",
    fields: [
      ["asset_id", "Asset ID"],
      ["asset_tag_number", "Asset tag"],
      ["equipment_category", "Equipment type"],
      ["equipment_name", "Name"],
      ["brand", "Make / brand"],
      ["manufacturer", "Manufacturer"],
      ["model", "Model"],
      ["serial_id", "Serial number"],
    ],
  },
  {
    title: "Technical details",
    fields: [
      ["processor", "Processor"],
      ["ram", "RAM"],
      ["storage", "Hard disk / storage"],
      ["operating_system", "Operating system"],
      ["ip_address", "IP address"],
    ],
  },
  {
    title: "Purchase and custody",
    fields: [
      ["purchase_date", "Purchase date"],
      ["purchased_from", "Purchased / transferred from"],
      ["premises", "Premises / store"],
      ["division", "Division / unit"],
      ["maintained_by", "Maintained by"],
      ["assigned_officer", "Assigned officer"],
      ["designation", "Designation"],
    ],
  },
  {
    title: "Condition and value",
    fields: [
      ["equipment_condition", "Condition"],
      ["operational_status", "Status"],
      ["material", "Material"],
      ["asset_size", "Size"],
      ["color", "Colour"],
      ["shape", "Shape"],
      ["total_cost", "Total cost"],
      ["warranty", "Warranty"],
    ],
  },
];

const displayValue = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
};

export function AssetDetailsPage({ asset, onBack, onEdit, onPrintQr }) {
  const assetClass = asset.asset_class || (asset.category === "Furniture" ? "Furniture" : "Equipment");
  const inventoryDetails = typeof asset.inventory_details === "string"
    ? JSON.parse(asset.inventory_details || "{}")
    : asset.inventory_details || {};

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <button onClick={onBack} className="rounded-lg border border-[var(--border-main)] p-2 text-[var(--text-muted)] hover:text-[var(--text-main)]" title="Back to asset list">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">Asset record</p>
            <h2 className="text-xl font-bold text-[var(--text-main)]">{asset.asset_id || `Asset #${asset.id}`}</h2>
            <p className="text-sm text-[var(--text-muted)]">{asset.equipment_name || asset.asset_name || "Asset"} · {asset.division || "Unassigned"}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={onPrintQr} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-main)] px-3 py-2 text-sm font-semibold text-[var(--text-main)]">
            <Printer className="h-4 w-4" /> QR label
          </button>
          <button onClick={onEdit} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-bold text-white">
            <Pencil className="h-4 w-4" /> Edit details
          </button>
        </div>
      </header>

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(260px,0.7fr)]">
        <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Summary</p>
              <h3 className="mt-1 text-lg font-bold text-[var(--text-main)]">
                {[asset.brand, asset.model].filter(Boolean).join(" ") || asset.equipment_name || asset.asset_name}
              </h3>
              <p className="mt-1 text-sm text-[var(--text-muted)]">{asset.assigned_officer || "No assigned officer"} · {asset.designation || "No designation"}</p>
            </div>
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">{asset.operational_status || asset.status || "In use"}</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-main)] pt-4 sm:grid-cols-4">
            {[["Serial", asset.serial_id], ["Class", assetClass], ["Type", asset.equipment_category || asset.category], ["Condition", asset.equipment_condition], ["Location", asset.premises || asset.division]].map(([label, value]) => (
              <div key={label}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{label}</p>
                <p className="mt-1 break-words text-sm font-semibold text-[var(--text-main)]">{displayValue(value)}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-center rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-5">
          {asset.qr_code_path ? (
            <img className="h-36 w-36 object-contain" src={`${BASE_URL}/${asset.qr_code_path.replace(/\\/g, "/")}?v=${encodeURIComponent(asset.updated_at || "")}`} alt={`QR code for ${asset.asset_id}`} />
          ) : (
            <p className="text-sm text-[var(--text-muted)]">QR label not generated</p>
          )}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {DETAIL_GROUPS.map((group) => (
          <section key={group.title} className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-5">
            <h3 className="mb-4 font-bold text-[var(--text-main)]">{group.title}</h3>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {group.fields.map(([field, label]) => (
                <div key={field}>
                  <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
                  <dd className="mt-0.5 break-words text-sm font-medium text-[var(--text-main)]">{displayValue(asset[field])}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-5">
        <h3 className="mb-4 flex items-center gap-2 font-bold text-[var(--text-main)]"><ClipboardList className="h-4 w-4 text-indigo-500" /> Additional asset-type details</h3>
        {Object.keys(inventoryDetails).length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No additional component or furniture details recorded.</p>
        ) : (
          <dl className="grid gap-3 rounded-xl bg-[var(--bg-soft)] p-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(inventoryDetails).map(([field, value]) => (
              <div key={field}>
                <dt className="text-xs capitalize text-[var(--text-muted)]">{field.replace(/_/g, " ")}</dt>
                <dd className="mt-0.5 break-words text-sm font-medium text-[var(--text-main)]">{displayValue(value)}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {[["Remarks", asset.remarks], ["Other information", asset.other_info || asset.description]].map(([label, value]) => (
            <div key={label}>
              <p className="text-xs text-[var(--text-muted)]">{label}</p>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--text-main)]">{displayValue(value)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] p-5">
        <h3 className="mb-4 font-bold text-[var(--text-main)]">Supervisor change history</h3>
        {(asset.change_history || []).length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">No supervised detail changes have been recorded.</p>
        ) : (
          <ol className="space-y-4">
            {asset.change_history.map((change) => (
              <li key={change.id} className="rounded-xl border border-[var(--border-main)] p-4">
                <div className="mb-3 flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--text-main)]">{change.supervisor || "Former supervisor"}</span>
                  <span className="text-[var(--text-muted)]">{new Date(change.changed_at).toLocaleString()}</span>
                </div>
                <dl className="grid gap-2 sm:grid-cols-2">
                  {Object.keys(change.new_values || {}).map((field) => (
                    <div key={field} className="rounded-lg bg-[var(--bg-soft)] p-2 text-xs">
                      <dt className="font-semibold text-[var(--text-muted)]">{field.replace(/_/g, " ")}</dt>
                      <dd className="mt-1 grid grid-cols-2 gap-2">
                        <span className="break-words text-rose-700 dark:text-rose-300">Before: {displayValue(change.previous_values?.[field])}</span>
                        <span className="break-words text-emerald-700 dark:text-emerald-300">After: {displayValue(change.new_values?.[field])}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

