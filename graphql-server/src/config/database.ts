import pg from "pg";
import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

dotenv.config();

const { Pool } = pg;

const isProduction = process.env.DB_SSL === "true";

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    ...(isProduction && {
        ssl: {
            rejectUnauthorized: true,
            ca: readFileSync(
                resolve(process.cwd(), "certs/global-bundle.pem"),
                "utf8"
            )
        }
    })
});

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL error:", err);
});

// Create the table if it does not exist.
await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        status VARCHAR(50) DEFAULT 'PENDING',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
`);

console.log("Database table initialization completed.");

export { pool };
