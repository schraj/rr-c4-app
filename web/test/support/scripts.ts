// Runs the project's own commands (the migration tool, the seed script) as the pipeline runs them.
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const webDir = fileURLToPath(new URL("../..", import.meta.url));

export async function npmScript(script: string, env: Record<string, string>): Promise<string> {
  const { stdout, stderr } = await run("npm", ["run", "--silent", script], {
    cwd: webDir,
    env: { ...process.env, ...env },
  });
  return stdout + stderr;
}
