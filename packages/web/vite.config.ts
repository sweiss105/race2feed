import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const here = import.meta.dirname;

/** The event planner explainer lives in docs/; the build copies it beside its page, /explainer/. */
const EXPLAINER_VIDEO = 'PRC-Race2Feed-Event-Planner-Guide.mp4';
const explainerVideo = {
  name: 'explainer-video',
  apply: 'build' as const,
  writeBundle() {
    mkdirSync(resolve(here, 'dist/explainer'), { recursive: true });
    copyFileSync(resolve(here, '../../docs', EXPLAINER_VIDEO), resolve(here, 'dist/explainer', EXPLAINER_VIDEO));
  },
};

export default defineConfig({
  plugins: [preact(), explainerVideo],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(here, 'index.html'),
        projector: resolve(here, 'projector/index.html'),
        ref: resolve(here, 'ref/index.html'),
        control: resolve(here, 'control/index.html'),
        emergency: resolve(here, 'emergency/index.html'),
        explainer: resolve(here, 'explainer/index.html'),
        notFound: resolve(here, '404.html'),
      },
    },
  },
});
