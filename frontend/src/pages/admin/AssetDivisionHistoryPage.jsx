import React, { useEffect, useState } from "react";
import { AlertCircle, ArrowRightLeft, History, LoaderCircle } from "lucide-react";
import { AssetsAPI, BASE_URL } from "../../api";

export function AssetDivisionHistoryPage() {
  const [changes, setChanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    AssetsAPI.list()
      .then(({ data }) => {
        if (!active) return;
        const assets = data?.assets || [];
        const divisionChanges = assets.flatMap((asset) =>
          (asset.division_history || []).map((change) => ({
            ...change,
            record_id: change.id,
            asset_row_id: asset.id,
            asset_id: asset.asset_id || `#AST-${asset.id}`,
            asset_tag_number: asset.asset_tag_number || "",
            asset_name: asset.equipment_name || asset.asset_name || "Asset",
            brand: asset.brand || "",
            model: asset.model || "",
            equipment_category: asset.equipment_category || asset.category || "",
            serial_id: asset.serial_id || "",
            processor: asset.processor || "",
            ram: asset.ram || "",
            storage: asset.storage || "",
            operating_system: asset.operating_system || "",
            ip_address: asset.ip_address || "",
            assigned_officer: asset.assigned_officer || "",
            designation: asset.designation || "",
            operational_status: asset.operational_status || asset.status || "",
            equipment_condition: asset.equipment_condition || "",
            remarks: asset.remarks || "",
            qr_code_path: asset.qr_code_path || "",
            updated_at: asset.updated_at,
            current_division: asset.division || "Unassigned",
          }))
        );
        setChanges(divisionChanges);
      })
      .catch(() => {
        if (active) setError("Could not load asset division history. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-[var(--text-main)]">Asset Division History</h2>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
        Asset details and past/current divisions for every recorded transfer.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-panel)] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--bg-soft)] text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="px-4 py-3">QR Code</th>
                <th className="px-4 py-3">Asset ID / Tag</th>
                <th className="px-4 py-3">Device / Model</th>
                <th className="px-4 py-3">Serial Number</th>
                <th className="px-4 py-3">Specs</th>
                <th className="px-4 py-3">Past Division</th>
                <th className="px-4 py-3">Previous Assigned Officer</th>
                <th className="px-4 py-3">Division After Change</th>
                <th className="px-4 py-3">Assigned Officer After Change</th>
                <th className="px-4 py-3">Current Division</th>
                <th className="px-4 py-3">Current Assigned Officer</th>
                <th className="px-4 py-3">Condition & Status</th>
                <th className="px-4 py-3">Changed At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-main)]">
              {loading ? (
                <tr>
                  <td colSpan="13" className="px-4 py-12 text-center text-[var(--text-muted)]">
                    <LoaderCircle className="mx-auto mb-2 h-5 w-5 animate-spin" />
                    Loading division history...
                  </td>
                </tr>
              ) : changes.length === 0 ? (
                <tr>
                  <td colSpan="13" className="px-4 py-12 text-center text-[var(--text-muted)]">
                    <History className="mx-auto mb-2 h-6 w-6 opacity-50" />
                    No division changes have been recorded yet.
                  </td>
                </tr>
              ) : (
                changes.map((change, index) => (
                  <tr key={`${change.asset_row_id}-${change.record_id || index}`} className="hover:bg-[var(--bg-soft)]/60">
                    <td className="px-4 py-3">
                      {change.qr_code_path ? (
                        <img
                          src={`${BASE_URL}/${change.qr_code_path.replace(/\\/g, "/")}?v=${encodeURIComponent(change.updated_at || "")}`}
                          alt={`QR for ${change.asset_id}`}
                          className="h-10 w-10 rounded border border-[var(--border-main)] bg-white object-contain"
                        />
                      ) : "-"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono font-bold text-[var(--text-main)]">{change.asset_id}</div>
                      {change.asset_tag_number && (
                        <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                          Tag: {change.asset_tag_number}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[var(--text-main)]">
                        {[change.brand, change.model].filter(Boolean).join(" ") || change.asset_name}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {change.equipment_category || change.asset_name}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[var(--text-main)]">
                      {change.serial_id || "-"}
                    </td>
                    <td className="min-w-48 px-4 py-3 text-[10px] text-[var(--text-muted)]">
                      <div>Processor: {change.processor || "-"}</div>
                      <div>RAM: {change.ram || "-"} · Storage: {change.storage || "-"}</div>
                      <div>OS: {change.operating_system || "-"}</div>
                      {change.ip_address && <div>IP: {change.ip_address}</div>}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)]">
                      {change.previous_division || "Unassigned"}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-main)]">
                      {change.previous_assigned_officer || "Not recorded"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-main)]">
                        <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-500" />
                        {change.new_division || "Unassigned"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--text-main)]">
                      {change.new_assigned_officer || "Not recorded"}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-700 dark:text-emerald-400">
                      {change.current_division}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[var(--text-main)]">
                        {change.assigned_officer || "Unassigned"}
                      </div>
                      {change.designation && (
                        <div className="text-[10px] text-[var(--text-muted)]">{change.designation}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-medium text-[var(--text-main)]">
                        {change.operational_status || "-"}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        {change.equipment_condition || "-"}
                      </div>
                      {change.remarks && change.remarks !== "-" && (
                        <div className="max-w-40 truncate text-[10px] text-amber-600" title={change.remarks}>
                          {change.remarks}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-[var(--text-muted)]">
                      {change.changed_at ? new Date(change.changed_at).toLocaleString() : "-"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default AssetDivisionHistoryPage;
