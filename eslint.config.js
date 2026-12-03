import tseslint from 'typescript-eslint'

const CLIMB = ['..', '../*', '../**']
const restricted = (paths, patterns) => ['error', { paths, patterns: patterns.map((group) => ({ group })) }]

export default [
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      'no-restricted-imports': restricted([], [CLIMB]),
    },
  },
  {
    files: ['src/domain/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      'no-restricted-imports': restricted(
        ['vue', 'nanostores', '@nanostores/vue', 'dexie'],
        [['@ark-ui/*', '@/infra', '@/infra/*', '@/application', '@/application/*', '@/ui', '@/ui/*', ...CLIMB]],
      ),
    },
  },
  {
    files: ['src/application/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      'no-restricted-imports': restricted(
        ['dexie', 'vue', 'nanostores', '@nanostores/vue'],
        [['@ark-ui/*', '@/infra', '@/infra/*', '@/ui', '@/ui/*', ...CLIMB]],
      ),
    },
  },
  {
    files: ['src/infra/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      'no-restricted-imports': restricted(
        ['vue', 'nanostores', '@nanostores/vue'],
        [['@ark-ui/*', '@/application', '@/application/*', '@/ui', '@/ui/*', ...CLIMB]],
      ),
    },
  },
  {
    files: ['src/ui/store/**/*.ts'],
    ignores: ['src/ui/store/composition.ts', 'src/ui/store/**/*.test.ts'],
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      'no-restricted-imports': restricted(['dexie', 'vue'], [['@/infra', '@/infra/*', ...CLIMB]]),
    },
  },
  {
    files: ['src/ui/store/composition.ts'],
    languageOptions: {
      parser: tseslint.parser,
    },
    rules: {
      'no-restricted-imports': restricted(['dexie', 'vue'], [CLIMB]),
    },
  },
]
