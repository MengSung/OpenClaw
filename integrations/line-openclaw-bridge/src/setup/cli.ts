import { writeFile } from "node:fs/promises";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
import { runInteractiveSetup } from "./wizard.js";

type SetupOutput = Awaited<ReturnType<typeof runInteractiveSetup>>;
type SetupRunner = () => Promise<SetupOutput>;

type CliDeps = {
  runSetup?: SetupRunner;
  log?: (msg: string) => void;
};

export async function runCli(deps: CliDeps = {}): Promise<void> {
  const runSetup = deps.runSetup ?? defaultRunSetup;
  const log = deps.log ?? console.log;

  const out = await runSetup();

  log("Setup complete.");
  log(`Webhook URL: ${out.webhookUrl}`);
  log("Next: paste this URL into LINE Developers > Messaging API > Webhook URL");
}

export function isMainModule(importMetaUrl: string, argv1: string | undefined): boolean {
  if (!argv1) {
    return false;
  }

  return importMetaUrl === pathToFileURL(argv1).href;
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
