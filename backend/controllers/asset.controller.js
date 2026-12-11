/**
 * controllers/asset.controller.js
 */

const fs = require("fs");
const path = require("path");
const QRCode = require("qrcode");
const { db } = require("../models/db");

const qrcodeDir = path.resolve(__dirname, "..", "uploads", "qrcodes");
if (!fs.existsSync(qrcodeDir)) {
  fs.mkdirSync(qrcodeDir, { recursive: true });
}

function getFrontendBaseUrl(req) {
  const referrerOrigin = req.get("referer")?.match(/^https?:\/\/[^/]+/)?.[0];
  const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  if (referrerOrigin && configuredOrigins.includes(referrerOrigin)) {
    return referrerOrigin;
  }
  const reqOrigin = req.get("origin")?.replace(/\/+$/, "");
  if (reqOrigin && configuredOrigins.includes(reqOrigin)) {
    return reqOrigin;
  }
  return (
    configuredOrigins[0]
    || referrerOrigin
    || reqOrigin
    || `${req.protocol}://${req.get("host")}`
    || "http://localhost:5173"
  );
}

function createQrPayload(asset, requestOrigin) {
  const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  const cleanRequestOrigin = requestOrigin?.split(",")[0]?.trim().replace(/\/+$/, "");
  const origin = cleanRequestOrigin || configuredOrigins[0] || "http://localhost:5173";
  return `${origin}/?asset=${encodeURIComponent(asset.asset_id)}`;
}

function getOfficerFromActivity(activity) {
  return activity?.description?.match(/^Asset assigned to officer (.*)\.$/)?.[1] || null;
}

async function writeAssetQr(assetId, payload) {
  const safeId = assetId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const qrFileName = `qr_${safeId}.png`;
  const qrFilePath = path.join(qrcodeDir, qrFileName);
  await QRCode.toFile(qrFilePath, payload, {
    errorCorrectionLevel: "M",
    type: "png",
    margin: 2,
    width: 350,
    color: { dark: "#1e1b4b", light: "#ffffff" },
  });
  return `uploads/qrcodes/${qrFileName}`;
}

