const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expo,
  { ignores: ['dist/*', 'public/ocr/*', 'android/*', 'ios/*', 'playwright-report/*', 'scripts/sw.template.js'] },
]);
