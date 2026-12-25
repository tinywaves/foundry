import { fileURLToPath } from 'node:url';
import { configureDevelopment } from '@foundry/runtime';
import { listen } from './listen';

configureDevelopment();
void listen(
  fileURLToPath(new URL('../../../packages/core/migrations/', import.meta.url)),
  {
    root: fileURLToPath(new URL('../../web/', import.meta.url)),
    mode: 'development',
  },
);
