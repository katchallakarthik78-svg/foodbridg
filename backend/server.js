const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const { Pool } = require("pg");

let bcrypt;
try {
  bcrypt = require("bcryptjs");
} catch {
  bcrypt = require("bcrypt");
}

dotenv.config();
dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config({ path: path.join(__dirname, "../.env") });

const app = express();
const port = process.env.PORT || 8000;

// Always reflect the request origin in dev to avoid CORS mismatches
app.use(
  cors({
    origin: (origin, callback) => callback(null, true),
    credentials: true,
  })
);
app.use(bodyParser.json({ limit: "10mb" }));

const defaultLocalDb = "postgresql://postgres:Karthik@2003@127.0.0.1:5432/foodbridge";
const dbUrl = process.env.DATABASE_URL || defaultLocalDb;
const isRemoteDb = Boolean(
  dbUrl &&
    !dbUrl.includes("localhost") &&
    !dbUrl.includes("127.0.0.1")
);

const pool = new Pool({
  connectionString: dbUrl,
  ssl: isRemoteDb ? { rejectUnauthorized: false } : false,
});

const ensureTables = async () => {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      joined TEXT NOT NULL,
      donations INTEGER DEFAULT 0,
      profile_image TEXT,
      provider TEXT
    );

    CREATE TABLE IF NOT EXISTS donations (
      id SERIAL PRIMARY KEY,
      donor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      donor_name TEXT,
      food_name TEXT,
      quantity TEXT,
      category TEXT,
      pickup_date TEXT,
      pickup_time TEXT,
      address TEXT,
      notes TEXT,
      image TEXT,
      status TEXT DEFAULT 'Available',
      donor_phone TEXT,
      donor_email TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    ALTER TABLE donations ADD COLUMN IF NOT EXISTS donor_phone TEXT;
    ALTER TABLE donations ADD COLUMN IF NOT EXISTS donor_email TEXT;

    CREATE TABLE IF NOT EXISTS requests (
      id SERIAL PRIMARY KEY,
      donation_id INTEGER REFERENCES donations(id) ON DELETE SET NULL,
      title TEXT,
      quantity TEXT,
      status TEXT DEFAULT 'Requested',
      image TEXT,
      donor_name TEXT,
      category TEXT,
      address TEXT,
      pickup_address TEXT,
      pickup_time TEXT,
      dropoff_address TEXT,
      ngo_name TEXT,
      accepted_at TIMESTAMPTZ,
      source TEXT,
      assigned_to TEXT,
      pickup_location JSONB,
      dropoff_location JSONB,
      reward_points INTEGER,
      meals_saved INTEGER,
      donor_phone TEXT,
      donor_email TEXT
    );

    ALTER TABLE requests ADD COLUMN IF NOT EXISTS donor_phone TEXT;
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS donor_email TEXT;
    ALTER TABLE requests ADD COLUMN IF NOT EXISTS notes TEXT;

    UPDATE requests r
    SET
      title = COALESCE(NULLIF(TRIM(d.food_name), ''), r.title),
      quantity = COALESCE(NULLIF(TRIM(d.quantity), ''), r.quantity),
      category = COALESCE(NULLIF(TRIM(d.category), ''), r.category),
      donor_name = COALESCE(NULLIF(TRIM(d.donor_name), ''), r.donor_name),
      pickup_address = COALESCE(NULLIF(TRIM(d.address), ''), r.pickup_address),
      address = COALESCE(NULLIF(TRIM(d.address), ''), r.address),
      pickup_time = COALESCE(
        NULLIF(TRIM(CONCAT_WS(' at ', NULLIF(TRIM(d.pickup_date), ''), NULLIF(TRIM(d.pickup_time), ''))), ''),
        r.pickup_time
      ),
      donor_phone = COALESCE(NULLIF(TRIM(d.donor_phone), ''), r.donor_phone),
      donor_email = COALESCE(NULLIF(TRIM(d.donor_email), ''), r.donor_email),
      notes = COALESCE(NULLIF(TRIM(d.notes), ''), r.notes)
    FROM donations d
    WHERE r.donation_id = d.id
      AND (
        r.title IS NULL OR TRIM(r.title) IN ('', 'Unnamed food', 'Food pickup')
        OR r.donor_name IS NULL OR TRIM(r.donor_name) IN ('', 'Unknown Donor', 'Donor Partner')
        OR r.pickup_address IS NULL OR TRIM(r.pickup_address) = ''
        OR r.pickup_time IS NULL OR TRIM(r.pickup_time) IN ('', 'ASAP')
        OR r.pickup_time = d.pickup_time
      );
  `);
};

let tablesReady = false;
let tablesPromise = null;

const ensureTablesSafe = async () => {
  if (tablesReady) return true;
  if (!tablesPromise) {
    tablesPromise = ensureTables()
      .then(() => {
        tablesReady = true;
        console.log("Database tables verified successfully.");
        return true;
      })
      .catch((err) => {
        console.warn("Database initialization warning:", err.message);
        tablesPromise = null;
        return false;
      });
  }
  return tablesPromise;
};

// Request normalizer and DB tables readiness middleware (supports Vercel Serverless & local dev)
app.use(async (req, res, next) => {
  if (req.url.includes("api/index.js") || req.url === "/api/index") {
    req.url = req.originalUrl || req.url;
  }
  if (!req.url.startsWith("/api") && req.url !== "/" && !req.url.startsWith("/static")) {
    req.url = "/api" + (req.url.startsWith("/") ? req.url : "/" + req.url);
  }
  if (!tablesReady) {
    await ensureTablesSafe();
  }
  next();
});

const normalizeRole = (role) => {
  if (!role) return "Donor";

  const normalized = String(role).trim().toLowerCase();
  if (["donor", "donate", "donation"].includes(normalized)) return "Donor";
  if (["ngo", "receiver", "recipient", "charity", "organization"].includes(normalized)) return "Receiver";
  if (["hero", "volunteer", "food hero", "worker"].includes(normalized)) return "Volunteer";

  return String(role).trim();
};

const mapUser = (row) => ({
  id: row.id,
  fullName: row.full_name,
  email: row.email,
  phone: row.phone,
  role: row.role,
  joined: row.joined,
  donations: row.donations,
  profileImage: row.profile_image,
  provider: row.provider,
});

app.get("/", (req, res) => {
  if (req.accepts("html")) {
    res.send(`
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Food Bridge Backend API</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
            background: #f8fafc;
            color: #1e293b;
            margin: 0;
            padding: 40px 20px;
            display: flex;
            justify-content: center;
          }
          .card {
            background: white;
            border-radius: 16px;
            padding: 36px;
            max-width: 580px;
            width: 100%;
            box-shadow: 0 10px 25px rgba(0,0,0,0.06);
            border: 1px solid #e2e8f0;
          }
          .badge {
            background: #dcfce7;
            color: #15803d;
            font-size: 13px;
            font-weight: 700;
            padding: 4px 12px;
            border-radius: 20px;
            display: inline-block;
            margin-bottom: 12px;
          }
          h1 {
            font-size: 26px;
            margin: 0 0 10px;
            color: #0f172a;
          }
          p {
            color: #64748b;
            line-height: 1.6;
            margin: 0 0 20px;
          }
          .frontend-btn {
            display: block;
            text-align: center;
            background: #2c5530;
            color: white;
            text-decoration: none;
            padding: 14px 24px;
            border-radius: 10px;
            font-weight: 600;
            font-size: 16px;
            box-shadow: 0 4px 12px rgba(44, 85, 48, 0.25);
            transition: all 0.2s ease;
            margin-bottom: 24px;
          }
          .frontend-btn:hover {
            background: #1f3b23;
          }
          .endpoints {
            border-top: 1px solid #f1f5f9;
            padding-top: 18px;
          }
          .endpoints h3 {
            font-size: 14px;
            text-transform: uppercase;
            color: #94a3b8;
            letter-spacing: 0.5px;
            margin: 0 0 10px;
          }
          ul {
            list-style: none;
            padding: 0;
            margin: 0;
          }
          li {
            padding: 6px 0;
            font-size: 14px;
          }
          li a {
            color: #2563eb;
            text-decoration: none;
            font-family: monospace;
          }
          li a:hover {
            text-decoration: underline;
          }
        </style>
      </head>
      <body>
        <div class="card">
          <span class="badge">● Server Active</span>
          <h1>🤝 Food Bridge Backend API</h1>
          <p>
            You have connected to the Food Bridge REST API backend server (port 8000). To view the complete user interface and application pages, click the button below:
          </p>
          <a href="http://localhost:3000" class="frontend-btn">
            👉 Go to Food Bridge Web App (localhost:3000)
          </a>
          <div class="endpoints">
            <h3>Available API Endpoints</h3>
            <ul>
              <li><a href="/api/health">GET /api/health</a> - Health check status</li>
              <li><a href="/api/donations">GET /api/donations</a> - List of food donations</li>
              <li><a href="/api/requests">GET /api/requests</a> - List of volunteer / receiver requests</li>
            </ul>
          </div>
        </div>
      </body>
      </html>
    `);
  } else {
    res.json({
      status: "ok",
      name: "Food Bridge Backend API",
      frontend: "http://localhost:3000",
      endpoints: ["/api/health", "/api/donations", "/api/requests"]
    });
  }
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { fullName, email, phone, password, role, joined } = req.body;
    if (!fullName || !email || !password || !role) {
      return res.status(400).json({ error: "Missing required user fields." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const joinedValue = joined || new Date().toLocaleDateString();
    const normalizedRole = normalizeRole(role);

    const insert = await pool.query(
      `INSERT INTO users (full_name, email, phone, password, role, joined, donations, profile_image)
       VALUES ($1, $2, $3, $4, $5, $6, 0, '')
       RETURNING *`,
      [fullName, email.toLowerCase(), phone || "", hashedPassword, normalizedRole, joinedValue]
    );

    const user = mapUser(insert.rows[0]);
    res.json({ user });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ error: "A user with this email already exists." });
    }
    console.error(error);
    res.status(500).json({ error: "Registration failed." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password, role } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const result = await pool.query("SELECT * FROM users WHERE email = $1", [email.toLowerCase()]);
    const user = result.rows[0];

    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }
    const normalizedRequestedRole = normalizeRole(role);
    if (normalizedRequestedRole && normalizeRole(user.role) !== normalizedRequestedRole) {
      return res.status(403).json({ error: "Selected role does not match registered account role." });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    res.json({ user: mapUser(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Login failed." });
  }
});

app.post("/api/auth/social-login", async (req, res) => {
  try {
    const { email, role, provider } = req.body;
    if (!email || !provider) {
      return res.status(400).json({ error: "Email and provider are required." });
    }

    const emailLower = email.toLowerCase();
    const normalizedRequestedRole = normalizeRole(role);
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [emailLower]);
    const existingUser = result.rows[0];

    if (existingUser) {
      if (normalizedRequestedRole && normalizeRole(existingUser.role) !== normalizedRequestedRole) {
        return res.status(403).json({ error: "Selected role does not match registered account role." });
      }
      await pool.query("UPDATE users SET provider = $1 WHERE id = $2", [provider.toLowerCase(), existingUser.id]);
      return res.json({ user: mapUser(existingUser) });
    }

    const hashedPassword = await bcrypt.hash(`${provider.toLowerCase()}-auth`, 10);
    const newUserResult = await pool.query(
      `INSERT INTO users (full_name, email, phone, password, role, joined, donations, profile_image, provider)
       VALUES ($1, $2, $3, $4, $5, $6, 0, '', $7)
       RETURNING *`,
      [
        email.split("@")[0].replace(/[._-]/g, " "),
        emailLower,
        "",
        hashedPassword,
        normalizedRequestedRole || "Volunteer",
        new Date().toLocaleDateString(),
        provider.toLowerCase(),
      ]
    );

    res.json({ user: mapUser(newUserResult.rows[0]) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Social login failed." });
  }
});

app.post("/api/auth/logout", async (req, res) => {
  res.json({ success: true });
});

app.put("/api/users/me", async (req, res) => {
  try {
    const updates = req.body;
    if (!updates.email) {
      return res.status(400).json({ error: "Email is required for user updates." });
    }

    const result = await pool.query("SELECT * FROM users WHERE email = $1", [updates.email.toLowerCase()]);
    const user = result.rows[0];
    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    const fields = [];
    const values = [];
    let index = 1;
    Object.keys(updates).forEach((key) => {
      if (key === "email") return;
      const column = key === "profileImage" ? "profile_image" : key;
      fields.push(`${column} = $${index}`);
      values.push(updates[key]);
      index += 1;
    });

    if (fields.length === 0) {
      return res.json({ user: mapUser(user) });
    }

    const query = `UPDATE users SET ${fields.join(", ")} WHERE email = $${index} RETURNING *`;
    values.push(updates.email.toLowerCase());

    const updated = await pool.query(query, values);
    res.json({ user: mapUser(updated.rows[0]) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Profile update failed." });
  }
});

app.get("/api/donations", async (req, res) => {
  try {
    const donations = await pool.query(`
      SELECT
        d.*,
        COALESCE(NULLIF(d.donor_phone, ''), u.phone, '') AS donor_phone,
        COALESCE(NULLIF(d.donor_email, ''), u.email, '') AS donor_email,
        COALESCE(NULLIF(d.donor_name, ''), u.full_name, 'Unknown Donor') AS donor_name
      FROM donations d
      LEFT JOIN LATERAL (
        SELECT id, phone, email, full_name
        FROM users u
        WHERE u.id = d.donor_id
           OR (
             d.donor_id IS NULL
             AND NULLIF(TRIM(d.donor_email), '') IS NOT NULL
             AND LOWER(u.email) = LOWER(TRIM(d.donor_email))
           )
           OR (
             d.donor_id IS NULL
             AND NULLIF(TRIM(d.donor_email), '') IS NULL
             AND NULLIF(TRIM(d.donor_name), '') IS NOT NULL
             AND u.role = 'Donor'
             AND LOWER(u.full_name) = LOWER(TRIM(d.donor_name))
           )
        ORDER BY (u.id = d.donor_id) DESC, u.id ASC
        LIMIT 1
      ) u ON TRUE
      ORDER BY d.created_at DESC, d.id DESC
    `);
    res.json({ donations: donations.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to fetch donations." });
  }
});

app.post("/api/donations", async (req, res) => {
  try {
    const donation = req.body;
    let donorId = null;
    let donorPhone = donation.mobileNumber || donation.donorPhone || donation.phone || null;
    let donorEmail = donation.email || donation.donorEmail || null;

    if (donation.email) {
      const u = await pool.query("SELECT id, phone, email, full_name FROM users WHERE LOWER(email) = $1", [donation.email.toLowerCase()]);
      if (u.rows.length > 0) {
        donorId = u.rows[0].id;
        if (!donorPhone) donorPhone = u.rows[0].phone;
        if (!donorEmail) donorEmail = u.rows[0].email;
      }
    }

    const insert = await pool.query(
      `INSERT INTO donations (donor_id, donor_name, food_name, quantity, category, pickup_date, pickup_time, address, notes, image, status, donor_phone, donor_email)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [
        donorId,
        donation.donorName || donation.donor_name || "Anonymous",
        donation.foodName || donation.food_name,
        donation.quantity,
        donation.category,
        donation.pickupDate || donation.pickup_date,
        donation.pickupTime || donation.pickup_time,
        donation.address,
        donation.notes,
        donation.image,
        donation.status || "Available",
        donorPhone,
        donorEmail,
      ]
    );

    if (donation.email) {
      await pool.query("UPDATE users SET donations = donations + 1 WHERE email = $1", [donation.email.toLowerCase()]);
    }

    res.json({ donation: insert.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to save donation." });
  }
});

