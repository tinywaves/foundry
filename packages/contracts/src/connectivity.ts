import { z } from 'zod';

export const pingPath = '/api/v1/ping';
export const pingResponse = z.object({
  service: z.literal('foundry'),
  status: z.literal('ok'),
  apiVersion: z.literal(1),
});
export type PingResponse = z.infer<typeof pingResponse>;
