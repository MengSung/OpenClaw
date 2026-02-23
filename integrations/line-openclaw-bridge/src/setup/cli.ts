import { realpathSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { runInteractiveSetup } from "./wizard.js";

type SetupOutput = Awaited<ReturnType<typeof runInteractiveSetup>>;
type SetupRunner = () => Promise<SetupOutput>;

type CliDeps = {
  runSetup?: SetupRunner;
  log?: (msg: string) => void;
};

type MainModulePathDeps = {
  fileUrlToPath?: (url: string) => string;
  resolvePath?: (path: string) => string;
  realpath?: (path: string) => string;
};

export async function runCli(deps: CliDeps = {}): Promise<void> {
  const runSetup = deps.runSetup ?? defaultRunSetup;
  const log = deps.log ?? console.log;

  const out = await runSetup();

  log("Setup complete.");
  log(`Webhook URL: ${out.webhookUrl}`);
  log("Next: paste this URL into LINE Developers > Messaging API > Webhook URL");
}

export function isMainModule(
  importMetaUrl: string,
  argv1: string | undefined,
  pathDeps: MainModulePathDeps = {}
): boolean {
  if (!argv1) {
    return false;
  }

  const fileUrlToPath = pathDeps.fileUrlToPath ?? fileURLToPath;
  const resolvePath = pathDeps.resolvePath ?? resolve;
  const realpath = pathDeps.realpath ?? defaultRealpath;

  const importMetaPath = normalizePath(fileUrlToPath(importMetaUrl), resolvePath, realpath);
  const argvPath = normalizePath(argv1, resolvePath, realpath);

  return importMetaPath === argvPath;
}

function defaultRealpath(path: string): string {
  const nativeRealpath = realpathSync.native as ((path: string) => string) | undefined;
  return nativeRealpath ? nativeRealpath(path) : realpathSync(path);
}

function normalizePath(
  path: string,
  resolvePath: (path: string) => string,
  realpath: (path: string) => string
): string {
  const resolvedPath = resolvePath(path);
  try {
    return realpath(resolvedPath);
  } catch {
    return resolvedPath;
  }
}

async function defaultRunSetup(): Promise<SetupOutput> {
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    return await runInteractiveSetup({
      ask: (question) => rl.question(question),
      writeFile: (path, content) => writeFile(path, content, "utf8")
    });
  } finally {
    rl.close();
  }
}

if (isMainModule(import.meta.url, process.argv[1])) {
  await runCli();
}
