import type { Pool } from "pg";
export async function init(pool: Pool) {
  await pool.query(`CREATE TABLE IF NOT EXISTS products(name text primary key);
CREATE TABLE IF NOT EXISTS sites(name text primary key);
CREATE TABLE IF NOT EXISTS moves(id serial primary key, product text references products not null, src text references sites,dst text references sites, qty int not null check(qty>0), undo int unique references moves, created timestamptz default now(), check(src is distinct from dst));
INSERT INTO products VALUES ('Canvas tote'),('Pocket journal'),('Enamel pin') ON CONFLICT DO NOTHING;
INSERT INTO sites VALUES ('Central'),('Harbor') ON CONFLICT DO NOTHING;
CREATE OR REPLACE VIEW stock AS SELECT p.name product,s.name site,coalesce(sum(case when dst=s.name then qty else -qty end),0)::integer units FROM products p CROSS JOIN sites s LEFT JOIN moves m ON m.product=p.name AND (m.src=s.name OR m.dst=s.name) GROUP BY p.name,s.name;`);
}
export async function snapshot(pool: Pool) {
  return (
    await pool.query(
      `select coalesce((select json_agg(s order by product,site) from stock s),'[]') stock,coalesce((select json_agg(m order by id desc) from moves m),'[]') moves`,
    )
  ).rows[0];
}
export type Movement = {
  product: string;
  src: string | null;
  dst: string | null;
  qty: number;
};
export async function post(
  pool: Pool,
  action:
    | Movement
    | { reverse: number }
    | { add: "products" | "sites"; name: string },
) {
  if ("add" in action) {
    if (
      typeof action.name !== "string" ||
      !/^\p{L}[\p{L}\d ._-]{0,47}$/u.test(action.name)
    )
      throw Error("Enter a name starting with a letter (48 characters max).");
    await pool.query(
      action.add === "products"
        ? "INSERT INTO products VALUES ($1)"
        : "INSERT INTO sites VALUES ($1)",
      [action.name],
    );
    return;
  }
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("lock table moves in share row exclusive mode");
    let item: Movement;
    let undo = null;
    if ("reverse" in action) {
      undo = action.reverse;
      const result = await client.query(
        "select product,dst src,src dst,qty from moves where id=$1 and undo is null and not exists(select 1 from moves where undo=$1)",
        [undo],
      );
      if (!result.rowCount) throw Error("Cannot reverse this entry");
      item = result.rows[0];
    } else item = action;
    const { product, src, dst, qty } = item;
    if (!Number.isSafeInteger(qty) || qty <= 0 || qty > 1000000 || src === dst)
      throw Error("Check quantity and locations");
    if (src !== null) {
      const balance = await client.query(
        "select units from stock where product=$1 and site=$2",
        [product, src],
      );
      if (!balance.rowCount || balance.rows[0].units < qty)
        throw Error("Insufficient stock");
    }
    await client.query(
      "insert into moves(product,src,dst,qty,undo) values ($1,$2,$3,$4,$5)",
      [product, src, dst, qty, undo],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
