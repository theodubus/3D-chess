import { defineConfig } from 'vitest/config';

// À part des tests : il lui faut les vrais modules (`npm run engine`).
export default defineConfig({ test: { include: ['scripts/transport/session.ts'] } });
