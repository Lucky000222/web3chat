/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  // Next.js 16 blocks cross-origin dev resource requests by default.
  // Allow local LAN access in development.
  allowedDevOrigins: ["localhost", "127.0.0.1", "192.168.25.1"],
};

export default nextConfig;
