import { pool } from "./database.js";

async function testConnection() {
    try {
        const result = await pool.query(
            "SELECT NOW() AS current_time, current_database() AS database"
        );

        console.log("Database connected successfully!");
        console.log(result.rows[0]);
    } catch (error) {
        console.error("Database connection failed:", error);
    } finally {
        await pool.end();
    }
}

testConnection();
