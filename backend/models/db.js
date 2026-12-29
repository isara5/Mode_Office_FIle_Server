/**
 * models/db.js - MySQL connection pool and DB initialisation
 */

const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

function getSslConfig() {
  if (
    process.env.DB_SSL === "false" ||
    (process.env.DB_SSL_MODE || "").toLowerCase() === "disabled"
  ) {
    return undefined;
  }
  if (process.env.DB_SSL_CA) {
    const caPath = path.resolve(__dirname, "..", process.env.DB_SSL_CA);
    if (fs.existsSync(caPath)) {
      return { ca: fs.readFileSync(caPath), rejectUnauthorized: true };
    }
    return { rejectUnauthorized: false };
  }
  if (
    process.env.DB_SSL === "true" ||
    (process.env.DB_SSL_MODE || "").toLowerCase() === "required" ||
    (process.env.DB_HOST && process.env.DB_HOST.includes("tidbcloud.com"))
  ) {
    return { minVersion: "TLSv1.2", rejectUnauthorized: true };
  }
  if (
    process.env.DB_HOST &&
    process.env.DB_HOST !== "localhost" &&
    process.env.DB_HOST !== "127.0.0.1"
  ) {
    return { rejectUnauthorized: false };
  }
  return undefined;
}

const dbConfig = {
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD ?? process.env.DB_PASS ?? "",
  database: process.env.DB_NAME || "mde_file_management",
  ssl: getSslConfig(),
  waitForConnections: true,
  connectionLimit: 10,
};

const db = mysql.createPool(dbConfig);

async function ensureDatabaseExists() {
  const { database, waitForConnections, connectionLimit, ...baseConfig } = dbConfig;
  const conn = await mysql.createConnection(baseConfig);
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\``);
  } finally {
    await conn.end();
  }
}

async function columnExists(conn, tableName, columnName) {
  const [rows] = await conn.query(
    "SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1",
    [tableName, columnName]
  );
  return rows.length > 0;
}

