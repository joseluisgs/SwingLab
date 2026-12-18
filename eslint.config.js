import js from '@eslint/js'
import pluginVue from 'eslint-plugin-vue'
import tseslint from 'typescript-eslint'
import prettier from 'eslint-config-prettier'

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'public/**',
      'brand/**',
      'docs/**',
      // artefactos de Playwright, no código del proyecto
      'playwright-report/**',
      'test-results/**',
      // material temporal (auditoría, capturas, sondas): no es código del repo
      'temp/**',
      '*.config.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
      },
    },
  },
  {
    // TS y vue-tsc ya comprueban los identificadores no definidos; `no-undef`
    // da falsos positivos con los globals del navegador en .vue/.ts.
    files: ['**/*.ts', '**/*.tsx', '**/*.vue'],
    rules: {
      'no-undef': 'off',
    },
  },
  {
    rules: {
      // Vue: convención de nombres de componentes (PascalCase en templates)
      'vue/multi-word-component-names': 'off',
      // TypeScript ya cubre esto con más precisión
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // Estilo: lo resuelve Prettier (ver eslint-config-prettier)
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    // scripts de mantenimiento: se ejecutan en Node y su salida es la consola.
    // `document`, `localStorage`, `window`, `location` y `getComputedStyle`
    // aparecen DENTRO de page.evaluate(): Playwright serializa esa función y
    // la ejecuta en el navegador, no en Node.
    files: ['scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {
      globals: {
        process: 'readonly',
        console: 'readonly',
        Buffer: 'readonly',
        URLSearchParams: 'readonly',
        setTimeout: 'readonly',
        document: 'readonly',
        localStorage: 'readonly',
        window: 'readonly',
        location: 'readonly',
        getComputedStyle: 'readonly',
      },
    },
    rules: {
      'no-console': 'off',
    },
  },
  prettier,
)
