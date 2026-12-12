import { nodeBuild } from '../../scripts/node-build.ts';

export default {
  ...nodeBuild('index', ['drizzle-orm']),
  copy: ['../../packages/core/migrations'],
};
