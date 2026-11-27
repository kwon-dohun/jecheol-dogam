// https://docs.expo.dev/guides/using-eslint/
const expoConfig = require("eslint-config-expo/flat");
const { defineConfig } = require("eslint/config");

module.exports = defineConfig([
  expoConfig,
  // import 경로를 TypeScript와 같은 방식(package exports 포함)으로 푼다
  { settings: { "import/resolver": { typescript: true } } },
  { ignores: ["dist/*", ".expo/*"] },
]);
