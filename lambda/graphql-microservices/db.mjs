import pg from "pg";
import { readFileSync } from "node:fs";
import {
  SecretsManagerClient,
  GetSecretValueCommand
} from "@aws-sdk/client-secrets-manager";

const { Pool } = pg;
const secrets = new SecretsManagerClient({ region: process.env.AWS_REGION });

let pool;

async function getPool() {
  if (pool) return pool;

  const result = await secrets.send(
    new GetSecretValueCommand({
      SecretId: process.env.DB_SECRET_ARN
    })
  );

  const credentials = JSON.parse(result.SecretString);

  pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME,
    user: credentials.username || credentials.user,
    password: credentials.password,
    ssl: {
      rejectUnauthorized: true,
      ca: readFileSync(new URL("./certs/global-bundle.pem", import.meta.url), "utf8")
    },
    max: 2,
    connectionTimeoutMillis: 10000
  });

  return pool;
}

export async function query(sql, values = []) {
  const db = await getPool();
  const result = await db.query(sql, values);

  return result.rows.map(row => ({
    ...row,
    createdAt: row.created_at instanceof Date
      ? row.created_at.toISOString()
      : row.created_at
  }));
}
