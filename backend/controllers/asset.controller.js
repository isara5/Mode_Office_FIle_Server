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

function getDivisionTimeline(currentDivision, currentOfficer, changes) {
  const pastDivisions = [...changes].reverse().map((change) => ({
    division: change.previous_division || "Unassigned",
    status: "Past",
    assigned_officer: change.previous_assigned_officer || "",
    new_assigned_officer: change.new_assigned_officer || "",
    changed_at: change.changed_at,
  }));

  if (currentDivision) {
    pastDivisions.push({
      division: currentDivision,
      status: "Current",
      assigned_officer: currentOfficer || "",
      new_assigned_officer: currentOfficer || "",
    });
  }

  return pastDivisions;
}

function createQrPayload(asset, divisionChanges = []) {
  return JSON.stringify({
    org: "Ministry of Digital Economy (MoDE)",
    asset_id: asset.asset_id,
    serial_number: asset.serial_id || "",
    asset_tag: asset.asset_tag_number || "",
    category: asset.equipment_category || asset.category || "",
    name: asset.equipment_name || asset.asset_name || "",
    brand: asset.brand || "",
    model: asset.model || "",
    specs: {
      processor: asset.processor || "-",
      ram: asset.ram || "-",
      storage: asset.storage || "-",
      os: asset.operating_system || "-",
      ip: asset.ip_address || "-",
    },
    division: asset.division || "",
    division_history: getDivisionTimeline(asset.division, asset.assigned_officer, divisionChanges),
    assigned_officer: asset.assigned_officer || "",
    designation: asset.designation || "",
    condition: asset.equipment_condition || "Good",
    status: asset.operational_status || asset.status || "In Use",
    remarks: asset.remarks || "-",
  }, null, 2);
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

        if (asset.asset_id) {
          const qrPayload = createQrPayload(asset, changes);
          if (qrPayload !== asset.qr_code_data) {
            asset.qr_code_path = await writeAssetQr(asset.asset_id, qrPayload);
            await conn.query(
              "UPDATE assets SET qr_code_data = ?, qr_code_path = ? WHERE id = ?",
              [qrPayload, asset.qr_code_path, asset.id]
            );
            asset.qr_code_data = qrPayload;
            asset.updated_at = new Date();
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
      equipment_category, equipment_name, brand, model, asset_tag_number,
      processor, storage, ram, operating_system, ip_address, division,
      assigned_officer, designation, equipment_condition, operational_status, remarks
    } = req.body;

    let image_path = null;
    if (req.file) {
      image_path = req.file.path;
    }

    const effectiveSerial = serial_id || req.body.serial_number || "";
    const effectiveCategory = equipment_category || category || "General";
    const effectiveName = equipment_name || asset_name || `${brand || ""} ${model || ""}`.trim() || "Device";
    const effectiveStatus = operational_status || status || "In Use";

    let relativeQrPath = null;
    let qrPayload = null;
    if (asset_id) {
      qrPayload = createQrPayload({
        asset_id: asset_id,
        serial_id: effectiveSerial,
        asset_tag_number,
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
      });
      relativeQrPath = await writeAssetQr(asset_id, qrPayload);
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      const [result] = await conn.query(
        `INSERT INTO assets (
          asset_id, asset_name, description, category, serial_id, status, assigned_user_id, image_path,
          equipment_category, equipment_name, brand, model, asset_tag_number,
          processor, storage, ram, operating_system, ip_address, division,
          assigned_officer, designation, equipment_condition, operational_status,
          remarks, qr_code_data, qr_code_path
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          asset_id || null, effectiveName, description || null, effectiveCategory, effectiveSerial,
          effectiveStatus, assigned_user_id || null, image_path,
          effectiveCategory, effectiveName, brand || null, model || null, asset_tag_number || null,
          processor || null, storage || null, ram || null, operating_system || null, ip_address || null, division || null,
          assigned_officer || null, designation || null, equipment_condition || "Good", effectiveStatus,
          remarks || null, qrPayload, relativeQrPath
        ]
      );

      const newAssetId = result.insertId;

      // Log activity
      await conn.query(
        `INSERT INTO asset_activities (asset_id, user_id, action_type, description)
         VALUES (?, ?, 'Registered', ?)`,
        [newAssetId, req.user?.userId || null, `Asset registered: ${effectiveName} (${asset_id || newAssetId})`]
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

      const effectiveCategory = getValue(
        "equipment_category",
        currentAsset.equipment_category || currentAsset.category || "General"
      );
      const effectiveBrand = getValue("brand", currentAsset.brand);
      const effectiveTag = getValue("asset_tag_number", currentAsset.asset_tag_number);
      const effectiveRam = getValue("ram", currentAsset.ram);
      const effectiveStorage = getValue("storage", currentAsset.storage);
      const effectiveOs = getValue("operating_system", currentAsset.operating_system);
      const effectiveDivision = getValue("division", currentAsset.division);
      const effectiveOfficer = getValue("assigned_officer", currentAsset.assigned_officer);
      const effectiveDesignation = getValue("designation", currentAsset.designation);
      const effectiveCondition = getValue("equipment_condition", currentAsset.equipment_condition);
      const effectiveStatus = getValue("operational_status", currentAsset.operational_status || currentAsset.status);
      const effectiveRemarks = getValue("remarks", currentAsset.remarks);

      const divisionChanged = (currentAsset.division || null) !== (effectiveDivision || null);
      if (divisionChanged) {
        await conn.query(
          `INSERT INTO asset_division_history
             (asset_id, previous_division, new_division,
              previous_assigned_officer, new_assigned_officer)
           VALUES (?, ?, ?, ?, ?)`,
          [
            id,
            currentAsset.division || null,
            effectiveDivision || null,
            currentAsset.assigned_officer || null,
            effectiveOfficer || null,
          ]
        );
      }

      const [divisionChanges] = await conn.query(
        `SELECT previous_division, new_division, previous_assigned_officer,
                new_assigned_officer, changed_at
         FROM asset_division_history
         WHERE asset_id = ?
         ORDER BY changed_at DESC, id DESC`,
        [id]
      );

      const updatedAsset = {
        ...currentAsset,
        asset_id: effectiveId,
        equipment_category: effectiveCategory,
        category: effectiveCategory,
        brand: effectiveBrand,
        asset_tag_number: effectiveTag,
        ram: effectiveRam,
        storage: effectiveStorage,
        operating_system: effectiveOs,
        division: effectiveDivision,
        assigned_officer: effectiveOfficer,
        designation: effectiveDesignation,
        equipment_condition: effectiveCondition,
        operational_status: effectiveStatus,
        status: effectiveStatus,
        remarks: effectiveRemarks,
      };
      const qrPayload = createQrPayload(updatedAsset, divisionChanges);
      const relativeQrPath = await writeAssetQr(effectiveId, qrPayload);

      await conn.query(
        `UPDATE assets SET
           asset_id = ?, category = ?, equipment_category = ?, brand = ?,
           asset_tag_number = ?, ram = ?, storage = ?, operating_system = ?,
           division = ?, assigned_officer = ?, designation = ?,
           equipment_condition = ?, status = ?, operational_status = ?,
           remarks = ?, qr_code_data = ?, qr_code_path = ?
         WHERE id = ?`,
        [
          effectiveId,
          nullableValue(effectiveCategory),
          nullableValue(effectiveCategory),
          nullableValue(effectiveBrand),
          nullableValue(effectiveTag),
          nullableValue(effectiveRam),
          nullableValue(effectiveStorage),
          nullableValue(effectiveOs),
          nullableValue(effectiveDivision),
          nullableValue(effectiveOfficer),
          nullableValue(effectiveDesignation),
          nullableValue(effectiveCondition),
          effectiveStatus || "In Use",
          effectiveStatus || "In Use",
          nullableValue(effectiveRemarks),
          qrPayload,
          relativeQrPath,
          id,
        ]
      );

      let actionType = 'Updated';
      let logDesc = `Asset ${currentAsset.asset_name} details updated.`;

      if (divisionChanged) {
        actionType = 'Division Changed';
        logDesc = `Asset moved from ${currentAsset.division || "Unassigned"} to ${effectiveDivision || "Unassigned"}.`;
      } else if (currentAsset.status !== effectiveStatus && (effectiveStatus === 'Maintenance' || effectiveStatus === 'Broken' || effectiveStatus === 'Repair')) {
        actionType = 'Maintenance Logged';
        logDesc = `Asset reported for maintenance (${effectiveStatus}).`;
      } else if (currentAsset.assigned_officer !== effectiveOfficer && effectiveOfficer) {
        actionType = 'Reassigned';
        logDesc = `Asset assigned to officer ${effectiveOfficer}.`;
      }

      await conn.query(
        `INSERT INTO asset_activities (asset_id, user_id, action_type, description)
         VALUES (?, ?, ?, ?)`,
        [id, req.user?.userId || null, actionType, logDesc]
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
