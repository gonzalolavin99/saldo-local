import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import type { Movement } from "./ledger.ts";
import "./style.css";
type Data = {
  stock: { product: string; site: string; units: number }[];
  moves: (Movement & { id: number; undo: number | null; created: string })[];
};
function App() {
  const [{ stock, moves }, setData] = useState<Data>({ stock: [], moves: [] });
  const [message, notify] = useState(""),
    [busy, wait] = useState(false);
  const [kind, choose] = useState("Receive");
  const products = [...new Set(stock.map((s) => s.product))],
    sites = [...new Set(stock.map((s) => s.site))];
  async function request(body?: unknown) {
    wait(true);
    notify("");
    try {
      const response = await fetch(
        "/api",
        body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {},
      );
      const result = await response.json();
      if (result.error) throw Error(result.error);
      setData(result);
      if (body) notify("Saved successfully.");
    } catch (e) {
      notify(String(e));
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    void request();
  }, []);
  const select = (
    label: string,
    name: string,
    options: string[],
    index = 0,
  ) => (
    <label>
      {label}
      <select
        required
        key={name + options.length}
        name={name}
        defaultValue={options[index]}
      >
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  const csv = [
    "ID,Product,From,To,Quantity,Reversal of,Time",
    ...moves.map((m) =>
      [m.id, m.product, m.src, m.dst, m.qty, m.undo, m.created].join(","),
    ),
  ].join("\r\n");
  return (
    <main>
      <header>
        <b>◩ &nbsp; Saldo</b>
        <span>● &nbsp; Local inventory</span>
      </header>
      <section>
        <h1>Stock overview</h1>
        <button disabled={busy} onClick={() => request()}>
          ↻ Refresh
        </button>
      </section>
      <div className="layout">
        <div>
          <article>
            <small>UNITS ON HAND</small>
            <strong>
              {stock.reduce((a, s) => a + s.units, 0).toLocaleString()}
            </strong>
            <p>
              {products.length} products · {sites.length} locations
            </p>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    {sites.map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => (
                    <tr key={p}>
                      <td>{p}</td>
                      {stock
                        .filter((s) => s.product === p)
                        .map((s) => (
                          <td key={s.site}>{s.units}</td>
                        ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
          <details>
            <summary>Add product or location</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                request(Object.fromEntries(f));
              }}
            >
              <select name="add">
                <option value="products">Product</option>
                <option value="sites">Location</option>
              </select>
              <input placeholder="Name" name="name" required />
              <button disabled={busy}>Add</button>
            </form>
          </details>
        </div>
        <article>
          <small>NEW MOVEMENT</small>
          <nav>
            {["Receive", "Transfer", "Ship"].map((k) => (
              <button
                key={k}
                className={kind === k ? "active" : ""}
                onClick={() => choose(k)}
              >
                {k}
              </button>
            ))}
          </nav>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              request({
                product: f.get("product"),
                src: f.get("src"),
                dst: f.get("dst"),
                qty: Number(f.get("qty")),
              });
            }}
          >
            {select("Product", "product", products)}
            <div className="pair">
              {kind !== "Receive" && select("From", "src", sites)}
              {kind !== "Ship" &&
                select("To", "dst", sites, kind === "Transfer" ? 1 : 0)}
            </div>
            <label>
              Units
              <input
                type="number"
                min="1"
                max="1000000"
                required
                name="qty"
                defaultValue="10"
              />
            </label>
            <button className="active" disabled={busy}>
              Record {kind.toLowerCase()} →
            </button>
          </form>
        </article>
      </div>
      <output aria-live="polite">{message}</output>
      <section>
        <h2>Movement history</h2>
        <a
          download="ledger.csv"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(csv)}
        >
          ↓ Export CSV
        </a>
      </section>
      <article className="scroll">
        {moves.length ? (
          <table>
            <thead>
              <tr>
                {["ID", "Time", "Product", "Route", "Units", ""].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {moves.map((m) => (
                <tr key={m.id}>
                  <td>#{m.id}</td>
                  <td>{new Date(m.created).toLocaleString()}</td>
                  <td>{m.product}</td>
                  <td>
                    {m.src ?? "Inbound"} → {m.dst ?? "Outbound"}
                  </td>
                  <td>{m.qty}</td>
                  <td>
                    {m.undo ? (
                      "Reverses #" + m.undo
                    ) : moves.some((x) => x.undo === m.id) ? (
                      "Reversed"
                    ) : (
                      <button
                        disabled={busy}
                        onClick={() => request({ reverse: m.id })}
                      >
                        Reverse
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>Receive your first shipment to start the ledger.</p>
        )}
      </article>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
