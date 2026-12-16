import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { startDB } from "./database.ts";
import { init, post, snapshot } from "./ledger.ts";
test("transfers, double reversal, persistence and concurrent withdrawals", async () => {
  const db = await startDB(55433);
  const pool = new Pool({
    user: "postgres",
    database: "postgres",
    password: "local-demo-only",
    host: "127.0.0.1",
    port: 55433,
  });
  try {
    await init(pool);
    const move = (src: string | null, dst: string | null, qty: number) =>
      post(pool, { product: "Canvas tote", src, dst, qty });
    await move(null, "Central", 10);
    await move("Central", "Harbor", 4);
    await move("Harbor", null, 3);
    await assert.rejects(move("Harbor", null, 2), /Insufficient/);
    await init(pool);
    assert.deepEqual(
      (await snapshot(pool)).stock.slice(0, 2).map((s: any) => s.units),
      [6, 1],
    );
    await post(pool, { reverse: 3 });
    await assert.rejects(post(pool, { reverse: 3 }));
    const results = await Promise.allSettled([
      move("Harbor", null, 4),
      move("Harbor", null, 4),
    ]);
    assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
    assert.equal((await snapshot(pool)).stock[1].units, 0);
  } finally {
    await pool.end();
    await db.stop();
  }
});
