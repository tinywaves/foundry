import { z } from 'zod';

export const filePickerPath = '/api/v1/file-picker';
export const filePickerInput = z.strictObject({
  kind: z.enum(['file', 'directory', 'file-or-directory']),
  title: z.string().trim().min(1).max(200).regex(/^\P{Cc}+$/u).optional(),
  extensions: z.array(z.string().regex(/^[a-z0-9]{1,16}$/i)).max(20).optional(),
});
export const pickerTitle = filePickerInput.pick({ title: true });
export type FilePickerInput = z.infer<typeof filePickerInput>;
export const filePickerResponse = z.object({ path: z.string().nullable() });
