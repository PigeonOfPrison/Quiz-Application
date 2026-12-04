import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "@playwright/test";
import { takeUsers } from "./users";

// Deletes the e2e_* accounts the stack suite created: their attempts, profile, roles and user row.
// Uses psql (on PATH, or PSQL=<path>) with the credentials from the repository-root .env.

function env(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  const file = join(__dirname, "..", "..", "..", ".env");
  if (!existsSync(file)) return undefined;
  const line = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${name}=`));
  return line?.slice(name.length + 1).trim();
}

test("delete e2e accounts", () => {
  const users = takeUsers();
  if (users.length === 0) return;

  const password = env("POSTGRES_PASSWORD");
  const psql = process.env.PSQL ?? "psql";
  const run = (db: string, sql: string) =>
    execFileSync(psql, ["-h", "localhost", "-p", "6543", "-U", env("POSTGRES_USERNAME") ?? "postgres", "-d", db, "-qtAc", sql], {
      env: { ...process.env, PGPASSWORD: password },
      encoding: "utf8",
    }).trim();

  try {
    for (const name of users) {
      // Names are validated against ^e2e_[a-z0-9]+$ in takeUsers, so they are safe to inline.
      const id = run("securitydb", `select id from users where username = '${name}'`);
      if (!/^\d+$/.test(id)) continue;
      run("quizdb", `delete from quiz_attempt where user_id = ${id}`);
      run("userdb", `delete from user_profile where user_id = ${id}`);
      run("securitydb", `delete from user_role where user_id = ${id}; delete from users where id = ${id}`);
    }
  } catch (err) {
    console.warn(`Could not delete e2e accounts (${users.join(", ")}): ${(err as Error).message}`);
  }
});
