# LINE OpenClaw Bridge 手把手教學（手機 LINE 實測）

這份文件給第一次上手的操作人員使用，目標是完成一條可驗證路徑：
手機 LINE 傳訊息 -> `line-openclaw-bridge` -> OpenClaw -> LINE 回覆。

## 0. 先決條件檢查（OpenClaw LLM readiness）

開始前先確認以下條件，避免後面卡在 `no response`：

1. OpenClaw 已可用，並且目標 LLM/Agent 已可回覆。
2. 你已拿到 `OPENCLAW_BASE_URL` 與 `OPENCLAW_TOKEN`。
3. 本機可啟動 bridge（Node.js 18+、npm 9+）。
4. 你可以從手機對 LINE Official Account 發送訊息。

可選的 OpenClaw 快速檢查（用實際 tenantId 測）：

```bash
curl -sS -X POST "$OPENCLAW_BASE_URL/agent" \
  -H "Authorization: Bearer $OPENCLAW_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"tenantId":"tenant-a","userId":"line-smoke-test","message":"ping"}'
```

如果這裡就失敗，先修 OpenClaw 端，不要先設定 LINE。

## 1. 先取得 ngrok HTTPS URL（再跑 wizard）

`npm run setup:interactive` 會要求你輸入 ngrok public URL，所以先做這步。

先決定你要用的 bridge port（以下用 `<PORT>` 表示，常見是 `8080`），後面 wizard 的 `Bridge port` 要填同一個值。

如果你還沒有 `.env`（只用來先啟動 bridge 取 URL），先建立：

```bash
cd integrations/line-openclaw-bridge
npm install
[ -f .env ] || cp .env.example .env
```

若你已經有既有 `.env` 設定，請不要覆蓋，除非你確定要改回範例值。

先啟動 bridge（終端 A）：

```bash
cd integrations/line-openclaw-bridge
set -a && source .env && set +a
PORT=<PORT> npx tsx --eval 'import { buildServer } from "./src/server.js"; import { loadConfig } from "./src/config/load-config.js"; const config = loadConfig(process.env); const app = buildServer({ config }); const address = await app.listen({ host: "0.0.0.0", port: config.port }); console.log(JSON.stringify({ level: "info", message: "server_listening", address }));'
```

再啟動 ngrok（終端 B）：

```bash
ngrok http <PORT>
```

擷取 ngrok HTTPS URL：

```bash
curl -s http://127.0.0.1:4040/api/tunnels | rg -o 'https://[^\"]+' | head -n 1
```

若環境沒有 `rg`，改用：

```bash
curl -s http://127.0.0.1:4040/api/tunnels | grep -Eo 'https://[^"]+' | head -n 1
```

把拿到的網址記成 `<NGROK_HTTPS_URL>`（例如 `https://abc123.ngrok-free.app`）。

## 2. 啟動互動式設定 `npm run setup:interactive`

```bash
cd integrations/line-openclaw-bridge
npm run setup:interactive
```

執行完成後會產生 `.env.local`，並印出最終 `Webhook URL`。

## 3. 每一題該填什麼（逐題對照）

`npm run setup:interactive` 會依序詢問以下欄位：

1. `Tenant ID:`
填你的租戶識別字串，例如 `tenant-a`。後續 OpenClaw 請求會帶這個值。

2. `LINE destination (from webhook payload):`
填 LINE webhook payload 裡的 `destination` 值（通常是 `U` 開頭字串）。
若填錯，常見錯誤是 `tenant_not_found`。

3. `LINE Channel Secret:`
填 LINE Developers Console 的 **Channel Secret**。

4. `LINE Channel Access Token:`
填 Messaging API 的 **Channel Access Token**（長期 token）。

5. `OpenClaw base URL:`
填 OpenClaw 服務根網址，例如 `http://127.0.0.1:18789`。

6. `OpenClaw token:`
填 OpenClaw Bearer token。

7. `Bridge port (default 8080):`
填你在步驟 1 決定的同一個 `<PORT>`（例如 `8080`）。

