import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function nextVersion(version, messages) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`Expected a stable semantic version, got ${version}`);

  let [, major, minor, patch] = match.map(Number);
  const breaking = messages.some((message) =>
    /^[a-z][\w-]*(?:\([^)]+\))?!:/i.test(message) ||
    /^BREAKING[ -]CHANGE:/im.test(message),
  );
  const feature = messages.some((message) =>
    /^feat(?:\([^)]+\))?:/i.test(message),
  );

  if (breaking) {
    major++;
    minor = 0;
    patch = 0;
  } else if (feature) {
    minor++;
    patch = 0;
  } else {
    patch++;
  }
  return `${major}.${minor}.${patch}`;
}

function git(...args) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

export function planVersion() {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  const releaseCommit = git(
    "log", "--first-parent", "-1", "--format=%H",
    "--grep=^Automated-Release-Source: [0-9a-f]",
  );
  const baseline = releaseCommit || git(
    "log", "--first-parent", "-1", "--format=%H",
    `-S"version": "${version}"`, "--", "package.json",
  );
  if (!baseline) {
    throw new Error("Cannot find the current package version in Git history");
  }
  const messages = git("log", "--format=%B%x00", `${baseline}..HEAD`)
    .split("\0")
    .map((message) => message.trim())
    .filter(Boolean);
  return nextVersion(version, messages);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const version = planVersion();
  if (!process.env.GITHUB_OUTPUT) throw new Error("GITHUB_OUTPUT is required");
  appendFileSync(process.env.GITHUB_OUTPUT, `version=${version}\n`);
  console.log(`Planned production version: ${version}`);
}
