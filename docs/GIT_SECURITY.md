# Git 安全基線（openclaw-stack）

本專案已建立可提交（commit）且具基本防護的 Git 環境。

## 已啟用控制

- `.gitignore`：忽略 runtime/state 與敏感設定檔。
- `.githooks/pre-commit`：
  - 阻擋敏感路徑（例如 `config/openclaw.json`、`.env`、憑證檔）。
  - 掃描 staged diff 的常見祕鑰 pattern。

## 使用方式

1. 初始化後設定 hooks：

```bash
git config core.hooksPath .githooks
```

2. 正常 commit：

```bash
git add <files>
git commit -m "<message>"
```

3. 若被 pre-commit 阻擋：
- 先把祕鑰移到 Vault 或環境變數。
- 確認 `config/openclaw.json` 不在 staged 內容。

## 建議延伸

- 啟用遠端倉庫保護（branch protection）。
- 啟用 CI secret scan（例如 gitleaks/trufflehog）。
- 對 production 分支要求簽署 commit。
