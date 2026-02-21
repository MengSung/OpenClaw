# LINE 多租戶 D365 唯讀服務 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 建立可多租戶運行的 LINE webhook + Dynamics 365 唯讀查詢服務，支援 `d365.find_contact` 與 `d365.get_order_status` 並安全回覆客戶。

**Architecture:** 以每租戶獨立 OpenClaw 實例為邊界，新增一個可重用的 `d365-data-adapter` 唯讀層，讓 skills 僅透過 adapter 取資料。請求路徑採「LINE webhook -> policy gate -> skill handler -> D365 adapter -> reply composer」，全程帶 `traceId` 並做錯誤降級。

**Tech Stack:** Node.js 22、TypeScript、Fastify、Vitest、Supertest、zod、pino。

---

執行本計畫時請同時遵守：`@test-driven-development`、`@verification-before-completion`，若遇非預期失敗則使用 `@systematic-debugging`。

### Task 1: 專案骨架與測試框架

**Files:**
- Create: `integrations/tenant-line-d365/package.json`
- Create: `integrations/tenant-line-d365/tsconfig.json`
- Create: `integrations/tenant-line-d365/vitest.config.ts`
- Create: `integrations/tenant-line-d365/src/server.ts`
- Create: `integrations/tenant-line-d365/tests/health.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import request from "supertest";
import { buildServer } from "../src/server";

describe("health endpoint", () => {
  it("returns ok", async () => {
    const app = buildServer();
    const res = await request(app.server).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/health.spec.ts`  
Expected: FAIL with `Cannot find module '../src/server'`.

**Step 3: Write minimal implementation**

```ts
import Fastify from "fastify";

export function buildServer() {
  const app = Fastify();
  app.get("/health", async () => ({ status: "ok" }));
  return app;
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/health.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/package.json integrations/tenant-line-d365/tsconfig.json integrations/tenant-line-d365/vitest.config.ts integrations/tenant-line-d365/src/server.ts integrations/tenant-line-d365/tests/health.spec.ts
git commit -m "chore: bootstrap tenant line d365 service with test harness"
```

### Task 2: 租戶設定載入與 schema 驗證

**Files:**
- Create: `integrations/tenant-line-d365/src/config/schema.ts`
- Create: `integrations/tenant-line-d365/src/config/load-config.ts`
- Create: `integrations/tenant-line-d365/tests/config/load-config.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { loadTenantConfig } from "../../src/config/load-config";

describe("loadTenantConfig", () => {
  it("throws when d365 is missing", () => {
    expect(() =>
      loadTenantConfig({
        tenantId: "acme",
        line: { channelSecret: "x", channelAccessToken: "y" },
      })
    ).toThrow("d365 is required");
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/config/load-config.spec.ts`  
Expected: FAIL with missing module error.

**Step 3: Write minimal implementation**

```ts
import { z } from "zod";

const TenantConfigSchema = z.object({
  tenantId: z.string().min(1),
  line: z.object({
    channelSecret: z.string().min(1),
    channelAccessToken: z.string().min(1),
  }),
  d365: z.object({
    baseUrl: z.string().url(),
    tenantId: z.string().min(1),
    clientId: z.string().min(1),
    clientSecret: z.string().min(1),
  }),
});

export function loadTenantConfig(input: unknown) {
  const result = TenantConfigSchema.safeParse(input);
  if (!result.success) throw new Error("d365 is required");
  return result.data;
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/config/load-config.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/config/schema.ts integrations/tenant-line-d365/src/config/load-config.ts integrations/tenant-line-d365/tests/config/load-config.spec.ts
git commit -m "feat: add tenant config schema validation"
```

### Task 3: LINE webhook 簽章驗證

**Files:**
- Create: `integrations/tenant-line-d365/src/security/verify-line-signature.ts`
- Create: `integrations/tenant-line-d365/tests/security/verify-line-signature.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { verifyLineSignature } from "../../src/security/verify-line-signature";

describe("verifyLineSignature", () => {
  it("returns false for invalid signature", () => {
    const ok = verifyLineSignature("{}", "bad-signature", "secret");
    expect(ok).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/security/verify-line-signature.spec.ts`  
Expected: FAIL with missing module.

**Step 3: Write minimal implementation**

```ts
import crypto from "node:crypto";

export function verifyLineSignature(body: string, signature: string, channelSecret: string) {
  const digest = crypto.createHmac("sha256", channelSecret).update(body).digest("base64");
  return digest === signature;
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/security/verify-line-signature.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/security/verify-line-signature.ts integrations/tenant-line-d365/tests/security/verify-line-signature.spec.ts
git commit -m "feat: add line webhook signature verifier"
```

### Task 4: D365 唯讀 adapter（Contact 查詢）

