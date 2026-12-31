import { defineConfig, mergeConfig } from 'vitest/config';
import base from './vite.config.ts';

// Le balayage de mutation instrumente chaque ligne : les longs essais des deux joueurs y prennent plusieurs fois leur
// temps ordinaire, et dépasseraient le délai de vitest sans que rien soit cassé.
export default mergeConfig(base, defineConfig({ test: { testTimeout: 120_000, hookTimeout: 120_000 } }));
