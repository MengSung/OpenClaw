# Setup Notes

## LINE OpenClaw Bridge Shadow MVP

Primary runbook:

- `integrations/line-openclaw-bridge/README.md`

Operational checklist:

1. Start bridge locally with environment loaded from `integrations/line-openclaw-bridge/.env`.
2. Start ngrok against bridge port (`ngrok http <PORT>`).
3. Use webhook URL `https://<ngrok-domain>/line/webhook` in LINE Developers Console.
4. Press `Verify` in LINE console and confirm HTTP `200` from bridge.

Webhook URL operation notes:

- ngrok URLs are ephemeral unless a reserved domain is configured.
- Any tunnel/domain change requires updating LINE webhook URL before traffic resumes.
- If verify fails with `403`, first re-check channel secret and tenant mapping in `TENANTS_JSON`.

Basic verification command:

```bash
cd integrations/line-openclaw-bridge
npm test -- tests/observability/request-context.spec.ts
```