**Files:**
- Create: `integrations/tenant-line-d365/src/d365/client.ts`
- Create: `integrations/tenant-line-d365/src/d365/find-contact.ts`
- Create: `integrations/tenant-line-d365/tests/d365/find-contact.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect, vi } from "vitest";
import { findContact } from "../../src/d365/find-contact";

describe("findContact", () => {
  it("maps d365 contact result", async () => {
    const query = vi.fn().mockResolvedValue([{ id: "1", fullname: "Ada" }]);
    const result = await findContact({ query } as any, { keyword: "Ada" });
    expect(result[0]).toEqual({ id: "1", name: "Ada" });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/d365/find-contact.spec.ts`  
Expected: FAIL with missing module.

**Step 3: Write minimal implementation**

```ts
export async function findContact(client: { query: (q: string) => Promise<any[]> }, input: { keyword: string }) {
  const rows = await client.query(`contacts?search=${encodeURIComponent(input.keyword)}`);
  return rows.map((r) => ({ id: r.id, name: r.fullname }));
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/d365/find-contact.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/d365/client.ts integrations/tenant-line-d365/src/d365/find-contact.ts integrations/tenant-line-d365/tests/d365/find-contact.spec.ts
git commit -m "feat: add d365 readonly contact query adapter"
```

### Task 5: D365 唯讀 adapter（訂單狀態查詢）

**Files:**
- Create: `integrations/tenant-line-d365/src/d365/get-order-status.ts`
- Create: `integrations/tenant-line-d365/tests/d365/get-order-status.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect, vi } from "vitest";
import { getOrderStatus } from "../../src/d365/get-order-status";

describe("getOrderStatus", () => {
  it("returns normalized status", async () => {
    const query = vi.fn().mockResolvedValue([{ ordernumber: "SO-1", statuscode: 2 }]);
    const result = await getOrderStatus({ query } as any, { orderNo: "SO-1" });
    expect(result).toEqual({ orderNo: "SO-1", status: "processing" });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/d365/get-order-status.spec.ts`  
Expected: FAIL with missing module.

**Step 3: Write minimal implementation**

```ts
const STATUS_MAP: Record<number, string> = {
  1: "new",
  2: "processing",
  3: "shipped",
  4: "closed",
};

export async function getOrderStatus(client: { query: (q: string) => Promise<any[]> }, input: { orderNo: string }) {
  const rows = await client.query(`salesorders?$filter=ordernumber eq '${input.orderNo}'`);
  const row = rows[0];
  if (!row) throw new Error("order not found");
  return { orderNo: row.ordernumber, status: STATUS_MAP[row.statuscode] ?? "unknown" };
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/d365/get-order-status.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/d365/get-order-status.ts integrations/tenant-line-d365/tests/d365/get-order-status.spec.ts
git commit -m "feat: add d365 readonly order status query"
```

### Task 6: Skill handler 與唯讀意圖拒絕

**Files:**
- Create: `integrations/tenant-line-d365/src/skills/dispatch.ts`
- Create: `integrations/tenant-line-d365/src/skills/types.ts`
- Create: `integrations/tenant-line-d365/tests/skills/dispatch.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { dispatchSkill } from "../../src/skills/dispatch";

describe("dispatchSkill", () => {
  it("blocks write intent", async () => {
    const result = await dispatchSkill({
      intent: "update_order",
      payload: { orderNo: "SO-1" },
    } as any);
    expect(result).toEqual({
      blocked: true,
      reason: "READ_ONLY_MODE",
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/skills/dispatch.spec.ts`  
Expected: FAIL with missing module.

**Step 3: Write minimal implementation**

```ts
const READ_ONLY_ALLOWED = new Set(["find_contact", "get_order_status"]);

export async function dispatchSkill(input: { intent: string; payload: Record<string, unknown> }) {
  if (!READ_ONLY_ALLOWED.has(input.intent)) {
    return { blocked: true, reason: "READ_ONLY_MODE" };
  }
  return { blocked: false, intent: input.intent, payload: input.payload };
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/skills/dispatch.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/skills/dispatch.ts integrations/tenant-line-d365/src/skills/types.ts integrations/tenant-line-d365/tests/skills/dispatch.spec.ts
git commit -m "feat: enforce readonly intent gate for d365 skills"
```

### Task 7: 回覆組裝與錯誤降級

**Files:**
- Create: `integrations/tenant-line-d365/src/reply/compose-reply.ts`
- Create: `integrations/tenant-line-d365/tests/reply/compose-reply.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { composeReply } from "../../src/reply/compose-reply";

describe("composeReply", () => {
  it("returns fallback message for upstream timeout", () => {
    const msg = composeReply({
      ok: false,
      error: { code: "UPSTREAM_TIMEOUT" },
    } as any);
    expect(msg).toContain("系統查詢繁忙");
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/reply/compose-reply.spec.ts`  
Expected: FAIL with missing module.

