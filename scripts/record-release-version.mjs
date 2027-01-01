import { execFileSync, spawnSync } from "node:child_process";

const source = process.env.GITHUB_SHA;
const version = process.env.RELEASE_VERSION;
if (!source || !/^[0-9a-f]{40,64}$/.test(source)) {
  throw new Error("GITHUB_SHA must be a full commit hash");
}
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  throw new Error("RELEASE_VERSION must be a stable semantic version");
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

execFileSync("npm", ["version", version, "--no-git-tag-version", "--ignore-scripts"], {
  stdio: "inherit",
});
git("fetch", "origin", "main");
const current = git("rev-parse", "refs/remotes/origin/main");
if (current !== source) {
  const parents = git("rev-list", "--parents", "-n", "1", current).split(" ");
  const message = git("log", "-1", "--format=%B", current).split("\n");
  const diff = spawnSync("git", ["diff", "--quiet", current, "--", "package.json", "package-lock.json"]);
  if (diff.error || diff.status === null || diff.status > 1) {
    throw new Error("Could not verify the existing release commit");
  }
  if (
    parents.length !== 2 ||
    parents[1] !== source ||
    !message.includes(`Automated-Release-Source: ${source}`) ||
    diff.status !== 0
  ) {
    throw new Error("main has advanced; refusing to record or deploy an older build");
  }
  console.log("Version commit already exists for this run.");
} else {
  git("config", "user.name", "github-actions[bot]");
  git("config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com");
  git("add", "package.json", "package-lock.json");
  git(
    "commit", "-m", `chore(release): ${version}`,
    "-m", `Automated-Release-Source: ${source}`,
    "-m", "Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>",
  );
  git("push", "origin", "HEAD:main");
}
