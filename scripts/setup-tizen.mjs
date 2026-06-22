#!/usr/bin/env node

/**
 * Nostromo TV – Tizen Development Environment Setup
 *
 * Usage:
 *   node scripts/setup-tizen.mjs
 *
 * Prerequisites:
 *   - Java JDK 11+ must be installed
 *   - Samsung TV must be in Developer Mode
 */

import { execSync } from "node:child_process";

function checkCommand(name) {
  try {
    execSync(`${name} --version`, { stdio: "pipe" });
    return true;
  } catch {
    try {
      const cmd = process.platform === "win32" ? `where ${name} 2>nul` : `which ${name} 2>/dev/null`;
      execSync(cmd, { stdio: "pipe" });
      return true;
    } catch {
      return false;
    }
  }
}

function getCommandOutput(cmd) {
  try {
    return execSync(cmd, { stdio: "pipe", encoding: "utf-8" }).trim();
  } catch {
    return null;
  }
}

console.log("");
console.log("╔══════════════════════════════════════════════╗");
console.log("║   Nostromo – Tizen Development Setup        ║");
console.log("╚══════════════════════════════════════════════╝");
console.log("");

// Step 1: Check Java
console.log("[1/4] Checking Java...");
const javaVersion = getCommandOutput("java -version 2>&1") || getCommandOutput("java --version");
if (javaVersion) {
  const firstLine = javaVersion.split("\n")[0];
  console.log(`  ✓ Found: ${firstLine}`);
} else {
  console.log("  ✗ Java not found. Tizen Studio requires Java JDK 11+.");
  console.log("    Download from: https://adoptium.net/");
  process.exit(1);
}

// Step 2: Check Tizen CLI
console.log("\n[2/4] Checking Tizen Studio CLI...");
const hasSdb = checkCommand("sdb");
const hasTizen = checkCommand("tizen");

if (hasSdb && hasTizen) {
  console.log("  ✓ Tizen CLI tools available!");
  const sdbVer = getCommandOutput("sdb version");
  if (sdbVer) console.log(`    sdb: ${sdbVer}`);
} else {
  console.log("  ✗ Tizen CLI tools not found in PATH.");
  console.log("");
  console.log("  Install Tizen Studio from:");
  console.log("    https://developer.tizen.org/development/tizen-studio/download");
  console.log("");
  console.log("  After installation, add these to your PATH:");
  console.log("    - <TIZEN_STUDIO>/tools/");
  console.log("    - <TIZEN_STUDIO>/tools/ide/bin/");
  console.log("");

  if (process.platform === "win32") {
    console.log("  Windows (add to system PATH or user PATH):");
    console.log("    C:\\tizen-studio\\tools");
    console.log("    C:\\tizen-studio\\tools\\ide\\bin");
  } else if (process.platform === "darwin") {
    console.log("  macOS (add to ~/.zshrc or ~/.bash_profile):");
    console.log('    export PATH="$HOME/tizen-studio/tools:$PATH"');
    console.log('    export PATH="$HOME/tizen-studio/tools/ide/bin:$PATH"');
  } else {
    console.log("  Linux (add to ~/.bashrc):");
    console.log('    export PATH="$HOME/tizen-studio/tools:$PATH"');
    console.log('    export PATH="$HOME/tizen-studio/tools/ide/bin:$PATH"');
  }

  console.log("");
  console.log("  Then install the TV extensions:");
  console.log("    tizen package-manager install tv-samsung-5.5");
  process.exit(1);
}

// Step 3: TV Extensions
console.log("\n[3/4] TV Platform Extensions...");
console.log("  Ensure you have installed via Tizen Package Manager:");
console.log("    - Samsung TV Extension");
console.log("    - TV Extensions-5.5 (or later)");
console.log("    - Samsung Certificate Extension");

// Step 4: Security Profile
console.log("\n[4/4] Security Profile...");
console.log("  To sign apps for your TV, you need a Samsung developer certificate.");
console.log("  Steps:");
console.log("    1. Open Tizen Studio → Tools → Certificate Manager");
console.log("    2. Create a Samsung certificate (requires Samsung account)");
console.log("    3. Add your TV DUID to the certificate");
console.log("       Get DUID: TV Menu → Support → About This TV");

console.log("");
console.log("╔══════════════════════════════════════════════╗");
console.log("║   ✓ Setup check complete                    ║");
console.log("╚══════════════════════════════════════════════╝");
console.log("");
console.log("Quick deployment commands:");
console.log("  sdb connect <TV_IP>:26101               # Connect to TV");
console.log("  npm run build:tv                         # Build for Tizen");
console.log("  node scripts/deploy-tv.mjs <TV_IP>      # Full deploy");
console.log("");
