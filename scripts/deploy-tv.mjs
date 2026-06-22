#!/usr/bin/env node

/**
 * Nostromo TV – Deploy to Samsung Tizen TV
 *
 * Usage:
 *   node scripts/deploy-tv.mjs <TV_IP> [target-name]
 *
 * Example:
 *   node scripts/deploy-tv.mjs 192.168.1.100
 *   node scripts/deploy-tv.mjs 192.168.1.100 my-tv
 */

import { execSync } from "node:child_process";
import { cpSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");

const tvIp = process.argv[2];
const targetName = process.argv[3] || "tv-target";

if (!tvIp) {
  console.error("❌ Usage: node scripts/deploy-tv.mjs <TV_IP> [target-name]");
  console.error("   Example: node scripts/deploy-tv.mjs 192.168.1.100");
  process.exit(1);
}

function run(cmd, options = {}) {
  console.log(`  → ${cmd}`);
  try {
    execSync(cmd, { stdio: "inherit", cwd: projectRoot, ...options });
  } catch {
    console.error(`❌ Command failed: ${cmd}`);
    process.exit(1);
  }
}

function checkCommand(name) {
  try {
    execSync(`${name} --version`, { stdio: "ignore" });
    return true;
  } catch {
    try {
      execSync(`which ${name} 2>/dev/null || where ${name} 2>nul`, { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  }
}

console.log("");
console.log("╔══════════════════════════════════════╗");
console.log("║     Nostromo TV – Deploy to TV       ║");
console.log("╚══════════════════════════════════════╝");
console.log("");

// Step 1: Check tools
console.log("[1/6] Checking Tizen CLI tools...");
if (!checkCommand("sdb")) {
  console.error("❌ sdb not found. Install Tizen Studio or add its tools/ to PATH.");
  process.exit(1);
}
if (!checkCommand("tizen")) {
  console.error("❌ tizen CLI not found. Install Tizen Studio or add its tools/ide/bin/ to PATH.");
  process.exit(1);
}
console.log("  ✓ sdb and tizen CLI found");

// Step 2: Build
console.log("\n[2/6] Building Angular app for Tizen...");
run("npm run build:tv");

// Step 3: Copy config.xml to dist
console.log("\n[3/6] Preparing widget package...");
const distPath = join(projectRoot, "dist", "nostromo-tv", "browser");
cpSync(join(projectRoot, "src", "config.xml"), join(distPath, "config.xml"));
console.log("  ✓ config.xml copied to dist");

// Step 4: Connect to TV
console.log(`\n[4/6] Connecting to TV at ${tvIp}...`);
run(`sdb connect ${tvIp}:26101`);

// Step 5: Package .wgt
console.log("\n[5/6] Packaging .wgt widget...");
run(`tizen package -t wgt -- ${distPath}`);

// Find generated .wgt file
const wgtFile = readdirSync(distPath).find((f) => f.endsWith(".wgt"));
if (!wgtFile) {
  console.error("❌ No .wgt file found after packaging.");
  process.exit(1);
}
console.log(`  ✓ Package created: ${wgtFile}`);

// Step 6: Install
console.log(`\n[6/6] Installing on TV (${targetName})...`);
run(`tizen install -n ${wgtFile} -t ${targetName}`, { cwd: distPath });

console.log("\n╔══════════════════════════════════════╗");
console.log("║     ✓ Deployment complete!           ║");
console.log("╚══════════════════════════════════════╝");
console.log("");
console.log("Launch Nostromo from your TV app list.");
