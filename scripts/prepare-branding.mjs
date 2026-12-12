// The app and welcome page use the same fork-owned 1024 px master.
// Regenerate ICNS/ICO with `npx tauri icon <master> --output src-tauri/icons`
// after intentionally changing this master, then run prepare-assets.
import fs from "node:fs";
const master = "src-tauri/icons/src/between-commits-icon-1024.png";
fs.copyFileSync(master, "src-tauri/icons/icon.png");
fs.copyFileSync(master, "public/app-icon.png");
