import { nodeBuild } from '../../scripts/node-build.ts';

export default { ...nodeBuild(), banner: { js: '#!/usr/bin/env node' } };
