import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';

const __dirname = dirname(fileURLToPath(import.meta.url));
const compat = new FlatCompat({ baseDirectory: __dirname });

const config = [
  { ignores: ['node_modules/**', '.next/**', 'out/**', 'next-env.d.ts'] },
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  {
    // Service worker : globales du contexte worker
    files: ['public/sw.js'],
    languageOptions: {
      globals: { self: 'readonly', clients: 'readonly', caches: 'readonly' },
    },
  },
];

export default config;
