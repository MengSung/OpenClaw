# LINE OpenClaw Bridge (Shadow MVP)

A standalone webhook bridge for LINE Messaging API that resolves tenant config, validates LINE signature, calls OpenClaw, and replies through LINE Reply API.

## Prerequisites

- Node.js 18+
- npm 9+
- ngrok (for public webhook tunnel)
- LINE Messaging API channel credentials
- OpenClaw API endpoint and token

## Local Setup (Manual `.env` Flow)

1. Install dependencies:

```bash
cd integrations/line-openclaw-bridge
npm install
```

2. Create runtime env file:

```bash
[ -f .env ] || cp .env.example .env
```

Do not overwrite an existing `.env` unless you intentionally want to reset it to example values.

3. Update `.env` values:

- `OPENCLAW_TOKEN`
- `TENANTS_JSON` (destination/secret/access token must match your LINE channel)

## Interactive Setup Wizard (Phone + LINE)

For operator-focused onboarding (phone LINE message -> bridge -> OpenClaw reply), use this order:

1. Pick a bridge port as `<PORT>` (for example `8080`).
2. Start bridge using temporary `.env` (terminal A):

```bash
cd integrations/line-openclaw-bridge
[ -f .env ] || cp .env.example .env
set -a && source .env && set +a
PORT=<PORT> npx tsx --eval 'import { buildServer } from "./src/server.js"; import { loadConfig } from "./src/config/load-config.js"; const config = loadConfig(process.env); const app = buildServer({ config }); const address = await app.listen({ host: "0.0.0.0", port: config.port }); console.log(JSON.stringify({ level: "info", message: "server_listening", address }));'
```

3. Start ngrok on the same `<PORT>` (terminal B):

```bash
ngrok http <PORT>
```

4. Capture ngrok HTTPS URL:

```bash
curl -s http://127.0.0.1:4040/api/tunnels | rg -o 'https://[^\"]+' | head -n 1
```

Fallback (if `rg` is not available):

```bash
curl -s http://127.0.0.1:4040/api/tunnels | grep -Eo 'https://[^"]+' | head -n 1
```

5. Run wizard and paste the URL from step 4 (terminal C):

```bash
cd integrations/line-openclaw-bridge
npm run setup:interactive
```

Wizard output generates `.env.local` and prints the final `Webhook URL`. Restart bridge and load `.env.local` after wizard completes.

Step-by-step Traditional Chinese guide: [INTERACTIVE_SETUP_ZH_TW.md](docs/INTERACTIVE_SETUP_ZH_TW.md)

## Local Run (Manual `.env` Flow)

The package currently exposes server builders, so use `tsx` to run a local bootstrap inline:

```bash
cd integrations/line-openclaw-bridge
set -a && source .env && set +a
npx tsx --eval 'import { buildServer } from "./src/server.js"; import { loadConfig } from "./src/config/load-config.js"; const config = loadConfig(process.env); const app = buildServer({ config }); const address = await app.listen({ host: "0.0.0.0", port: config.port }); console.log(JSON.stringify({ level: "info", message: "server_listening", address }));'
```

Expected local webhook endpoint:

- `http://127.0.0.1:8080/line/webhook` (or your configured `PORT`)

## Expose Local Service with ngrok (Manual `.env` Flow)

1. In another terminal, start tunnel to local bridge port:

```bash
ngrok http <PORT>
```

2. Capture HTTPS public URL:

```bash
curl -s http://127.0.0.1:4040/api/tunnels | rg -o 'https://[^\"]+' | head -n 1
```

Portable fallback (no `rg`):

```bash
curl -s http://127.0.0.1:4040/api/tunnels | grep -Eo 'https://[^"]+' | head -n 1
```

3. Construct webhook URL:

- `https://<your-ngrok-domain>/line/webhook`

## LINE Webhook Setup

1. Open LINE Developers Console.
2. Go to your Messaging API channel.
3. Set Webhook URL to:

- `https://<your-ngrok-domain>/line/webhook`

4. Click `Verify` and then enable `Use webhook`.

## Operations Notes

- Whenever ngrok restarts, the domain changes. Update LINE Webhook URL immediately.
- Keep `TENANTS_JSON[].lineDestination` aligned with the webhook payload destination used by LINE.
- Signature verification uses `x-line-signature` + raw request body + `lineChannelSecret`; mismatches will return `403 invalid_signature`.

## Basic Verification

Run targeted observability test:

```bash
npm test -- tests/observability/request-context.spec.ts
```

Run full bridge test suite:

```bash
npm test
```
