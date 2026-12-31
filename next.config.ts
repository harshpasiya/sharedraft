import type { NextConfig } from "next";

const config: NextConfig = {
  // These load files from their own package folder, so they must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite", "happy-dom", "mammoth", "pg"],
  poweredByHeader: false,
};

export default config;
