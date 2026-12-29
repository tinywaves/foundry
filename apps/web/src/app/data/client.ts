import { createWebReporter } from '@foundry/logging/browser';
import { createClient } from '@foundry/client';
import { QueryClient } from '@tanstack/react-query';

export const report = createWebReporter(location.origin);
export const pageSource = document.querySelector<HTMLMetaElement>('meta[name=foundry-source]')?.content;
export const client = createClient(location.origin, { client: 'web', source: pageSource, report });
export const queryClient = new QueryClient();
