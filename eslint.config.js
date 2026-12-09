import js from '@eslint/js';
import ts from 'typescript-eslint';
export default ts.config({ignores:['dist/**','.pnpm-store/**']}, {files:['src/**/*.{ts,tsx}','tests/**/*.ts','vite.config.ts'],extends:[js.configs.recommended,...ts.configs.recommended]});
