#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appJsonPath = path.resolve(__dirname, "../app.json");
const pkgJsonPath = path.resolve(__dirname, "../package.json");
const semverPart = process.argv[2]; // optional: patch | minor | major

if (semverPart && !["patch", "minor", "major"].includes(semverPart)) {
  console.error(`Unknown version bump "${semverPart}". Usage: node ./scripts/bump-version.mjs [patch|minor|major]`);
  process.exit(1);
}

const raw = fs.readFileSync(appJsonPath, "utf8");
const data = JSON.parse(raw);
const expo = data.expo ?? {};

expo.ios = expo.ios ?? {};
expo.android = expo.android ?? {};

const prevBuild = Number.parseInt(String(expo.ios.buildNumber ?? "0"), 10) || 0;
const prevCode = Number.parseInt(String(expo.android.versionCode ?? 0), 10) || 0;

expo.ios.buildNumber = String(prevBuild + 1);
expo.android.versionCode = prevCode + 1;

if (semverPart) {
  const parts = String(expo.version ?? "1.0.0")
    .split(".")
    .map((n) => Number.parseInt(n, 10) || 0);
  while (parts.length < 3) parts.push(0);
  if (semverPart === "major") {
    parts[0] += 1;
    parts[1] = 0;
    parts[2] = 0;
  } else if (semverPart === "minor") {
    parts[1] += 1;
    parts[2] = 0;
  } else {
    parts[2] += 1;
  }
  expo.version = parts.slice(0, 3).join(".");
}

data.expo = expo;
fs.writeFileSync(appJsonPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");

if (fs.existsSync(pkgJsonPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, "utf8"));
  pkg.version = expo.version;
  fs.writeFileSync(pkgJsonPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");
}

console.log(
  `Updated app.json & package.json -> version: ${expo.version}, ios.buildNumber: ${expo.ios.buildNumber}, android.versionCode: ${expo.android.versionCode}`,
);
