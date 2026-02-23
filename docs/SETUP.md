# Setup Notes

## LINE OpenClaw Bridge Shadow MVP

Primary runbook:

- `integrations/line-openclaw-bridge/README.md`
- `integrations/line-openclaw-bridge/docs/INTERACTIVE_SETUP_ZH_TW.md` (手機 LINE 實測手把手流程)

Interactive onboarding command:

```bash
cd integrations/line-openclaw-bridge
npm run setup:interactive
```

The wizard writes `.env.local` and prints the final LINE `Webhook URL` to paste in LINE Developers.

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
