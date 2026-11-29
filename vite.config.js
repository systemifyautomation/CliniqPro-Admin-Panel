import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { directoryAdminLocal } from "./scripts/directory-admin-local.mjs";
export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));
  return { plugins: [react(), directoryAdminLocal()] };
});
