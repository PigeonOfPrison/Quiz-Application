import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";

// Usernames created by the stack suite, so the teardown can delete them.
const dir = join(__dirname, "..", "..", "test-results");
const file = join(dir, "e2e-users.txt");

export function recordUser(username: string) {
  mkdirSync(dir, { recursive: true });
  appendFileSync(file, username + "\n");
}

export function takeUsers(): string[] {
  if (!existsSync(file)) return [];
  const names = readFileSync(file, "utf8").split("\n").filter((n) => /^e2e_[a-z0-9]+$/.test(n));
  rmSync(file);
  return [...new Set(names)];
}
