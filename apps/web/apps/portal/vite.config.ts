import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const backendUrl = env.VITE_BACK_END_URL || "http://localhost:5000";

  return {
    plugins: [
      react(),
      babel({
        presets: [reactCompilerPreset()],
      }),
    ],

    server: {
      host: "0.0.0.0",
      open: true,
      port: 3000,
      strictPort: false,

      proxy: {
        "/api": {
          target: backendUrl,
          changeOrigin: true,
          ws: true, // SignalR support
          secure: false,
        },
        "^/auth/(?!callback)": {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  };
});

