import path from 'node:path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      'onnxruntime-web': path.resolve(
        process.cwd(),
        'node_modules/onnxruntime-web/dist/ort.wasm.min.js'
      ),
    };
    return config;
  },
};

export default nextConfig;
