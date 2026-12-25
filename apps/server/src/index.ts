import { fileURLToPath } from 'node:url';
import { listen } from './listen';

void listen(
  fileURLToPath(new URL('migrations/', import.meta.url)),
  {
    root: fileURLToPath(new URL('../../web/dist/', import.meta.url)),
    mode: 'production',
  },
);
