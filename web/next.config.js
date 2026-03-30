const path = require("path");
const { config } = require("dotenv");

// Üst dizindeki .env dosyasını yükle (WP_SITE_URL vb. için)
config({ path: path.resolve(__dirname, "../.env") });

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { isServer }) => {
    config.resolve.extensionAlias = config.resolve.extensionAlias || {};
    config.resolve.extensionAlias[".js"] = [".ts", ".js"];
    return config;
  },
};

module.exports = nextConfig;
