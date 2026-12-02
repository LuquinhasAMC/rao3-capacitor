#!/usr/bin/env bash
set -euo pipefail

WORKSPACE="/home/lucas/Área de trabalho/projetos/rao3-capacitor"

cd "$WORKSPACE"

node -e '
  const fs = require("fs");
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  pkg.version = "0.2.2";
  fs.writeFileSync("package.json", JSON.stringify(pkg, null, 2) + "\n");
  console.log("updated package.json version to", pkg.version);
'
