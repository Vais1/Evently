import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [tailwindcss(), tanstackStart(), react()],
  ssr: { noExternal: ["@tabler/icons-react"] },
  server: { proxy: { "/api": process.env.API_ORIGIN ?? "http://127.0.0.1:4000" } },
});
