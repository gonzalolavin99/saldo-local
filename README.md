# Saldo

Local warehouse ledger with transfers, reversals and CSV export.

## Quick start

Use Node.js 24.20 or later in the 24.x series and npm. Install with `npm ci` including optional dependencies and package install scripts. Once installed, the demo runs locally.

Run `npm run demo` and open the printed local address. The Vite plugin serves the JSON API and starts PostgreSQL 16 on loopback port 55432. Run as a regular user. Local demo credentials are fixed and data stays under .data/db. Keep this on a trusted machine with synthetic data. Tests use an isolated database on port 55433.

![Inventory demo](preview.png)

## First shipment

1. Receive 10 canvas totes at Central.
2. Transfer 4 to Harbor and ship 3 from Harbor. The balances should read 6 and 1.
3. Try shipping another 2 from Harbor. The ledger refuses the movement.
4. Reverse the shipment, refresh and export the ledger as CSV.

The stock view derives balances from an append-only log. PostgreSQL serializes writers with a table lock during balance checks. A reversal adds a compensating entry and may fail if stock has already moved. This deliberately favors correctness over write throughput. Use Refresh to see other tabs. The static build checks the frontend only. The API requires the demo server.

## Verification

Run `npm run check` for strict TypeScript checks and `npm test` for the test suite. See [Roadmap](ROADMAP.md) for future work. MIT licensed.
