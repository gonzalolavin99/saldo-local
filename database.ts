import Embedded from "embedded-postgres";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

export async function startDB(port: number, persistent = false) {
  const databaseDir = persistent
    ? join(process.cwd(), ".data", "db")
    : mkdtempSync(join(tmpdir(), "demo-pg-"));
  mkdirSync(databaseDir, { recursive: true });
  const db = new Embedded({
    databaseDir,
    port,
    persistent,
    user: "postgres",
    password: "local-demo-only",
    authMethod: "scram-sha-256",
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-h", "127.0.0.1"],
    onLog: () => {},
    autoRehydrateSymlinks: true,
  });
  if (!existsSync(join(databaseDir, "PG_VERSION"))) await db.initialise();
  await db.start();
  return db;
}
