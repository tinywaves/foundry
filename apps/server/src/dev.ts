import { fileURLToPath } from 'node:url';
import { listen } from './listen';

void listen(fileURLToPath(new URL('../../../packages/core/migrations/', import.meta.url)));
