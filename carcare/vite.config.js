import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dev entry (server/dev.js) runs Vite in middleware mode inside Express,
// so everything is served from a single port.
export default defineConfig({
  plugins: [react()],
});
