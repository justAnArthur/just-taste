// Lint only; formatting is bun fmt's job.
import js from '@eslint/js'
import nextVitals from 'eslint-config-next/core-web-vitals'
import tseslint from 'typescript-eslint'

const WEB = 'apps/web'

export default tseslint.config(
  { ignores: ['**/node_modules/', '**/.next/', 'apps/web/app/.well-known/workflow/', 'apps/web/next-env.d.ts', '**/drizzle/', '**/.pglite/', 'docs/'] },
  // Next's own rules (React, hooks, a11y, @next/next) on the web app only; the packages have no React.
  ...nextVitals.map(config => ({ ...config, files: (config.files ?? ['**/*.{js,jsx,mjs,ts,tsx}']).map(pattern => `${WEB}/${pattern}`) })),
  { files: [`${WEB}/**`], settings: { next: { rootDir: WEB }, react: { version: 'detect' } } },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      'no-empty': ['error', { allowEmptyCatch: false }],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-duplicate-imports': 'error',
    },
  },
)