app.put("/api/donations/:id", async (req, res) => {
  try {
    const updates = req.body;
    const fields = [];
    const values = [];
    let index = 1;

    Object.keys(updates).forEach((key) => {
      const column =
        key === "foodName"
          ? "food_name"
          : key === "pickupDate"
          ? "pickup_date"
          : key === "pickupTime"
          ? "pickup_time"
          : key === "donorName"
          ? "donor_name"
          : key === "donorPhone" || key === "mobileNumber"
          ? "donor_phone"
          : key === "donorEmail"
          ? "donor_email"
          : key;
      fields.push(`${column} = $${index}`);
      values.push(updates[key]);
      index += 1;
    });

    if (fields.length === 0) {
      return res.status(400).json({ error: "No donation fields to update." });
    }

    const query = `UPDATE donations SET ${fields.join(", ")} WHERE id = $${index} RETURNING *`;
    values.push(req.params.id);

    const updated = await pool.query(query, values);
    res.json({ donation: updated.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to update donation." });
  }
});

app.get("/api/requests", async (req, res) => {
  try {
    const requests = await pool.query(`
      SELECT
        r.id::text AS id,
        r.donation_id,
        COALESCE(
          NULLIF(TRIM(d.food_name), ''),
          NULLIF(NULLIF(NULLIF(TRIM(r.title), ''), 'Unnamed food'), 'Food pickup'),
          'Food pickup'
        ) AS title,
        COALESCE(
          NULLIF(TRIM(d.quantity), ''),
          NULLIF(NULLIF(TRIM(r.quantity), ''), 'N/A'),
          'N/A'
        ) AS quantity,
        r.status,
        COALESCE(NULLIF(TRIM(d.category), ''), NULLIF(TRIM(r.category), ''), '') AS category,
        COALESCE(NULLIF(d.image, ''), NULLIF(r.image, ''), '') AS image,
        COALESCE(NULLIF(TRIM(d.address), ''), NULLIF(TRIM(r.pickup_address), ''), NULLIF(TRIM(r.address), ''), '') AS pickup_address,
        COALESCE(NULLIF(TRIM(d.address), ''), NULLIF(TRIM(r.address), ''), NULLIF(TRIM(r.pickup_address), ''), '') AS address,
        COALESCE(
          NULLIF(TRIM(CONCAT_WS(' at ', NULLIF(TRIM(d.pickup_date), ''), NULLIF(TRIM(d.pickup_time), ''))), ''),
          NULLIF(TRIM(r.pickup_time), ''),
          'ASAP'
        ) AS pickup_time,
        d.pickup_date AS pickup_date,
        r.dropoff_address,
        r.ngo_name,
        r.accepted_at,
        r.source,
        NULLIF(TRIM(r.assigned_to), '') AS assigned_to,
        r.pickup_location,
        r.dropoff_location,
        r.reward_points,
        r.meals_saved,
        COALESCE(NULLIF(TRIM(d.notes), ''), NULLIF(TRIM(r.notes), ''), '') AS notes,
        COALESCE(NULLIF(TRIM(r.donor_phone), ''), NULLIF(TRIM(d.donor_phone), ''), u.phone, '') AS donor_phone,
        COALESCE(NULLIF(TRIM(r.donor_email), ''), NULLIF(TRIM(d.donor_email), ''), u.email, '') AS donor_email,
        COALESCE(
          NULLIF(TRIM(d.donor_name), ''),
          NULLIF(NULLIF(NULLIF(TRIM(r.donor_name), ''), 'Unknown Donor'), 'Donor Partner'),
          u.full_name,
          'Donor Partner'
        ) AS donor_name,
        0 AS sort_group,
        r.id AS sort_id
      FROM requests r
      LEFT JOIN donations d ON r.donation_id = d.id
      LEFT JOIN LATERAL (
        SELECT id, phone, email, full_name
        FROM users u
        WHERE u.id = d.donor_id
           OR (
             d.donor_id IS NULL
             AND NULLIF(TRIM(d.donor_email), '') IS NOT NULL
             AND LOWER(u.email) = LOWER(TRIM(d.donor_email))
           )
        ORDER BY (u.id = d.donor_id) DESC, u.id ASC
        LIMIT 1
      ) u ON TRUE

      UNION ALL

      SELECT
        'donation-' || d.id::text AS id,
        d.id AS donation_id,
        COALESCE(NULLIF(TRIM(d.food_name), ''), 'Food pickup') AS title,
        COALESCE(NULLIF(TRIM(d.quantity), ''), 'N/A') AS quantity,
        COALESCE(NULLIF(TRIM(d.status), ''), 'Available') AS status,
        COALESCE(NULLIF(TRIM(d.category), ''), '') AS category,
        COALESCE(NULLIF(d.image, ''), '') AS image,
        COALESCE(NULLIF(TRIM(d.address), ''), '') AS pickup_address,
        COALESCE(NULLIF(TRIM(d.address), ''), '') AS address,
        COALESCE(
          NULLIF(TRIM(CONCAT_WS(' at ', NULLIF(TRIM(d.pickup_date), ''), NULLIF(TRIM(d.pickup_time), ''))), ''),
          'ASAP'
        ) AS pickup_time,
        d.pickup_date AS pickup_date,
        'Delivery location pending NGO claim' AS dropoff_address,
        'Direct Donor Pickup' AS ngo_name,
        d.created_at AS accepted_at,
        'Donor Listing' AS source,
        NULL::text AS assigned_to,
        NULL::jsonb AS pickup_location,
        NULL::jsonb AS dropoff_location,
        20 AS reward_points,
        NULL::integer AS meals_saved,
        COALESCE(NULLIF(TRIM(d.notes), ''), '') AS notes,
        COALESCE(NULLIF(TRIM(d.donor_phone), ''), u.phone, '') AS donor_phone,
        COALESCE(NULLIF(TRIM(d.donor_email), ''), u.email, '') AS donor_email,
        COALESCE(NULLIF(TRIM(d.donor_name), ''), u.full_name, 'Donor Partner') AS donor_name,
        1 AS sort_group,
        d.id AS sort_id
      FROM donations d
      LEFT JOIN LATERAL (
        SELECT id, phone, email, full_name
        FROM users u
        WHERE u.id = d.donor_id
           OR (
             d.donor_id IS NULL
             AND NULLIF(TRIM(d.donor_email), '') IS NOT NULL
             AND LOWER(u.email) = LOWER(TRIM(d.donor_email))
           )
        ORDER BY (u.id = d.donor_id) DESC, u.id ASC
        LIMIT 1
      ) u ON TRUE
      WHERE LOWER(TRIM(COALESCE(d.status, 'available'))) IN ('available', 'accepted', 'requested')
        AND NOT EXISTS (
          SELECT 1 FROM requests r2 WHERE r2.donation_id = d.id
        )

      ORDER BY sort_group ASC, sort_id DESC
    `);
    res.json({ requests: requests.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to fetch requests." });
  }
});

app.post("/api/requests", async (req, res) => {
  try {
    const request = req.body;
    const donationId = request.donationId || request.donation_id || null;
    if (donationId != null) {
      const existing = await pool.query("SELECT * FROM requests WHERE donation_id = $1 LIMIT 1", [donationId]);
      if (existing.rows.length > 0) {
        return res.json({ request: existing.rows[0] });
      }
    }

    const donorPhone = request.donorPhone || request.donor_phone || null;
    const donorEmail = request.donorEmail || request.donor_email || null;

    const insert = await pool.query(
      `INSERT INTO requests (donation_id, title, quantity, status, image, donor_name, category, address, pickup_address, pickup_time, dropoff_address, ngo_name, accepted_at, source, assigned_to, pickup_location, dropoff_location, reward_points, meals_saved, donor_phone, donor_email, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22)
       RETURNING *`,
      [
        donationId,
        request.title,
        request.quantity,
        request.status || "Requested",
        request.image,
        request.donorName || request.donor_name,
        request.category,
        request.address,
        request.pickup_address,
        request.pickup_time,
        request.dropoff_address,
        request.ngo_name,
        request.acceptedAt,
        request.source,
        request.assigned_to,
        request.pickup_location ? JSON.stringify(request.pickup_location) : null,
        request.dropoff_location ? JSON.stringify(request.dropoff_location) : null,
        request.reward_points,
        request.meals_saved,
        donorPhone,
        donorEmail,
        request.notes || null,
      ]
    );
    res.json({ request: insert.rows[0] });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to save request." });
  }
});

app.put("/api/requests/:id", async (req, res) => {
  try {
    const updates = req.body;
    const rawId = String(req.params.id || "");
    let targetRequestId = rawId;

    if (rawId.startsWith("donation-")) {
      const donationId = Number.parseInt(rawId.replace("donation-", ""), 10);
      if (!Number.isFinite(donationId)) {
        return res.status(400).json({ error: "Invalid donation request id." });
      }
      const existingReq = await pool.query("SELECT * FROM requests WHERE donation_id = $1 LIMIT 1", [donationId]);
      if (existingReq.rows.length > 0) {
        targetRequestId = String(existingReq.rows[0].id);
      } else {
        const donRes = await pool.query("SELECT * FROM donations WHERE id = $1 LIMIT 1", [donationId]);
        const d = donRes.rows[0];
        if (!d) {
          return res.status(404).json({ error: "Donation not found." });
        }
        const pickupSchedule = [d.pickup_date, d.pickup_time].filter(Boolean).join(" at ") || "ASAP";
        const inserted = await pool.query(
          `INSERT INTO requests (donation_id, title, quantity, status, image, donor_name, category, address, pickup_address, pickup_time, dropoff_address, ngo_name, accepted_at, source, assigned_to, donor_phone, donor_email, notes)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW(),$13,$14,$15,$16,$17)
           RETURNING *`,
          [
            d.id,
            d.food_name || "Food pickup",
            d.quantity || "N/A",
            updates.status || "volunteer_assigned",
            d.image || "",
            d.donor_name || "Donor Partner",
            d.category || "",
            d.address || "",
            d.address || "",
            pickupSchedule,
            updates.dropoff_address || "Delivery location pending NGO claim",
            updates.ngo_name || "Direct Donor Pickup",
            "Volunteer Portal",
            updates.assigned_to || null,
            d.donor_phone || null,
            d.donor_email || null,
            d.notes || null,
          ]
        );
        targetRequestId = String(inserted.rows[0].id);
      }
    }

    const fields = [];
    const values = [];
    let index = 1;

    Object.keys(updates).forEach((key) => {
      const columnMap = {
        assigned_to: "assigned_to",
        status: "status",
        dropoff_address: "dropoff_address",
        pickup_address: "pickup_address",
        pickup_time: "pickup_time",
      };
      const column = columnMap[key] || key;
      let value = updates[key];
      if (key === "pickup_location" || key === "dropoff_location") {
        value = JSON.stringify(value);
      }
      fields.push(`${column} = $${index}`);
      values.push(value);
      index += 1;
    });

    if (fields.length === 0) {
      return res.status(400).json({ error: "No request fields to update." });
    }

    const query = `UPDATE requests SET ${fields.join(", ")} WHERE id = $${index} RETURNING *`;
    values.push(targetRequestId);

    const updated = await pool.query(query, values);
    const updatedRow = updated.rows[0];

    if (updatedRow?.donation_id && updates.status) {
      const statusMap = {
        volunteer_assigned: "Pending pickup",
        picked_up: "In Progress",
        delivering: "In Progress",
        delivered: "Delivered",
      };
      const mappedDonationStatus = statusMap[String(updates.status).trim().toLowerCase()];
      if (mappedDonationStatus) {
        await pool.query("UPDATE donations SET status = $1 WHERE id = $2", [
          mappedDonationStatus,
          updatedRow.donation_id,
        ]);
      }
    }

    res.json({ request: updatedRow });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Unable to update request." });
  }
});



const startServer = async () => {
  try {
    await ensureTablesSafe();
    const host = process.env.HOST;
    const onReady = () => {
      console.log(`Backend listening on http://${host || "localhost"}:${port}`);
    };
    if (host) {
      app.listen(port, host, onReady);
    } else {
      app.listen(port, onReady);
    }
  } catch (error) {
    console.error("Failed to start server", error);
  }
};

if (require.main === module) {
  startServer();
}

module.exports = app;
