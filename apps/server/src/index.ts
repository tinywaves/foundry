import { fileURLToPath } from 'node:url';
import { listen } from './listen';

void listen(
  fileURLToPath(new URL('migrations/', import.meta.url)),
  fileURLToPath(new URL('../../web/dist/', import.meta.url)),
);
