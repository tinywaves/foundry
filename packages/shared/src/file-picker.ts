export interface FilePickerInput {
  kind: 'file' | 'directory' | 'file-or-directory';
  title?: string;
  // File extensions without a leading dot. Ignored when selecting a directory.
  extensions?: string[];
}

export interface FilePickerResult {
  // Absolute path on the machine running Foundry; null means the user cancelled.
  path: string | null;
}
