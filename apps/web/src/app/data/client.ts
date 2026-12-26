import { createWebReporter } from '@foundry/logging/browser';
import { createClient } from '@foundry/client';
import { QueryClient } from '@tanstack/react-query';

export const report = createWebReporter(location.origin);
export const client = createClient(location.origin, { client: 'web', report });
export const queryClient = new QueryClient();
