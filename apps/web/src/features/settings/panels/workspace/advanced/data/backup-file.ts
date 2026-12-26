import { backupFilename } from '@foundry/contracts';

export function downloadBackup(archive: string, createdAt: number) {
  const url = URL.createObjectURL(new Blob([archive], { type: 'application/octet-stream' }));
  const link = document.createElement('a');
  try {
    link.href = url;
    link.download = backupFilename(createdAt);
    link.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
