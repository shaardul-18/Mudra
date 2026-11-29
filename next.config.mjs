import path from 'node:path';
import withSerwistInit from '@serwist/next';

const withSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV === 'development',
});

const ortWasmPath = path.resolve(
  process.cwd(),
  'node_modules/onnxruntime-web/dist/ort.wasm.min.js'
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.DOCKER_BUILD === '1' ? { output: 'standalone' } : {}),
  reactStrictMode: true,
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      'onnxruntime-web$': ortWasmPath,
      'onnxruntime-web/webgpu$': ortWasmPath,
      'onnxruntime-web/wasm$': ortWasmPath,
      '@huggingface/transformers$': isServer
        ? false
        : path.resolve(
            process.cwd(),
            'node_modules/@huggingface/transformers/dist/transformers.web.min.js'
          ),
      sharp$: false,
      'onnxruntime-node$': false,
    };
    return config;
  },
};

export default withSerwist(nextConfig);
