import { defineConfig } from "vite";
import { Pool } from "pg";
import { startDB } from "./database.ts";
import { init, snapshot, post } from "./ledger.ts";
export default defineConfig({
  server: {
    fs: { deny: ["**/.data/**", "**/.git/**", "**/.env*", "**/*.{crt,pem}"] },
  },
  plugins: [
    {
      name: "local-ledger",
      async configureServer(server) {
        const db = await startDB(55432, true);
        const pool = new Pool({
          user: "postgres",
          password: "local-demo-only",
          host: "127.0.0.1",
          port: 55432,
          database: "postgres",
        });
        await init(pool);
        server.httpServer?.once("close", async () => {
          await pool.end();
          await db.stop();
        });
        server.middlewares.use("/api", async (req, res) => {
          res.setHeader("Content-Type", "application/json");
          try {
            if (req.method === "POST") {
              if (
                req.headers["content-type"] !== "application/json" ||
                req.headers.origin !== "http://" + req.headers.host
              )
                throw Error("Local JSON requests only");
              let data = "";
              for await (const chunk of req) {
                data += chunk;
                if (data.length > 4096) throw Error("Request too large");
              }
              await post(pool, JSON.parse(data));
            }
            res.end(JSON.stringify(await snapshot(pool)));
          } catch (e) {
            res.statusCode = 400;
            res.end(
              JSON.stringify({
                error: e instanceof Error ? e.message : "Invalid entry",
              }),
            );
          }
        });
      },
    },
  ],
});
