export type LogRecord = {
  level: "info" | "error";
  message: string;
  [key: string]: unknown;
};

function writeLog(stream: NodeJS.WriteStream, record: LogRecord): void {
  const line = JSON.stringify({
    timestamp: new Date().toISOString(),
    ...record
  });

  stream.write(`${line}\n`);
}

export function logInfo(message: string, fields: Record<string, unknown> = {}): void {
  writeLog(process.stdout, { level: "info", message, ...fields });
}

export function logError(message: string, fields: Record<string, unknown> = {}): void {
  writeLog(process.stderr, { level: "error", message, ...fields });
}
