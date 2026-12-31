const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
    test: {
        globals: true,
        environment: 'node',
        pool: 'forks',
        include: ['tests/**/*.test.js'],
        testTimeout: 15000,
        hookTimeout: 15000
    }
});
