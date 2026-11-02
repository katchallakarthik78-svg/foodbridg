const dotenv = require("dotenv");
const path = require("path");
const { Pool } = require("pg");

dotenv.config();
dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config({ path: path.join(__dirname, "../.env") });

const defaultLocalDb = "postgresql://postgres:Karthik@2003@127.0.0.1:5432/foodbridge";
const dbUrl = process.env.DATABASE_URL || defaultLocalDb;
const isRemoteDb = Boolean(
  dbUrl && !dbUrl.includes("localhost") && !dbUrl.includes("127.0.0.1")
);

const pool = new Pool({
  connectionString: dbUrl,
  ssl: isRemoteDb ? { rejectUnauthorized: false } : false,
});

async function viewData() {
  try {
    console.log("\n=======================================================");
    console.log("            FOOD BRIDGE DATABASE INSPECTOR            ");
    console.log("=======================================================\n");

    // 1. Registered Users
    const usersRes = await pool.query(`
      SELECT 
        id,
        full_name,
        email,
        role,
        phone,
        joined,
        donations,
        CASE 
          WHEN profile_image IS NULL OR profile_image = '' THEN 'No photo'
          ELSE 'Photo uploaded (' || LENGTH(profile_image) || ' bytes)'
        END AS avatar_status
      FROM users
      ORDER BY id ASC
    `);

    console.log(`📌 REGISTERED USERS (${usersRes.rows.length} total):`);
    console.table(usersRes.rows);

    // 2. Food Donations with Photos
    const donationsRes = await pool.query(`
      SELECT 
        id,
        donor_name,
        food_name,
        quantity,
        category,
        status,
        address,
        pickup_date,
        pickup_time,
        CASE 
          WHEN image IS NULL OR image = '' THEN 'No photo'
          ELSE 'Photo attached (' || SUBSTRING(image FROM 1 FOR 30) || '...)'
        END AS photo_data
      FROM donations
      ORDER BY id DESC
    `);

    console.log(`\n🥗 FOOD DONATIONS WITH PHOTOS (${donationsRes.rows.length} total):`);
    console.table(donationsRes.rows);

    // 3. Requests
    const requestsRes = await pool.query(`
      SELECT 
        id,
        donation_id,
        title,
        donor_name,
        ngo_name,
        status,
        assigned_to
      FROM requests
      ORDER BY id DESC
    `);

    console.log(`\n🚚 VOLUNTEER & NGO REQUESTS (${requestsRes.rows.length} total):`);
    console.table(requestsRes.rows);

    console.log("\n=======================================================\n");
  } catch (err) {
    console.error("Error inspecting database:", err.message);
  } finally {
    await pool.end();
  }
}

viewData();

