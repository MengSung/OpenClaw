type LogLevel = "info" | "error";

const reservedKeys = new Set(["timestamp", "level", "message"]);

function toSafeObject(fields: unknown): Record<string, unknown> {
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    return {};
  }

  return fields as Record<string, unknown>;
}

function sanitizeFields(fields: unknown): Record<string, unknown> {
  const safeFields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(toSafeObject(fields))) {
    if (reservedKeys.has(key)) {
      continue;
    }

    safeFields[key] = value;
  }

  return safeFields;
}

function writeLog(
  stream: NodeJS.WriteStream,
  level: LogLevel,
  message: string,
  fields: unknown
): void {
  const safeFields = sanitizeFields(fields);
  const line = JSON.stringify({
    ...safeFields,
    timestamp: new Date().toISOString(),
    level,
    message
  });

  stream.write(`${line}\n`);
}

export function logInfo(message: string, fields: unknown = {}): void {
  writeLog(process.stdout, "info", message, fields);
}

export function logError(message: string, fields: unknown = {}): void {
  writeLog(process.stderr, "error", message, fields);
}
