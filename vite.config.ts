import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the app from /woori/
export default defineConfig({ base: '/woori/', plugins: [react()] });
