#!/usr/bin/env node

const { execSync, spawnSync } = require("node:child_process");

if (process.env.SKIP_AUTO_VERSION_BUMP === "1") {
  process.exit(0);
}

const RELEASE_BRANCH_REGEX = /^(release|hotfix)\//;
const RELEASE_BRANCHES = new Set(["pre", "dev", "main", "master"]);

function getLastCommitMessage() {
  return execSync("git log -1 --pretty=%B", { encoding: "utf8" }).trim();
}

function getCurrentBranch() {
  return execSync("git rev-parse --abbrev-ref HEAD", { encoding: "utf8" }).trim();
}

function getFirstLine(message) {
  const [firstLine = ""] = message.split("\n");
  return firstLine.trim();
}

function resolveBumpType(message) {
  const firstLine = getFirstLine(message);
  const hasBreaking = /(^\w+(\(.+\))?!:)|BREAKING CHANGE:/m.test(message);

  if (hasBreaking) {
    return "major";
  }

  if (/^feat(\(.+\))?:/.test(firstLine)) {
    return "minor";
  }

  if (/^(fix|perf|refactor|chore|docs|style|test|build|ci|revert)(\(.+\))?:/.test(firstLine)) {
    return "patch";
  }

  if (/^Merge (branch|pull request)/i.test(firstLine)) {
    return "patch";
  }

  return null;
}

function run(command, options = {}) {
  return execSync(command, { stdio: "inherit", ...options });
}

function isMergeInProgress() {
  try {
    execSync("git rev-parse -q --verify MERGE_HEAD", {
      stdio: "pipe",
      encoding: "utf8",
    });
    return true;
  } catch {
    return false;
  }
}

try {
  const currentBranch = getCurrentBranch();

  if (
    !RELEASE_BRANCH_REGEX.test(currentBranch) &&
    !RELEASE_BRANCHES.has(currentBranch) &&
    process.env.FORCE_AUTO_VERSION_BUMP !== "1"
  ) {
    process.exit(0);
  }

  const message = getLastCommitMessage();
  const bumpType = resolveBumpType(message);

  if (!bumpType) {
    process.exit(0);
  }

  run(`npm version ${bumpType} --no-git-tag-version`);

  const filesToStage = ["package.json", "package-lock.json"];
  run(`git add ${filesToStage.join(" ")}`);

  const commitArgs = isMergeInProgress()
    ? ["commit", "--no-edit", "--no-verify"]
    : ["commit", "--amend", "--no-edit", "--no-verify"];

  const amend = spawnSync("git", commitArgs, {
    stdio: "inherit",
    env: {
      ...process.env,
      SKIP_AUTO_VERSION_BUMP: "1",
    },
  });

  if (amend.status !== 0) {
    process.exit(amend.status || 1);
  }
} catch (error) {
  console.error("[version-bump] No se pudo actualizar la version automaticamente.");
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
