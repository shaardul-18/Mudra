import path from 'node:path';
import withSerwistInit from '@serwist/next';

const withSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV === 'development',
});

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

export default withSerwist(nextConfig);
