import { z } from 'zod';

export const openPath = '/api/v1/open';
export const openTarget = z.enum(['data-directory', 'server-log']);
export type OpenTarget = z.infer<typeof openTarget>;
export const openRequest = z.strictObject({ target: openTarget });
export const openResponse = z.object({ opened: openTarget });
