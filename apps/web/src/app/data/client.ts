import { createClient } from '@foundry/client';
import { QueryClient } from '@tanstack/react-query';

export const client = createClient(location.origin);
export const queryClient = new QueryClient();
