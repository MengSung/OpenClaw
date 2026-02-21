# LINE 多租戶 + Dynamics 365 唯讀整合設計

日期：2026-02-21  
狀態：已確認（brainstorming）  
範圍：僅設計，不含實作變更

## 1. 目標

建立一套服務商可規模化營運的架構，讓每位客戶都具備：

- 獨立 LINE Official Account webhook 入口
- 獨立 CRM（Dynamics 365）資料來源
- OpenClaw 租戶級強隔離

當終端使用者傳 LINE 訊息時，系統可安全地查詢 D365（唯讀）並回覆清楚、可操作的結果。

## 2. 已確認決策

- 租戶模型：每位客戶獨立 LINE OA（不共享）。
- 隔離等級：強隔離（每租戶獨立 runtime）。
- CRM 角色：Dynamics 365 僅當資料來源（database-like）。
- MVP 技能：
  - `d365.find_contact`
  - `d365.get_order_status`

## 3. 評估過的三種方案

### 方案 A：單一共享 Gateway + 多帳號路由

使用一個 OpenClaw 實例，於 `channels.line.accounts` 放入多客戶設定。

- 優點：成本低、上線快。
- 缺點：同進程風險，隔離強度不足。

### 方案 B：每租戶獨立 OpenClaw 實例（採用）

每位客戶都有獨立 gateway/runtime/config/workspace/state/secrets。

- 優點：隔離最強、資安邊界清楚、企業客戶信任度高。
- 缺點：需要完整佈署與升級自動化。

### 方案 C：分片（Shard）架構

每個 shard 承載多位租戶，介於 A 與 B 之間。

- 優點：成本較 B 低、隔離較 A 好。
- 缺點：維運複雜度最高，分片重平衡成本高。

## 4. 採用架構

### 4.1 Control Plane（平台中樞）

由服務商統一管理：

- 租戶開通 / 停用
- 技能與 connector 版本策略
- 秘密金鑰註冊與輪替
- 監控、告警、SLA 報表

Control Plane 儲存的是租戶配置與治理資料，不預設保存終端客戶對話內容。

### 4.2 Data Plane（每租戶執行面）

每租戶部署一個獨立 OpenClaw 實例，獨立：

- `openclaw.json`
- gateway auth token
- workspace / state
- LINE 憑證
- D365 憑證

建議 webhook 網域形態：

- `https://tenant-<id>.yourdomain.com/line/webhook`

## 5. 訊息資料流（每租戶）

1. 使用者傳訊息到該租戶 LINE OA。  
2. LINE 呼叫該租戶 webhook。  
3. OpenClaw 驗證簽章並接收事件。  
4. 先經過 inbound policy gate（`dmPolicy/groupPolicy`、allowlist、限流）。  
5. 解析租戶上下文（`tenantId`、可用 skills、connector 設定）。  
6. Agent 僅可呼叫唯讀 skills（透過 `d365-data-adapter`）。  
7. Adapter 查詢 D365 後回傳結構化資料。  
8. Reply composer 產生對客戶可理解的回覆並送回 LINE。  
9. 以 `traceId` 寫入可觀測與稽核紀錄（遮罩敏感資料）。

## 6. 技能設計（唯讀）

### 6.1 Connector-first 原則

Skills 一律透過 adapter 抽象層，不直接散打 D365 API。

- 降低 skill 對 CRM 細節耦合
- 未來更換 CRM 或 API 版本時，衝擊集中於 adapter

### 6.2 MVP 技能契約

#### `d365.find_contact`

- 輸入：電話 / Email / 姓名 / 客戶鍵值
- 輸出：聯絡人摘要、關聯帳戶、匹配信心
- 失敗：查無資料、結果歧義、上游逾時

#### `d365.get_order_status`

- 輸入：訂單編號（或先解析客戶再查最近訂單）
- 輸出：訂單狀態、關鍵時間、履約/付款摘要
- 失敗：找不到訂單、權限不足、上游不可用

### 6.3 唯讀護欄

- 程式層：adapter 只暴露 `get/list/search`。
- 權限層：D365 app role 不授予寫入權限。
- 執行層：任何「修改資料」意圖都回固定拒絕模板。

## 7. 例外處理與降級策略

- D365 timeout / 5xx / 429：回覆安全降級訊息，避免暴露內部錯誤。
- 查無資料：引導補充單一關鍵欄位（避免來回過長）。
- 部分欄位缺失：先回已知資訊，明確標示未知欄位。
- 禁止輸出 stack trace、密鑰、內部路徑。

## 8. 可觀測性與 SLO 基線

每筆請求記錄：

- `traceId`
- `tenantId`
- channel/account id
- skill 名稱
- 端到端延遲
- D365 狀態碼 / 錯誤分類

核心告警：

- 錯誤率突增
- P95 延遲超標
- 重複驗證失敗
- 持續 D365 429 節流

## 9. 資安模型

- 每租戶獨立 secrets（Vault/KMS 管理）。
- 憑證不得明文落地到 repo 或 workspace。
- D365 權限最小化（least privilege）。
- webhook 僅接受 HTTPS。
- 以租戶為邊界隔離進程/容器/服務身份。

## 10. 測試策略

- Skill contract tests（輸入/輸出/錯誤碼）。
- D365 sandbox integration tests。
- timeout / throttle / 上游失效注入測試。
- 租戶隔離測試（跨租戶取數據必須失敗）。
- webhook 驗證測試（簽章、路徑、認證錯誤）。

## 11. MVP 交付內容

- 每租戶 OpenClaw bootstrap 模板
- D365 唯讀 adapter
- 兩個正式技能：
  - `d365.find_contact`
  - `d365.get_order_status`
- 基礎監控儀表板與告警規則
- 開通與故障處理 runbook

## 12. MVP 不含範圍

- 任何 D365 寫入操作
- D365 以外 CRM 泛化
- 進階 CRM 工作流程自動化
- 跨租戶共享對話記憶

## 13. 下一步

進入 `writing-plans`：產出可執行、可驗證、可分批上線的實作計畫。
