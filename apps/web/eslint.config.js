import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores([
    "node_modules/**",
    "dist/**",
    "storybook-static/**",
    "apps/portal/public/mockServiceWorker.js",
  ]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
    },
  },
  {
    files: ["**/app/router/create-router.tsx"],
    rules: {
      // Router modules intentionally export route configuration and local boundary components.
      "react-refresh/only-export-components": "off",
    },
  },
  {
    files: ["**/*.stories.{ts,tsx}"],
    rules: {
      // Storybook render callbacks are invoked as React component functions by Storybook.
      "react-hooks/rules-of-hooks": "off",
    },
  },
]);

