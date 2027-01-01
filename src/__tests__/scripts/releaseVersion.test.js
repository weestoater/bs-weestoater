import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { nextVersion } from "../../../scripts/plan-release-version.mjs";

const planScript = resolve("scripts/plan-release-version.mjs");
const recordScript = resolve("scripts/record-release-version.mjs");
const temporaryDirectories = [];

function command(cwd, executable, args, env = {}) {
  return execFileSync(executable, args, {
    cwd,
    env: { ...process.env, ...env },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function git(cwd, ...args) {
  return command(cwd, "git", args);
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("automatic release versioning", () => {
  it.each([
    [["fix: resolve an issue"], "1.2.4"],
    [["ordinary commit"], "1.2.4"],
    [["docs: examples\n\nfeat: this is only an example"], "1.2.4"],
    [["fix: one", "feat(ui): add a feature"], "1.3.0"],
    [["feat!: incompatible change"], "2.0.0"],
    [["fix: adjust API\n\nBREAKING CHANGE: incompatible"], "2.0.0"],
    [["feat: one", "fix(core)!: incompatible"], "2.0.0"],
  ])("selects the highest change in %j", (messages, expected) => {
    expect(nextVersion("1.2.3", messages)).toBe(expected);
  });

  it("rejects versions that cannot be safely incremented", () => {
    expect(() => nextVersion("1.2.3-beta.1", ["fix: test"])).toThrow();
  });

  it("plans from history, records the tested version once, and rejects stale deployments", () => {
    const root = mkdtempSync(join(tmpdir(), "weestoater-release-test-"));
    temporaryDirectories.push(root);
    const remote = join(root, "remote.git");
    const work = join(root, "work");
    git(root, "init", "--bare", remote);
    git(root, "clone", remote, work);
    git(work, "switch", "-c", "main");
    git(work, "config", "user.name", "Test");
    git(work, "config", "user.email", "test@example.invalid");
    writeFileSync(join(work, "package.json"), JSON.stringify({ name: "test-project", version: "1.2.3" }, null, 2));
    writeFileSync(join(work, "package-lock.json"), JSON.stringify({
      name: "test-project",
      version: "1.2.3",
      lockfileVersion: 3,
      requires: true,
      packages: { "": { name: "test-project", version: "1.2.3" } },
    }, null, 2));
    git(work, "add", "package.json", "package-lock.json");
    git(work, "commit", "-m", "initial version");
    git(work, "push", "-u", "origin", "main");

    writeFileSync(join(work, "feature.txt"), "feature");
    git(work, "add", "feature.txt");
    git(work, "commit", "-m", "feat: add feature");
    writeFileSync(join(work, "fix.txt"), "fix");
    git(work, "add", "fix.txt");
    git(work, "commit", "-m", "fix: follow-up");
    git(work, "push", "origin", "main");
    const source = git(work, "rev-parse", "HEAD");
    const output = join(root, "output");
    command(work, "node", [planScript], { GITHUB_OUTPUT: output });
    expect(readFileSync(output, "utf8")).toContain("version=1.3.0");

    git(work, "switch", "--detach", source);
    const releaseEnv = { GITHUB_SHA: source, RELEASE_VERSION: "1.3.0" };
    command(work, "node", [recordScript], releaseEnv);
    const release = git(work, "rev-parse", "origin/main");
    expect(git(work, "rev-parse", `${release}^`)).toBe(source);
    expect(JSON.parse(git(work, "show", `${release}:package.json`)).version).toBe("1.3.0");
    const lock = JSON.parse(git(work, "show", `${release}:package-lock.json`));
    expect([lock.version, lock.packages[""].version]).toEqual(["1.3.0", "1.3.0"]);

    git(work, "switch", "--detach", source);
    command(work, "node", [recordScript], releaseEnv);
    expect(git(work, "rev-parse", "origin/main")).toBe(release);

    const nextWork = join(root, "next-work");
    git(root, "clone", "-b", "main", remote, nextWork);
    git(nextWork, "config", "user.name", "Test");
    git(nextWork, "config", "user.email", "test@example.invalid");
    writeFileSync(join(nextWork, "breaking.txt"), "breaking");
    git(nextWork, "add", "breaking.txt");
    git(nextWork, "commit", "-m", "fix: adjust API", "-m", "BREAKING CHANGE: incompatible");
    git(nextWork, "push", "origin", "HEAD:main");
    const nextOutput = join(root, "next-output");
    command(nextWork, "node", [planScript], { GITHUB_OUTPUT: nextOutput });
    expect(readFileSync(nextOutput, "utf8")).toContain("version=2.0.0");

    const staleWork = join(root, "stale-work");
    git(root, "clone", "-b", "main", remote, staleWork);
    git(staleWork, "switch", "--detach", source);
    const stale = spawnSync("node", [recordScript], {
      cwd: staleWork,
      env: { ...process.env, ...releaseEnv },
      encoding: "utf8",
    });
    expect(stale.status).not.toBe(0);
    expect(stale.stderr).toContain("main has advanced");
  }, 15_000);
});
