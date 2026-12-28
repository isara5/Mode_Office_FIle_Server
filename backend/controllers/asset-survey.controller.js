const { db } = require("../models/db");

const SURVEY_FIELDS = [
  "asset_id",
  "asset_class",
  "equipment_category",
  "equipment_name",
  "brand",
  "model",
  "serial_id",
  "asset_tag_number",
  "processor",
  "storage",
  "ram",
  "operating_system",
  "ip_address",
  "division",
  "assigned_officer",
  "designation",
  "equipment_condition",
  "operational_status",
  "remarks",
  "purchase_date",
  "purchased_from",
  "premises",
  "maintained_by",
  "manufacturer",
  "material",
  "asset_size",
  "color",
  "shape",
  "total_cost",
  "warranty",
  "other_info",
  "inventory_details",
];

function parseJson(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    // Older records may contain plain text or were stored before JSON validation.
    return null;
  }
}

function dateOnly(value) {
  if (typeof value === "string") {
    const date = value.slice(0, 10);
    return date === "0000-00-00" ? "" : date;
  }
  if (!(value instanceof Date)) return value || "";
  if (!Number.isFinite(value.getTime())) return "";
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${value.getFullYear()}-${month}-${day}`;
}

function assetSnapshot(asset) {
  const values = {};
  for (const field of SURVEY_FIELDS) {
    let value = asset[field] ?? "";
    if (field === "purchase_date") value = dateOnly(value);
    if (field === "inventory_details") value = parseJson(value) || {};
    values[field] = value;
  }
  values.asset_class ||= asset.category === "Furniture" ? "Furniture" : "Equipment";
  values.equipment_category ||= asset.category || "";
  values.equipment_name ||= asset.asset_name || "";
  values.operational_status ||= asset.status || "";
  const updatedAt = asset.updated_at instanceof Date ? asset.updated_at : new Date(asset.updated_at);
  const parsedUpdatedAt = Number.isFinite(updatedAt.getTime())
    ? updatedAt
    : asset.created_at instanceof Date
      ? asset.created_at
      : new Date(asset.created_at);
  values.updated_at = Number.isFinite(parsedUpdatedAt.getTime())
    ? parsedUpdatedAt.toISOString()
    : "";
  return values;
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, stableValue(value[key])])
    );
  }
  return value;
}

function valuesEqual(left, right) {
  return JSON.stringify(stableValue(left)) === JSON.stringify(stableValue(right));
}

exports.listSurveys = async (req, res) => {
  try {
    const [surveys] = await db.query(`
      SELECT s.*, u.username AS supervisor,
             COUNT(i.id) AS asset_count,
             SUM(i.status = 'Surveyed') AS surveyed_count
      FROM asset_surveys s
      LEFT JOIN users u ON u.id = s.created_by
      LEFT JOIN asset_survey_items i ON i.survey_id = s.id
      GROUP BY s.id
      ORDER BY s.created_at DESC, s.id DESC
    `);
    res.json(surveys);
  } catch (error) {
    console.error("Error listing asset surveys:", error);
    res.status(500).json({ error: "Failed to load asset surveys" });
  }
};

exports.createSurvey = async (req, res) => {
  const { year, description, division } = req.body;
  if (!Number.isInteger(Number(year)) || !description?.trim() || !division?.trim()) {
    return res.status(400).json({ error: "Year, description, and division are required" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      `INSERT INTO asset_surveys (\`year\`, description, division, created_by)
       VALUES (?, ?, ?, ?)`,
      [Number(year), description.trim(), division.trim(), req.user?.id || null]
    );
    const [assets] = await conn.query("SELECT * FROM assets WHERE division = ? ORDER BY asset_id", [division.trim()]);
    for (const asset of assets) {
      await conn.query(
        `INSERT INTO asset_survey_items (survey_id, asset_id, baseline_values)
         VALUES (?, ?, ?)`,
        [result.insertId, asset.id, JSON.stringify(assetSnapshot(asset))]
      );
    }
    await conn.commit();
    res.status(201).json({ id: result.insertId, asset_count: assets.length });
  } catch (error) {
    await conn.rollback();
    console.error("Error creating asset survey:", error);
    res.status(500).json({
      error: `Failed to create asset survey: ${error?.sqlMessage || error?.message || "Unknown database error"}`,
    });
  } finally {
    conn.release();
  }
};