// Get all assets + statistics + recent activities for the dashboard
exports.getDashboardData = async (req, res) => {
  try {
    const conn = await db.getConnection();

    try {
      // 1. Get statistics
      const [[{ totalAssets }]] = await conn.query("SELECT COUNT(*) as totalAssets FROM assets");
      const [[{ inUse }]] = await conn.query("SELECT COUNT(*) as inUse FROM assets WHERE status IN ('In Use', 'In use')");
      const [[{ available }]] = await conn.query("SELECT COUNT(*) as available FROM assets WHERE status IN ('Available', 'No use', 'Unpack')");
      const [[{ inMaintenance }]] = await conn.query("SELECT COUNT(*) as inMaintenance FROM assets WHERE status IN ('Maintenance', 'Repair', 'Broken')");

      // 2. Get assets list with assigned user details
      const [assets] = await conn.query(`
        SELECT a.*, u.username as assigned_user_name, u.email as assigned_user_email
        FROM assets a
        LEFT JOIN users u ON a.assigned_user_id = u.id
        ORDER BY a.division ASC, a.asset_id ASC
      `);

      const [divisionChanges] = await conn.query(`
        SELECT h.id, h.asset_id, h.previous_division, h.new_division,
               h.previous_assigned_officer, h.new_assigned_officer, h.changed_at
        FROM asset_division_history h
        ORDER BY h.changed_at DESC, h.id DESC
      `);
      const [assetChanges] = await conn.query(`
        SELECT h.id, h.asset_id, h.previous_values, h.new_values, h.changed_at,
               u.username AS supervisor
        FROM asset_change_history h
        LEFT JOIN users u ON u.id = h.changed_by
        ORDER BY h.changed_at DESC, h.id DESC
      `);
      const changeHistoryByAsset = new Map();
      for (const change of assetChanges) {
        if (!changeHistoryByAsset.has(change.asset_id)) changeHistoryByAsset.set(change.asset_id, []);
        changeHistoryByAsset.get(change.asset_id).push({
          ...change,
          previous_values: typeof change.previous_values === "string"
            ? JSON.parse(change.previous_values)
            : change.previous_values,
          new_values: typeof change.new_values === "string"
            ? JSON.parse(change.new_values)
            : change.new_values,
        });
      }
      const needsOfficerBackfill = divisionChanges.some(
        (change) => !change.previous_assigned_officer || !change.new_assigned_officer
      );
      const [reassignmentActivities] = needsOfficerBackfill
        ? await conn.query(`
            SELECT asset_id, description, created_at
            FROM asset_activities
            WHERE action_type = 'Reassigned'
              AND asset_id IN (
                SELECT DISTINCT asset_id
                FROM asset_division_history
                WHERE previous_assigned_officer IS NULL
                   OR new_assigned_officer IS NULL
              )
            ORDER BY created_at, id
          `)
        : [[]];
      const reassignmentsByAsset = new Map();
      for (const activity of reassignmentActivities) {
        if (!reassignmentsByAsset.has(activity.asset_id)) {
          reassignmentsByAsset.set(activity.asset_id, []);
        }
        reassignmentsByAsset.get(activity.asset_id).push(activity);
      }

      const historyByAsset = new Map();
      for (const change of divisionChanges) {
        if (!historyByAsset.has(change.asset_id)) historyByAsset.set(change.asset_id, []);
        historyByAsset.get(change.asset_id).push(change);
      }
      for (const asset of assets) {
        const changes = historyByAsset.get(asset.id) || [];
        for (const change of changes) {
          if (change.previous_assigned_officer && change.new_assigned_officer) continue;

          const historyTimestamp = new Date(change.changed_at).getTime();
          const previousAssignment = (reassignmentsByAsset.get(asset.id) || [])
            .filter((activity) => new Date(activity.created_at).getTime() <= historyTimestamp)
            .pop();
          const fallbackOfficer = asset.assigned_officer || null;
          const previousOfficer = change.previous_assigned_officer
            || getOfficerFromActivity(previousAssignment)
            || fallbackOfficer;
          const newOfficer = change.new_assigned_officer || fallbackOfficer || previousOfficer;

          if (previousOfficer || newOfficer) {
            await conn.query(
              `UPDATE asset_division_history
               SET previous_assigned_officer = COALESCE(previous_assigned_officer, ?),
                   new_assigned_officer = COALESCE(new_assigned_officer, ?)
               WHERE id = ?`,
              [previousOfficer, newOfficer, change.id]
            );
            change.previous_assigned_officer = previousOfficer;
            change.new_assigned_officer = newOfficer;
          }
        }

        asset.division_history = changes;
        asset.change_history = changeHistoryByAsset.get(asset.id) || [];

        if (asset.asset_id) {
          const qrPayload = createQrPayload(asset, getFrontendBaseUrl(req));
          if (qrPayload !== asset.qr_code_data) {
            asset.qr_code_path = await writeAssetQr(asset.asset_id, qrPayload);
            await conn.query(
              "UPDATE assets SET qr_code_data = ?, qr_code_path = ?, updated_at = updated_at WHERE id = ?",
              [qrPayload, asset.qr_code_path, asset.id]
            );
            asset.qr_code_data = qrPayload;
          }
        }
      }

      // 3. Get recent activities
      const [activities] = await conn.query(`
        SELECT aa.*, u.username as user_name
        FROM asset_activities aa
        LEFT JOIN users u ON aa.user_id = u.id
        ORDER BY aa.created_at DESC
        LIMIT 10
      `);

      res.json({
        stats: { totalAssets, inUse, available, inMaintenance },
        assets,
        activities
      });
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error("Error fetching asset dashboard data:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};

// Create new asset
exports.createAsset = async (req, res) => {
  try {
    const {
      asset_id, asset_name, description, category, serial_id, status, assigned_user_id,
      asset_class, equipment_category, equipment_name, brand, model, asset_tag_number,
      processor, storage, ram, operating_system, ip_address, division,
      assigned_officer, designation, equipment_condition, operational_status, remarks,
      purchase_date, purchased_from, premises, maintained_by, manufacturer, material,
      asset_size, color, shape, total_cost, warranty, other_info, inventory_details
    } = req.body;

    let image_path = null;
    if (req.file) {
      image_path = req.file.path;
    }

    const effectiveSerial = serial_id || req.body.serial_number || "";
    const effectiveCategory = equipment_category || category || "General";
    const effectiveClass = asset_class || (
      category === "Furniture" || effectiveCategory === "Furniture" ? "Furniture" : "Equipment"
    );
    const effectiveName = equipment_name || asset_name || `${brand || ""} ${model || ""}`.trim() || "Device";
    const effectiveStatus = operational_status || status || "In Use";

    let relativeQrPath = null;
    let qrPayload = null;
    if (asset_id) {
      qrPayload = createQrPayload({
        asset_id: asset_id,
        serial_id: effectiveSerial,
        asset_tag_number,
        asset_class: effectiveClass,
        equipment_category: effectiveCategory,
        equipment_name: effectiveName,
        brand: brand || "",
        model: model || "",
        processor,
        ram,
        storage,
        operating_system,
        ip_address,
        division,
        assigned_officer,
        designation,
        equipment_condition,
        operational_status: effectiveStatus,
        remarks,
      }, getFrontendBaseUrl(req));
      relativeQrPath = await writeAssetQr(asset_id, qrPayload);
    }

    let parsedInventoryDetails = inventory_details || null;
    if (typeof parsedInventoryDetails === "string" && parsedInventoryDetails) {
      parsedInventoryDetails = JSON.parse(parsedInventoryDetails);
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        `INSERT INTO assets (
          asset_id, asset_name, description, category, serial_id, status, assigned_user_id, image_path,
          asset_class, equipment_category, equipment_name, brand, model, asset_tag_number,
          processor, storage, ram, operating_system, ip_address, division,
          assigned_officer, designation, equipment_condition, operational_status,
          remarks, purchase_date, purchased_from, premises, maintained_by, manufacturer,
          material, asset_size, color, shape, total_cost, warranty, other_info,
          inventory_details, qr_code_data, qr_code_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)` ,
        [
          asset_id || null, effectiveName, description || null, effectiveCategory, effectiveSerial,
          effectiveStatus, assigned_user_id || null, image_path, effectiveClass,
          effectiveCategory, effectiveName, brand || null, model || null, asset_tag_number || null,
          processor || null, storage || null, ram || null, operating_system || null, ip_address || null, division || null,
          assigned_officer || null, designation || null, equipment_condition || "Good", effectiveStatus,
          remarks || null,
          purchase_date || null, purchased_from || null, premises || null, maintained_by || null,
          manufacturer || null, material || null, asset_size || null, color || null, shape || null,
          total_cost || null, warranty || null, other_info || null,
          parsedInventoryDetails ? JSON.stringify(parsedInventoryDetails) : null,
          qrPayload, relativeQrPath
        ]
      );

      const newAssetId = result.insertId;

      // Log activity
      await conn.query(
        `INSERT INTO asset_activities (asset_id, user_id, action_type, description)
         VALUES (?, ?, 'Registered', ?)`,
        [newAssetId, req.user?.id || null, `Asset registered: ${effectiveName} (${asset_id || newAssetId})`]
      );

      await conn.commit();
      res.json({ message: "Asset created successfully", id: newAssetId, qr_code_path: relativeQrPath });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error("Error creating asset:", error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: "Asset ID must be unique" });
    }
    res.status(500).json({ error: "Internal server error" });
  }
};

// Update an asset
exports.updateAsset = async (req, res) => {
  try {
    const { id } = req.params;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [[currentAsset]] = await conn.query("SELECT * FROM assets WHERE id = ?", [id]);
      if (!currentAsset) {
        await conn.rollback();
        return res.status(404).json({ error: "Asset not found" });
      }

      const body = req.body;
      const getValue = (field, currentValue) =>
        Object.prototype.hasOwnProperty.call(body, field) ? body[field] : currentValue;
      const nullableValue = (value) => value === "" ? null : value;

      const effectiveId = getValue("asset_id", currentAsset.asset_id);
      if (!effectiveId) {
        await conn.rollback();
        return res.status(400).json({ error: "Asset ID is required" });
      }

      let existingInventoryDetails = currentAsset.inventory_details || {};
      if (typeof existingInventoryDetails === "string") {
        existingInventoryDetails = JSON.parse(existingInventoryDetails);
      }
      let submittedInventoryDetails = getValue("inventory_details", existingInventoryDetails);
      if (typeof submittedInventoryDetails === "string") {
        submittedInventoryDetails = submittedInventoryDetails ? JSON.parse(submittedInventoryDetails) : {};
      }
      const effective = {
        asset_id: effectiveId,
        asset_class: getValue(
          "asset_class",
          currentAsset.asset_class || (currentAsset.category === "Furniture" ? "Furniture" : "Equipment")
        ),
        equipment_category: getValue("equipment_category", currentAsset.equipment_category || currentAsset.category || "General"),
        equipment_name: getValue("equipment_name", currentAsset.equipment_name || currentAsset.asset_name),
        brand: getValue("brand", currentAsset.brand),
        model: getValue("model", currentAsset.model),
        serial_id: getValue("serial_id", currentAsset.serial_id),
        asset_tag_number: getValue("asset_tag_number", currentAsset.asset_tag_number),
        processor: getValue("processor", currentAsset.processor),
        storage: getValue("storage", currentAsset.storage),
        ram: getValue("ram", currentAsset.ram),
        operating_system: getValue("operating_system", currentAsset.operating_system),
        ip_address: getValue("ip_address", currentAsset.ip_address),
        division: getValue("division", currentAsset.division),
        assigned_officer: getValue("assigned_officer", currentAsset.assigned_officer),
        designation: getValue("designation", currentAsset.designation),
        equipment_condition: getValue("equipment_condition", currentAsset.equipment_condition || "Good"),
        operational_status: getValue("operational_status", currentAsset.operational_status || currentAsset.status || "In use"),
        remarks: getValue("remarks", currentAsset.remarks),
        description: getValue("description", currentAsset.description),
        purchase_date: getValue("purchase_date", currentAsset.purchase_date),
        purchased_from: getValue("purchased_from", currentAsset.purchased_from),
        premises: getValue("premises", currentAsset.premises),
        maintained_by: getValue("maintained_by", currentAsset.maintained_by),
        manufacturer: getValue("manufacturer", currentAsset.manufacturer),
        material: getValue("material", currentAsset.material),
        asset_size: getValue("asset_size", currentAsset.asset_size),
        color: getValue("color", currentAsset.color),
        shape: getValue("shape", currentAsset.shape),
        total_cost: getValue("total_cost", currentAsset.total_cost),
        warranty: getValue("warranty", currentAsset.warranty),
        other_info: getValue("other_info", currentAsset.other_info),
        inventory_details: submittedInventoryDetails,
      };

      const divisionChanged = (currentAsset.division || null) !== (effective.division || null);
      if (divisionChanged) {
        await conn.query(
          `INSERT INTO asset_division_history
             (asset_id, previous_division, new_division,
              previous_assigned_officer, new_assigned_officer)
           VALUES (?, ?, ?, ?, ?)`,
          [
            id,
            currentAsset.division || null,
            effective.division || null,
            currentAsset.assigned_officer || null,
            effective.assigned_officer || null,
          ]
        );
      }

      const updatedAsset = {
        ...currentAsset,
        ...effective,
        category: effective.equipment_category,
        asset_name: effective.equipment_name || effective.asset_id,
        status: effective.operational_status,
      };
      const qrPayload = createQrPayload(updatedAsset, getFrontendBaseUrl(req));
      const relativeQrPath = await writeAssetQr(effectiveId, qrPayload);

      await conn.query(
        `UPDATE assets SET
           asset_id = ?, asset_name = ?, description = ?, category = ?, asset_class = ?,
           serial_id = ?, equipment_category = ?, equipment_name = ?, brand = ?,
           model = ?, asset_tag_number = ?, processor = ?, storage = ?, ram = ?,
           operating_system = ?, ip_address = ?, division = ?, assigned_officer = ?,
           designation = ?, equipment_condition = ?, status = ?, operational_status = ?,
           remarks = ?, purchase_date = ?, purchased_from = ?, premises = ?, maintained_by = ?,
           manufacturer = ?, material = ?, asset_size = ?, color = ?, shape = ?,
           total_cost = ?, warranty = ?, other_info = ?, inventory_details = ?,
           qr_code_data = ?, qr_code_path = ?
         WHERE id = ?`,
        [
          effective.asset_id,
          nullableValue(effective.equipment_name || effective.asset_id),
          nullableValue(effective.description),
          nullableValue(effective.equipment_category),
          nullableValue(effective.asset_class),
          nullableValue(effective.serial_id),
          nullableValue(effective.equipment_category),
          nullableValue(effective.equipment_name),
          nullableValue(effective.brand),
          nullableValue(effective.model),
          nullableValue(effective.asset_tag_number),
          nullableValue(effective.processor),
          nullableValue(effective.storage),
          nullableValue(effective.ram),
          nullableValue(effective.operating_system),
          nullableValue(effective.ip_address),
          nullableValue(effective.division),
          nullableValue(effective.assigned_officer),
          nullableValue(effective.designation),
          nullableValue(effective.equipment_condition),
          effective.operational_status || "In Use",
          effective.operational_status || "In Use",
          nullableValue(effective.remarks),
          nullableValue(effective.purchase_date),
          nullableValue(effective.purchased_from),
          nullableValue(effective.premises),
          nullableValue(effective.maintained_by),
          nullableValue(effective.manufacturer),
          nullableValue(effective.material),
          nullableValue(effective.asset_size),
          nullableValue(effective.color),
          nullableValue(effective.shape),
          nullableValue(effective.total_cost),
          nullableValue(effective.warranty),
          nullableValue(effective.other_info),
          JSON.stringify(effective.inventory_details || {}),
          qrPayload,
          relativeQrPath,
          id,
        ]
      );

      const previousValues = {};
      const newValues = {};
      for (const [field, value] of Object.entries(effective)) {
        let previous = currentAsset[field];
        if (field === "purchase_date" && previous instanceof Date) {
          const month = String(previous.getMonth() + 1).padStart(2, "0");
          const day = String(previous.getDate()).padStart(2, "0");
          previous = `${previous.getFullYear()}-${month}-${day}`;
        }
        if (field === "inventory_details" && typeof previous === "string") {
          previous = JSON.parse(previous);
        }
        if (JSON.stringify(previous ?? "") !== JSON.stringify(value ?? "")) {
          previousValues[field] = previous ?? "";
          newValues[field] = value ?? "";
        }
      }
      if (Object.keys(newValues).length) {
        await conn.query(
          `INSERT INTO asset_change_history
           (asset_id, changed_by, previous_values, new_values)
           VALUES (?, ?, ?, ?)`,
          [id, req.user?.id || null, JSON.stringify(previousValues), JSON.stringify(newValues)]
        );
      }

      let actionType = 'Updated';
      let logDesc = `Asset ${currentAsset.asset_name} details updated.`;

      if (divisionChanged) {
        actionType = 'Division Changed';
        logDesc = `Asset moved from ${currentAsset.division || "Unassigned"} to ${effective.division || "Unassigned"}.`;
      } else if (currentAsset.status !== effective.operational_status && (effective.operational_status === 'Maintenance' || effective.operational_status === 'Broken' || effective.operational_status === 'Repair')) {
        actionType = 'Maintenance Logged';
        logDesc = `Asset reported for maintenance (${effective.operational_status}).`;
      } else if (currentAsset.assigned_officer !== effective.assigned_officer && effective.assigned_officer) {
        actionType = 'Reassigned';
        logDesc = `Asset assigned to officer ${effective.assigned_officer}.`;
      }

      await conn.query(
        `INSERT INTO asset_activities (asset_id, user_id, action_type, description)
         VALUES (?, ?, ?, ?)`,
        [id, req.user?.id || null, actionType, logDesc]
      );

      await conn.commit();
      res.json({ message: "Asset updated successfully", qr_code_path: relativeQrPath });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (error) {
    console.error("Error updating asset:", error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: "Asset ID must be unique" });
    }
    res.status(500).json({ error: "Internal server error" });
  }
};

// Delete an asset
exports.deleteAsset = async (req, res) => {
  try {
    const { id } = req.params;
    await db.query("DELETE FROM assets WHERE id = ?", [id]);
    res.json({ message: "Asset deleted successfully" });
  } catch (error) {
    console.error("Error deleting asset:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};
