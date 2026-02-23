# Setup Notes

## LINE OpenClaw Bridge Shadow MVP

Primary runbooks:

- [LINE OpenClaw Bridge README](../integrations/line-openclaw-bridge/README.md)
- [手機 LINE 實測手把手流程](../integrations/line-openclaw-bridge/docs/INTERACTIVE_SETUP_ZH_TW.md)

### Flow A: Interactive Wizard (`.env.local`)

1. 先決定 bridge 的 `<PORT>`（例如 `8080`），先用同一個 `<PORT>` 啟動 bridge + ngrok，拿到 ngrok HTTPS URL。
2. 在 bridge 目錄內執行 wizard（避免 `.env.local` 產生在錯誤路徑）：

```bash
cd integrations/line-openclaw-bridge
npm run setup:interactive
```

3. 把 wizard 的 `Bridge port` 填同一個 `<PORT>`，`ngrok public https url` 填上一步拿到的 URL。
4. wizard 會寫入 `integrations/line-openclaw-bridge/.env.local`（也就是你執行 `npm run setup:interactive` 的該目錄）並輸出最終 `Webhook URL`。
5. 重新啟動 bridge 時要載入 `.env.local`（不是 `.env`）：

```bash
cd integrations/line-openclaw-bridge
set -a && source .env.local && set +a
npx tsx --eval 'import { buildServer } from "./src/server.js"; import { loadConfig } from "./src/config/load-config.js"; const config = loadConfig(process.env); const app = buildServer({ config }); const address = await app.listen({ host: "0.0.0.0", port: config.port }); console.log(JSON.stringify({ level: "info", message: "server_listening", address }));'
```

### Flow B: Manual (`.env`)

1. 在 bridge 目錄建立 `.env` 並手動編輯參數：

```bash
cd integrations/line-openclaw-bridge
[ -f .env ] || cp .env.example .env
```

若已存在 `.env`，不要覆蓋，除非你確定要重設設定值。
2. 用 `.env` 啟動 bridge。
3. 以 `ngrok http <PORT>` 開 tunnel，`<PORT>` 要與 bridge 實際監聽一致。
4. 在 LINE Developers 設定 `Webhook URL`，依序點 `Verify`、啟用 `Use webhook`。

Webhook URL operation notes:

- ngrok URLs are ephemeral unless a reserved domain is configured.
- Any tunnel/domain change requires updating LINE webhook URL before traffic resumes.
- If verify fails with `403`, first re-check Channel Secret and tenant mapping in `TENANTS_JSON`.

Basic verification command:

```bash
cd integrations/line-openclaw-bridge
npm test -- tests/observability/request-context.spec.ts
```
