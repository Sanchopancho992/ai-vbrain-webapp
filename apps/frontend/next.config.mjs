import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  // WebGL/worker-heavy Cornerstone viewers double-init awkwardly under Strict
  // Mode's dev double-mount; the app historically ran without it (the old
  // next.config.js, which had no strictMode, was the one Next actually loaded).
  reactStrictMode: false,

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },

  async rewrites() {
    return [
      // 3D vasculature geometry viewer (standalone vtk.js page in public/).
      { source: "/vtp", destination: "/GeometryViewer.html" },
    ];
  },

  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
        pathname: "/static/temp/**",
      },
      {
        protocol: "https",
        hostname: "api.ai-vbrain.com",
        pathname: "/static/temp/**",
      },
    ],
  },

  webpack: (config, { webpack }) => {
    config.resolve = config.resolve || {};
    // Cornerstone references some node-only builtins that don't exist in the
    // browser bundle; stub them so the client build resolves cleanly.
    config.resolve.fallback = {
      ...(config.resolve.fallback || {}),
      fs: false,
      path: false,
    };
    // @cornerstonejs/tools imports @icr/polyseg-wasm (surface segmentation) in a
    // Web Worker. That package is an emscripten .wasm bundle that doesn't build
    // under Next's webpack, and we don't use surface segmentation - replace it
    // with an empty stub everywhere (main bundle AND workers).
    config.plugins.push(
      new webpack.NormalModuleReplacementPlugin(
        /@icr\/polyseg-wasm/,
        path.resolve(__dirname, "src/lib/cornerstone/polysegStub.js")
      )
    );
    return config;
  },
};

export default nextConfig;
