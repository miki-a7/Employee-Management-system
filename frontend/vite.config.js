import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  if (mode === "production" && !process.env.VITE_API_URL?.trim()) {
    throw new Error("Set VITE_API_URL before building the production frontend.");
  }

  return {
    plugins: [
      react(),
      tailwindcss()
    ],
  };
})