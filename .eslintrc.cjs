module.exports = {
    root: true,
    env: { browser: true, node: true, es2022: true },
    parserOptions: { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true } },
    plugins: ['react-hooks'],
    ignorePatterns: ['dist/', 'node_modules/', 'test-results/'],
    rules: { 'no-undef': 'error', 'no-unreachable': 'error', 'no-dupe-keys': 'error', 'react-hooks/rules-of-hooks': 'error' },
    overrides: [{ files: ['src/sw.js'], env: { serviceworker: true } }]
};