exports.getSurvey = async (req, res) => {
  try {
    const [[survey]] = await db.query(
      `SELECT s.*, u.username AS supervisor
       FROM asset_surveys s
       LEFT JOIN users u ON u.id = s.created_by
       WHERE s.id = ?`,
      [req.params.surveyId]
    );
    if (!survey) return res.status(404).json({ error: "Survey not found" });

    const [rows] = await db.query(
      `SELECT i.id AS survey_item_id, i.status AS item_status, i.baseline_values, i.proposed_values,
              a.id AS database_asset_id, a.*
       FROM asset_survey_items i
       JOIN assets a ON a.id = i.asset_id
       WHERE i.survey_id = ?
       ORDER BY a.asset_id`,
      [req.params.surveyId]
    );
    const items = rows.map((row) => ({
      id: row.survey_item_id,
      item_status: row.item_status,
      baseline_values: parseJson(row.baseline_values),
      proposed_values: parseJson(row.proposed_values),
      current_values: assetSnapshot(row),
      asset_id: row.asset_id,
    }));
    res.json({ survey, items });
  } catch (error) {
    console.error("Error loading asset survey:", error);
    res.status(500).json({ error: "Failed to load asset survey" });
  }
};

exports.submitSurvey = async (req, res) => {
  const submittedItems = req.body?.items;
  if (!Array.isArray(submittedItems) || submittedItems.length === 0) {
    return res.status(400).json({ error: "Select at least one asset to apply survey changes" });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [[survey]] = await conn.query(
      "SELECT id, status FROM asset_surveys WHERE id = ? FOR UPDATE",
      [req.params.surveyId]
    );
    if (!survey) {
      await conn.rollback();
      return res.status(404).json({ error: "Survey not found" });
    }
    if (survey.status !== "Open") {
      await conn.rollback();
      return res.status(409).json({ error: "This survey has already been completed" });
    }
    const submittedIds = submittedItems.map((item) => Number(item.id));
    if (new Set(submittedIds).size !== submittedIds.length) {
      await conn.rollback();
      return res.status(400).json({ error: "Each asset must be submitted only once" });
    }

    const conflicts = [];
    const locked = [];
    for (const item of submittedItems) {
      if (!Number.isInteger(Number(item.id)) || !item.expected_updated_at || !item.values || typeof item.values !== "object") {
        await conn.rollback();
        return res.status(400).json({ error: "Each survey result must include an asset, version, and values" });
      }

      const [[row]] = await conn.query(
        `SELECT i.id AS survey_item_id, i.asset_id, a.id AS database_asset_id, a.*
         FROM asset_survey_items i
         JOIN assets a ON a.id = i.asset_id
         WHERE i.id = ? AND i.survey_id = ?
         FOR UPDATE`,
        [Number(item.id), survey.id]
      );
      if (!row) {
        await conn.rollback();
        return res.status(400).json({ error: "Survey contains an unknown asset" });
      }

      const current = assetSnapshot(row);
      const expectedTime = new Date(item.expected_updated_at).getTime();
      const currentTime = new Date(current.updated_at).getTime();
      const expectedValues = item.expected_values;
      const currentDetails = Object.fromEntries(SURVEY_FIELDS.map((field) => [field, current[field]]));
      const expectedDetails = expectedValues
        ? Object.fromEntries(SURVEY_FIELDS.map((field) => [field, expectedValues[field] ?? ""]))
        : null;
      if (
        !Number.isFinite(expectedTime)
        || expectedTime !== currentTime
        || (expectedDetails && !valuesEqual(currentDetails, expectedDetails))
      ) {
        conflicts.push({
          id: row.survey_item_id,
          asset_id: row.asset_id,
          current_values: current,
          proposed_values: item.values,
        });
      }
      locked.push({ row, current, item, surveyItemId: row.survey_item_id });
    }

    if (conflicts.length) {
      await conn.rollback();
      return res.status(409).json({
        error: "Some assets changed after this survey was opened. Review the current values before submitting again.",
        conflicts,
      });
    }

    let updatedValues = null;
    for (const { row, current, item, surveyItemId } of locked) {
      const proposed = {};
      for (const field of SURVEY_FIELDS) {
        const value = item.values[field];
        proposed[field] = field === "inventory_details"
          ? (value && typeof value === "object" ? value : {})
          : (value === undefined ? current[field] : value);
      }
      if (!proposed.asset_id) {
        await conn.rollback();
        return res.status(400).json({ error: "Asset ID is required for every surveyed asset" });
      }

      const changed = !valuesEqual(
        Object.fromEntries(SURVEY_FIELDS.map((field) => [field, current[field]])),
        proposed
      );
      if (changed) {
        const setClauses = SURVEY_FIELDS.map((field) => `\`${field}\` = ?`);
        const params = SURVEY_FIELDS.map((field) =>
          field === "inventory_details"
            ? JSON.stringify(proposed[field])
            : (proposed[field] === "" ? null : proposed[field])
        );
        await conn.query(
          `UPDATE assets SET ${setClauses.join(", ")},
             asset_name = ?, category = ?, status = ?, operational_status = ?
           WHERE id = ?`,
          [
            ...params,
            proposed.equipment_name || proposed.asset_id,
            proposed.equipment_category || null,
            proposed.operational_status || "In use",
            proposed.operational_status || "In use",
            row.database_asset_id,
          ]
        );
        if ((current.division || null) !== (proposed.division || null)) {
          await conn.query(
            `INSERT INTO asset_division_history
             (asset_id, previous_division, new_division,
              previous_assigned_officer, new_assigned_officer)
             VALUES (?, ?, ?, ?, ?)`,
            [
              row.database_asset_id,
              current.division || null,
              proposed.division || null,
              current.assigned_officer || null,
              proposed.assigned_officer || null,
            ]
          );
        }
        await conn.query(
          `INSERT INTO asset_change_history
           (asset_id, changed_by, survey_id, previous_values, new_values)
           VALUES (?, ?, ?, ?, ?)`,
          [
            row.database_asset_id,
            req.user?.id || null,
            survey.id,
            JSON.stringify(current),
            JSON.stringify(proposed),
          ]
        );
        await conn.query(
          `INSERT INTO asset_activities (asset_id, user_id, action_type, description)
           VALUES (?, ?, 'Survey Updated', ?)`,
          [
            row.database_asset_id,
            req.user?.id || null,
            `Asset details updated during the ${survey.id} survey by supervisor.`,
          ]
        );
      }
      const [[updatedAsset]] = await conn.query(
        "SELECT * FROM assets WHERE id = ?",
        [row.database_asset_id]
      );
      updatedValues = assetSnapshot(updatedAsset);
      await conn.query(
        `UPDATE asset_survey_items
         SET baseline_values = ?, proposed_values = ?, status = 'Surveyed', surveyed_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [JSON.stringify(updatedValues), JSON.stringify(updatedValues), surveyItemId]
      );
    }

    const [[remainingItems]] = await conn.query(
      "SELECT COUNT(*) AS count FROM asset_survey_items WHERE survey_id = ? AND status != 'Surveyed'",
      [survey.id]
    );
    const surveyCompleted = Number(remainingItems.count) === 0;
    if (surveyCompleted) {
      await conn.query(
        "UPDATE asset_surveys SET status = 'Completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?",
        [survey.id]
      );
    }
    await conn.commit();
    res.json({
      message: surveyCompleted
        ? "Asset applied and survey completed"
        : "Asset changes applied",
      survey_completed: surveyCompleted,
      current_values: updatedValues,
    });
  } catch (error) {
    await conn.rollback();
    console.error("Error submitting asset survey:", error);
    res.status(500).json({ error: "Failed to submit asset survey" });
  } finally {
    conn.release();
  }
};