**Step 3: Write minimal implementation**

```ts
export function composeReply(result: { ok: boolean; data?: unknown; error?: { code: string } }) {
  if (!result.ok && result.error?.code === "UPSTREAM_TIMEOUT") {
    return "目前系統查詢繁忙，請稍後再試。";
  }
  if (!result.ok) return "目前無法完成查詢，請稍後再試。";
  return `查詢結果：${JSON.stringify(result.data)}`;
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/reply/compose-reply.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/reply/compose-reply.ts integrations/tenant-line-d365/tests/reply/compose-reply.spec.ts
git commit -m "feat: add reply composer with safe fallback"
```

### Task 8: Webhook 路由整合與端對端測試

**Files:**
- Modify: `integrations/tenant-line-d365/src/server.ts`
- Create: `integrations/tenant-line-d365/src/routes/line-webhook.ts`
- Create: `integrations/tenant-line-d365/tests/e2e/line-webhook.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import request from "supertest";
import { buildServer } from "../../src/server";

describe("POST /line/webhook", () => {
  it("rejects invalid signature", async () => {
    const app = buildServer();
    const res = await request(app.server)
      .post("/line/webhook")
      .set("x-line-signature", "invalid")
      .send({ events: [] });
    expect(res.status).toBe(401);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/e2e/line-webhook.spec.ts`  
Expected: FAIL with 404 or missing route.

**Step 3: Write minimal implementation**

```ts
app.post("/line/webhook", async (req, reply) => {
  const sig = String(req.headers["x-line-signature"] ?? "");
  const rawBody = JSON.stringify(req.body ?? {});
  const ok = verifyLineSignature(rawBody, sig, process.env.LINE_CHANNEL_SECRET ?? "");
  if (!ok) return reply.code(401).send({ error: "invalid signature" });
  return reply.code(200).send({ accepted: true });
});
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/e2e/line-webhook.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/server.ts integrations/tenant-line-d365/src/routes/line-webhook.ts integrations/tenant-line-d365/tests/e2e/line-webhook.spec.ts
git commit -m "feat: wire line webhook route with signature auth"
```

### Task 9: 觀測與稽核欄位落地

**Files:**
- Create: `integrations/tenant-line-d365/src/observability/request-context.ts`
- Modify: `integrations/tenant-line-d365/src/server.ts`
- Create: `integrations/tenant-line-d365/tests/observability/request-context.spec.ts`

**Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { createRequestContext } from "../../src/observability/request-context";

describe("createRequestContext", () => {
  it("includes traceId and tenantId", () => {
    const ctx = createRequestContext({ tenantId: "acme" } as any);
    expect(ctx.tenantId).toBe("acme");
    expect(ctx.traceId).toHaveLength(36);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/observability/request-context.spec.ts`  
Expected: FAIL with missing module.

**Step 3: Write minimal implementation**

```ts
import { randomUUID } from "node:crypto";

export function createRequestContext(input: { tenantId: string }) {
  return {
    traceId: randomUUID(),
    tenantId: input.tenantId,
    startedAt: Date.now(),
  };
}
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test -- tests/observability/request-context.spec.ts`  
Expected: PASS。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/src/observability/request-context.ts integrations/tenant-line-d365/src/server.ts integrations/tenant-line-d365/tests/observability/request-context.spec.ts
git commit -m "feat: add request trace context for tenant observability"
```

### Task 10: 完整驗證與交付檢查

**Files:**
- Create: `integrations/tenant-line-d365/README.md`
- Modify: `docs/SETUP.md`

**Step 1: Write the failing test**

```ts
// 本任務為驗證任務，不新增單元測試；以全套測試與手動驗證為準。
export {};
```

**Step 2: Run test to verify it fails**

Run: `cd integrations/tenant-line-d365 && npm test`  
Expected: 若有失敗，先停下並啟用 `@systematic-debugging`。

**Step 3: Write minimal implementation**

```md
# README 應包含：
# 1) 啟動方式
# 2) 環境變數
# 3) LINE webhook 設定
# 4) D365 唯讀權限需求
# 5) 監控欄位與故障排查
```

**Step 4: Run test to verify it passes**

Run: `cd integrations/tenant-line-d365 && npm test`  
Expected: 全部 PASS；再執行 `npm run lint`（若有）與最小手動 e2e。

**Step 5: Commit**

```bash
git add integrations/tenant-line-d365/README.md docs/SETUP.md
git commit -m "docs: add runbook and verification notes for tenant line d365 service"
```