// ── Schema bootstrap ─────────────────────────────────────────
async function initDB() {
  await ensureDatabaseExists();
  const conn = await db.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id         INT AUTO_INCREMENT PRIMARY KEY,
        dept_name  VARCHAR(100) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        username      VARCHAR(50) NOT NULL,
        email         VARCHAR(100) UNIQUE,
        password_hash TEXT NOT NULL,
        dept_id       INT,
        role          VARCHAR(20) DEFAULT 'user',
        is_active     TINYINT(1)  DEFAULT 1,
        created_at    TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (dept_id) REFERENCES departments(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS responsible_persons (
        id      INT AUTO_INCREMENT PRIMARY KEY,
        name    VARCHAR(100) NOT NULL,
        email   VARCHAR(100),
        dept_id INT,
        FOREIGN KEY (dept_id) REFERENCES departments(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS documents (
        id                   INT AUTO_INCREMENT PRIMARY KEY,
        doc_name             TEXT NOT NULL,
        file_name            TEXT NOT NULL,
        file_path            TEXT NOT NULL,
        file_type            VARCHAR(50),
        file_size            BIGINT      DEFAULT 0,
        uploader_id          INT,
        dept_id              INT,
        responsible_persons  JSON,
        status               VARCHAR(20) DEFAULT 'draft',
        is_deleted           TINYINT(1)  DEFAULT 0,
        created_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
        updated_at           TIMESTAMP   DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (uploader_id) REFERENCES users(id)        ON DELETE SET NULL,
        FOREIGN KEY (dept_id)     REFERENCES departments(id)  ON DELETE SET NULL,
        CHECK (status IN ('draft','final'))
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS document_logs (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        doc_id      INT,
        edited_by   INT,
        action_type VARCHAR(50),
        old_value   JSON,
        new_value   JSON,
        changed_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (doc_id)    REFERENCES documents(id) ON DELETE CASCADE,
        FOREIGN KEY (edited_by) REFERENCES users(id)     ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS document_shares (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        doc_id         INT NOT NULL,
        shared_by      INT,
        shared_with    INT NOT NULL,
        created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_doc_user (doc_id, shared_with),
        FOREIGN KEY (doc_id)      REFERENCES documents(id) ON DELETE CASCADE,
        FOREIGN KEY (shared_by)   REFERENCES users(id)     ON DELETE SET NULL,
        FOREIGN KEY (shared_with) REFERENCES users(id)     ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS projects (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        project_name  VARCHAR(255) NOT NULL,
        description   TEXT NULL,
        created_by    INT NULL,
        deadline      DATE NULL,
        status        VARCHAR(20) DEFAULT 'active',
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS tasks (
        id           INT AUTO_INCREMENT PRIMARY KEY,
        project_id   INT NULL,
        task_name    VARCHAR(255) NOT NULL,
        assigned_by  INT,
        assigned_to  INT,
        deadline     DATE NULL,
        status       VARCHAR(20)  DEFAULT 'pending',
        created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
        updated_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (project_id)  REFERENCES projects(id) ON DELETE CASCADE,
        CHECK (status IN ('pending','completed'))
      )
    `);

    if (!(await columnExists(conn, "users", "permissions"))) {
      await conn.query("ALTER TABLE users ADD COLUMN permissions JSON NULL");
    }

    if (!(await columnExists(conn, "tasks", "project_id"))) {
      await conn.query("ALTER TABLE tasks ADD COLUMN project_id INT NULL AFTER id");
      await conn.query("ALTER TABLE tasks ADD CONSTRAINT fk_tasks_project_id FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE");
    }

    if (!(await columnExists(conn, "tasks", "deadline"))) {
      await conn.query("ALTER TABLE tasks ADD COLUMN deadline DATE NULL AFTER assigned_to");
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS task_assignments (
        id            INT AUTO_INCREMENT PRIMARY KEY,
        task_id       INT NOT NULL,
        user_id       INT NOT NULL,
        is_completed  TINYINT(1) DEFAULT 0,
        completed_at  TIMESTAMP NULL DEFAULT NULL,
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_task_user (task_id, user_id),
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    if (!(await columnExists(conn, "task_assignments", "approval_status"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN approval_status VARCHAR(20) DEFAULT 'pending' AFTER completed_at");
    }

    if (!(await columnExists(conn, "task_assignments", "feedback"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN feedback TEXT NULL AFTER approval_status");
    }

    if (!(await columnExists(conn, "task_assignments", "submitted_at"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN submitted_at TIMESTAMP NULL DEFAULT NULL AFTER feedback");
    }

    if (!(await columnExists(conn, "task_assignments", "submission_text"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN submission_text TEXT NULL AFTER submitted_at");
    }

    if (!(await columnExists(conn, "task_assignments", "file_name"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN file_name VARCHAR(255) NULL AFTER submission_text");
    }

    if (!(await columnExists(conn, "task_assignments", "file_path"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN file_path VARCHAR(255) NULL AFTER file_name");
    }

    if (!(await columnExists(conn, "task_assignments", "file_size"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN file_size BIGINT NULL AFTER file_path");
    }

    if (!(await columnExists(conn, "task_assignments", "file_type"))) {
      await conn.query("ALTER TABLE task_assignments ADD COLUMN file_type VARCHAR(100) NULL AFTER file_size");
    }

    await conn.query(`
      CREATE TABLE IF NOT EXISTS task_attachments (
        id           INT AUTO_INCREMENT PRIMARY KEY,
        task_id      INT NOT NULL,
        uploader_id  INT NULL,
        file_name    VARCHAR(255) NOT NULL,
        file_path    VARCHAR(255) NOT NULL,
        file_size    BIGINT DEFAULT 0,
        file_type    VARCHAR(100),
        created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
        FOREIGN KEY (uploader_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id               INT AUTO_INCREMENT PRIMARY KEY,
        user_id          INT NOT NULL,
        notification_key VARCHAR(191) NOT NULL,
        type             VARCHAR(50) NOT NULL,
        title            VARCHAR(255) NOT NULL,
        body             TEXT,
        link             VARCHAR(255),
        is_read          TINYINT(1) DEFAULT 0,
        read_at          TIMESTAMP NULL DEFAULT NULL,
        created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_notification_key (user_id, notification_key),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS govscribe_drafts (
        user_id                     INT PRIMARY KEY,
        ref_no                      VARCHAR(255),
        your_no                     VARCHAR(255),
        date                        VARCHAR(255),
        recipient_designation       VARCHAR(255),
        recipient_company           VARCHAR(255),
        subject                     TEXT,
        body_content                TEXT,
        signatory_left_name         VARCHAR(255),
        signatory_left_designation  VARCHAR(255),
        signatory_right_name        VARCHAR(255),
        signatory_right_designation VARCHAR(255),
        selected_theme              VARCHAR(50),
        updated_at                  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS assets (
        id               INT AUTO_INCREMENT PRIMARY KEY,
        asset_id         VARCHAR(50) UNIQUE,
        asset_name       VARCHAR(255) NOT NULL,
        description      TEXT,
        category         VARCHAR(100),
        serial_id        VARCHAR(100),
        status           VARCHAR(50) DEFAULT 'Available',
        assigned_user_id INT,
        image_path       VARCHAR(255),
        created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (assigned_user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Ensure rich asset register columns exist
    const assetCols = [
      { name: "asset_class", type: "VARCHAR(100) NULL" },
      { name: "equipment_category", type: "VARCHAR(100) NULL" },
      { name: "equipment_name", type: "VARCHAR(255) NULL" },
      { name: "brand", type: "VARCHAR(255) NULL" },
      { name: "model", type: "VARCHAR(255) NULL" },
      { name: "asset_tag_number", type: "VARCHAR(100) NULL" },
      { name: "processor", type: "VARCHAR(255) NULL" },
      { name: "storage", type: "VARCHAR(100) NULL" },
      { name: "ram", type: "VARCHAR(100) NULL" },
      { name: "operating_system", type: "VARCHAR(100) NULL" },
      { name: "ip_address", type: "VARCHAR(100) NULL" },
      { name: "division", type: "VARCHAR(100) NULL" },
      { name: "assigned_officer", type: "VARCHAR(255) NULL" },
      { name: "designation", type: "VARCHAR(100) NULL" },
      { name: "equipment_condition", type: "VARCHAR(100) NULL" },
      { name: "operational_status", type: "VARCHAR(100) NULL" },
      { name: "remarks", type: "TEXT NULL" },
      { name: "purchase_date", type: "DATE NULL" },
      { name: "purchased_from", type: "VARCHAR(255) NULL" },
      { name: "premises", type: "VARCHAR(255) NULL" },
      { name: "maintained_by", type: "VARCHAR(255) NULL" },
      { name: "manufacturer", type: "VARCHAR(255) NULL" },
      { name: "material", type: "VARCHAR(100) NULL" },
      { name: "asset_size", type: "VARCHAR(100) NULL" },
      { name: "color", type: "VARCHAR(100) NULL" },
      { name: "shape", type: "VARCHAR(100) NULL" },
      { name: "total_cost", type: "DECIMAL(12,2) NULL" },
      { name: "warranty", type: "VARCHAR(255) NULL" },
      { name: "other_info", type: "TEXT NULL" },
      { name: "inventory_details", type: "JSON NULL" },
      { name: "qr_code_data", type: "TEXT NULL" },
      { name: "qr_code_path", type: "VARCHAR(255) NULL" },
      { name: "created_at", type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP" },
      { name: "updated_at", type: "TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP" },
    ];
    for (const c of assetCols) {
      if (!(await columnExists(conn, "assets", c.name))) {
        await conn.query(`ALTER TABLE assets ADD COLUMN \`${c.name}\` ${c.type}`);
      }
    }
    await conn.query(`
      UPDATE assets
      SET created_at = COALESCE(created_at, CURRENT_TIMESTAMP),
          updated_at = COALESCE(updated_at, created_at, CURRENT_TIMESTAMP)
      WHERE created_at IS NULL OR updated_at IS NULL
    `);
    await conn.query(`
      UPDATE assets
      SET asset_class = CASE
        WHEN category = 'Furniture' OR equipment_category = 'Furniture' THEN 'Furniture'
        ELSE 'Equipment'
      END
      WHERE asset_class IS NULL OR asset_class = ''
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS project_activities (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        project_id  INT NOT NULL,
        user_id     INT,
        action_type VARCHAR(50) NOT NULL,
        description TEXT,
        task_id     INT NULL,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS asset_activities (
        id          INT AUTO_INCREMENT PRIMARY KEY,
        asset_id    INT NOT NULL,
        user_id     INT,
        action_type VARCHAR(50) NOT NULL,
        description TEXT,
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS asset_division_history (
        id               INT AUTO_INCREMENT PRIMARY KEY,
        asset_id         INT NOT NULL,
        previous_division VARCHAR(100) NULL,
        new_division     VARCHAR(100) NULL,
        previous_assigned_officer VARCHAR(255) NULL,
        new_assigned_officer VARCHAR(255) NULL,
        changed_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS asset_change_history (
        id INT AUTO_INCREMENT PRIMARY KEY,
        asset_id INT NOT NULL,
        changed_by INT NULL,
        survey_id INT NULL,
        previous_values JSON NOT NULL,
        new_values JSON NOT NULL,
        changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE,
        FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS asset_surveys (
        id INT AUTO_INCREMENT PRIMARY KEY,
        year SMALLINT NOT NULL,
        description VARCHAR(255) NOT NULL,
        division VARCHAR(100) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Open',
        created_by INT NULL,
        completed_at TIMESTAMP NULL DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    await conn.query(`
      CREATE TABLE IF NOT EXISTS asset_survey_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        survey_id INT NOT NULL,
        asset_id INT NOT NULL,
        baseline_values JSON NOT NULL,
        proposed_values JSON NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Pending',
        surveyed_at TIMESTAMP NULL DEFAULT NULL,
        UNIQUE KEY uniq_survey_asset (survey_id, asset_id),
        FOREIGN KEY (survey_id) REFERENCES asset_surveys(id) ON DELETE CASCADE,
        FOREIGN KEY (asset_id) REFERENCES assets(id) ON DELETE CASCADE
      )
    `);

    if (!(await columnExists(conn, "asset_division_history", "previous_assigned_officer"))) {
      await conn.query(
        "ALTER TABLE asset_division_history ADD COLUMN previous_assigned_officer VARCHAR(255) NULL AFTER new_division"
      );
    }
    if (!(await columnExists(conn, "asset_division_history", "new_assigned_officer"))) {
      await conn.query(
        "ALTER TABLE asset_division_history ADD COLUMN new_assigned_officer VARCHAR(255) NULL AFTER previous_assigned_officer"
      );
    }

    const [divisionHistoryToBackfill] = await conn.query(`
      SELECT h.id, h.asset_id, h.changed_at, a.assigned_officer AS current_assigned_officer
      FROM asset_division_history h
      JOIN assets a ON a.id = h.asset_id
      WHERE h.previous_assigned_officer IS NULL
         OR h.new_assigned_officer IS NULL
      ORDER BY h.asset_id, h.changed_at, h.id
    `);
    const [reassignmentActivities] = divisionHistoryToBackfill.length
      ? await conn.query(`
          SELECT asset_id, description, created_at
          FROM asset_activities
          WHERE action_type = 'Reassigned'
            AND asset_id IN (
              SELECT DISTINCT asset_id
              FROM asset_division_history
              WHERE previous_assigned_officer IS NULL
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

    for (const history of divisionHistoryToBackfill) {
      const activities = reassignmentsByAsset.get(history.asset_id) || [];
      const historyTimestamp = new Date(history.changed_at).getTime();
      const previousAssignment = activities
        .filter((activity) => new Date(activity.created_at).getTime() <= historyTimestamp)
        .pop();
      const loggedOfficer = previousAssignment?.description?.match(
        /^Asset assigned to officer (.*)\.$/
      )?.[1];
      const previousOfficer = loggedOfficer || history.current_assigned_officer;
      const newOfficer = previousOfficer;

      if (previousOfficer || newOfficer) {
        await conn.query(
          `UPDATE asset_division_history
           SET previous_assigned_officer = COALESCE(previous_assigned_officer, ?),
               new_assigned_officer = COALESCE(new_assigned_officer, ?)
           WHERE id = ?`,
          [previousOfficer || null, newOfficer || null, history.id]
        );
      }
    }

    // Backfill old single-assignee tasks into task_assignments once.
    await conn.query(
      `INSERT IGNORE INTO task_assignments (task_id, user_id, is_completed, completed_at)
       SELECT t.id,
              t.assigned_to,
              CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END,
              CASE WHEN t.status = 'completed' THEN t.updated_at ELSE NULL END
       FROM tasks t
       WHERE t.assigned_to IS NOT NULL`
    );

    // Seed default admin if none exists
    const [admins] = await conn.query(
      "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
    );
    if (admins.length === 0) {
      const adminEmail = process.env.ADMIN_EMAIL || "admin@mde.gov.lk";
      const adminPassword = process.env.ADMIN_PASSWORD || "admin@MDE2025";
      const hash = await bcrypt.hash(adminPassword, 10);
      await conn.query(
        "INSERT INTO users (username, email, password_hash, role) VALUES (?,?,?,?)",
        ["admin", adminEmail, hash, "admin"]
      );
      console.log(`✅  Default admin created: ${adminEmail} / ${adminPassword}`);
    }

    // Seed test user if none exists
    const [testUsers] = await conn.query(
      "SELECT id FROM users WHERE email = 'testuser@mde.gov.lk' LIMIT 1"
    );
    let testUserId;
    if (testUsers.length === 0) {
      const hash = await bcrypt.hash("test@MDE2025", 10);
      const [res] = await conn.query(
        "INSERT INTO users (username, email, password_hash, role) VALUES (?,?,?,?)",
        ["testuser", "testuser@mde.gov.lk", hash, "user"]
      );
      testUserId = res.insertId;
      console.log("✅  Test user created: testuser@mde.gov.lk / test@MDE2025");
    } else {
      testUserId = testUsers[0].id;
    }

    // Seed dummy projects for test user
    const [testProjects] = await conn.query(
      "SELECT id FROM projects WHERE created_by = ? LIMIT 1", [testUserId]
    );

    if (testProjects.length === 0) {
      const [p1] = await conn.query(
        "INSERT INTO projects (project_name, description, created_by, deadline, status) VALUES (?,?,?,?,?)",
        ["Digital Transformation Initiative 2026", "A strategic project to digitize government processes.", testUserId, "2026-12-31", "active"]
      );
      const [p2] = await conn.query(
        "INSERT INTO projects (project_name, description, created_by, deadline, status) VALUES (?,?,?,?,?)",
        ["National E-ID System Rollout", "Implementation of the new electronic identity card system nationwide.", testUserId, "2026-10-15", "active"]
      );

      const p1Id = p1.insertId;
      const p2Id = p2.insertId;

      // Seed dummy tasks for test user
      const [t1] = await conn.query(
        "INSERT INTO tasks (project_id, task_name, assigned_by, assigned_to, deadline, status) VALUES (?,?,?,?,?,?)",
        [p1Id, "Finalize vendor selection for cloud infrastructure", testUserId, testUserId, "2026-07-15", "pending"]
      );
      const [t2] = await conn.query(
        "INSERT INTO tasks (project_id, task_name, assigned_by, assigned_to, deadline, status) VALUES (?,?,?,?,?,?)",
        [p1Id, "Draft initial policy guidelines", testUserId, testUserId, "2026-08-01", "completed"]
      );
      const [t3] = await conn.query(
        "INSERT INTO tasks (project_id, task_name, assigned_by, assigned_to, deadline, status) VALUES (?,?,?,?,?,?)",
        [p2Id, "Review biometric security standards", testUserId, testUserId, "2026-07-10", "pending"]
      );

      // Add to task_assignments
      await conn.query("INSERT INTO task_assignments (task_id, user_id, is_completed, completed_at) VALUES (?,?,?,?)", [t1.insertId, testUserId, 0, null]);
      await conn.query("INSERT INTO task_assignments (task_id, user_id, is_completed, completed_at) VALUES (?,?,?,?)", [t2.insertId, testUserId, 1, new Date()]);
      await conn.query("INSERT INTO task_assignments (task_id, user_id, is_completed, completed_at) VALUES (?,?,?,?)", [t3.insertId, testUserId, 0, null]);

      console.log("✅  Test projects and tasks seeded for test user.");
    }

    console.log("✅  Database initialised");
  } finally {
    conn.release();
  }
}

module.exports = { db, initDB };
