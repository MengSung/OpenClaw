import { randomUUID } from "node:crypto";

export type RequestContextInput = {
  tenantId: string;
  eventType: string;
};

export type RequestContext = {
  traceId: string;
  tenantId: string;
  eventType: string;
  startedAt: number;
};

export function createRequestContext(input: RequestContextInput): RequestContext {
  return {
    traceId: randomUUID(),
    tenantId: input.tenantId,
    eventType: input.eventType,
    startedAt: Date.now()
  };
}