8. `ngrok public https url:`
填步驟 1 拿到的 `<NGROK_HTTPS_URL>`（不要手動加 `/line/webhook`）。

## 4. `Channel Secret` / `Channel Access Token` 取得位置

LINE Developers Console -> 進入你的 Provider -> 進入 Messaging API Channel：

1. 進 `Messaging API` 分頁。
2. 找到 `Channel secret` 區塊，複製 **Channel Secret**。
3. 在 `Channel access token` 區塊產生/複製 **Channel Access Token**。

建議重新發 token 後，同步更新 `.env.local`，避免舊 token 造成回覆失敗。

## 5. 套用 `.env.local` 並確認最終 `Webhook URL`

wizard 結束後，請改用 `.env.local` 啟動 bridge（若終端 A 還在跑舊 bridge，先 `Ctrl+C`）：

```bash
cd integrations/line-openclaw-bridge
set -a && source .env.local && set +a
npx tsx --eval 'import { buildServer } from "./src/server.js"; import { loadConfig } from "./src/config/load-config.js"; const config = loadConfig(process.env); const app = buildServer({ config }); const address = await app.listen({ host: "0.0.0.0", port: config.port }); console.log(JSON.stringify({ level: "info", message: "server_listening", address }));'
```

步驟 1 的 `<NGROK_HTTPS_URL>` 加上 `/line/webhook` 就是最終 `Webhook URL`：

`<NGROK_HTTPS_URL>/line/webhook`

另外，`npm run setup:interactive` 執行完成時也會直接印出 `Webhook URL`，可直接複製。

## 6. LINE Developers 設定順序（必照做）

請照這個順序點選，避免驗證成功但沒有收訊：

`Webhook URL -> Verify -> Use webhook`

操作細節：

1. 把上一步的 `Webhook URL` 貼到 Messaging API 的 Webhook URL 欄位。
2. 點 `Verify`，確認可通過。
3. 打開 `Use webhook`。

如果 ngrok 網址改變，請重做一次 `Webhook URL -> Verify -> Use webhook`。

## 7. 手機實測腳本（傳 3 則訊息，觀察回覆）

用手機打開該 LINE Official Account，依序傳：

1. `你好，請回覆你目前在線上。`
2. `幫我整理今天待辦：買牛奶、寄信、繳費。`
3. `把上一則改成英文條列。`

觀察重點：

1. 三則訊息都在 1 個聊天室中送出。
2. 每則都要收到 bridge 回覆（不是只有第一則）。
3. 回覆內容應反映 OpenClaw/LLM 行為，不是固定 fallback。

## 8. 常見錯誤排查

### A. `403 invalid_signature`

原因通常是 LINE 簽章校驗失敗：

1. `.env.local` 內 `lineChannelSecret` 與 LINE Console 的 `Channel Secret` 不一致。
2. 你切換過 channel，但 bridge 還用舊的 secret。
3. `TENANTS_JSON` 裡 destination 對到錯誤 secret。

先重新跑一次 `npm run setup:interactive`，再 Verify。

### B. `tenant_not_found`

bridge 找不到對應租戶：

1. `LINE destination` 填錯（不是 webhook payload 的 `destination`）。
2. `.env.local` 沒被正確載入（實際運行還在吃舊 `.env`）。
3. 你改過 tenantId 但 OpenClaw 側沒有對應租戶資料。

先檢查 `.env.local` 的 `TENANTS_JSON` 是否含正確 `lineDestination`。

### C. `no response`（LINE 沒回覆）

常見情況：

1. LINE Developers 裡 `Use webhook` 沒打開。
2. `Verify` 沒通過但忽略了錯誤。
3. bridge 沒啟動或 port 不一致（`ngrok http <PORT>` 的 `<PORT>` 與 wizard 的 `Bridge port` 不同）。
4. ngrok 換網址後沒更新 `Webhook URL`。
5. OpenClaw 無法連線或 token 無效，導致 bridge 內部請求失敗。

建議排查順序：

`Use webhook` 狀態 -> `Verify` 結果 -> bridge 進程 -> ngrok domain -> OpenClaw 連線。
