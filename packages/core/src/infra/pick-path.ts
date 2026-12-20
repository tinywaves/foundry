import { execFile } from 'node:child_process';
import process from 'node:process';
import { promisify } from 'node:util';
import type { FilePickerInput } from '@foundry/contracts';
import { ServiceError } from './service-error';

const execute = promisify(execFile);
const macDialog = `
ObjC.import('AppKit')
function run(argv) {
  const options = JSON.parse(argv[0])
  // osascript starts as a background-only process and cannot focus the panel.
  $.NSApplication.sharedApplication.setActivationPolicy($.NSApplicationActivationPolicyAccessory)
  const panel = $.NSOpenPanel.openPanel
  panel.canChooseFiles = options.kind !== 'directory'
  panel.canChooseDirectories = options.kind !== 'file'
  if (options.title) panel.message = options.title
  if (panel.canChooseFiles && options.extensions && options.extensions.length) panel.allowedFileTypes = $(options.extensions)
  $.NSApplication.sharedApplication.activateIgnoringOtherApps(true)
  return Number(panel.runModal) === 1 ? ObjC.unwrap(panel.URL.path) : ''
}
`;
const windowsDialog = `
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Windows.Forms
$options = ConvertFrom-Json $env:FOUNDRY_PICK_OPTIONS
if ($options.kind -eq 'directory') {
  $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
  $dialog.Description = $options.title
} else {
  $dialog = New-Object System.Windows.Forms.OpenFileDialog
  $dialog.Title = $options.title
  if ($options.extensions) {
    $dialog.Filter = 'Files|' + (($options.extensions | ForEach-Object { '*.' + $_ }) -join ';')
  }
}
if ($dialog.ShowDialog() -eq 'OK') {
  if ($options.kind -eq 'directory') { $dialog.SelectedPath } else { $dialog.FileName }
}
`;

function unavailable(cause?: unknown) {
  return new ServiceError('FILE_PICKER_UNAVAILABLE', 'Native file selection is unavailable', 503, { cause });
}

async function linuxDialog({ title, kind, extensions }: FilePickerInput) {
  const isDirectory = kind === 'directory';
  const filter = isDirectory ? undefined : extensions?.map((ext) => `*.${ext}`).join(' ');
  try {
    return await execute('zenity', [
      '--file-selection',
      ...(isDirectory ? ['--directory'] : []),
      ...(title ? [`--title=${title}`] : []),
      ...(filter ? [`--file-filter=${filter}`] : []),
    ]);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
    return execute('kdialog', [
      ...(title ? ['--title', title] : []),
      isDirectory ? '--getexistingdirectory' : '--getopenfilename',
      '.',
      ...(filter ? [filter] : []),
    ]);
  }
}

export async function pickPath(input: FilePickerInput) {
  const platform = process.platform;
  if (platform !== 'darwin' && input.kind === 'file-or-directory') {
    throw unavailable();
  }
  try {
    let result;
    if (platform === 'darwin') {
      result = await execute('/usr/bin/osascript', ['-l', 'JavaScript', '-e', macDialog, JSON.stringify(input)]);
    } else if (platform === 'win32') {
      result = await execute('powershell.exe', ['-NoProfile', '-STA', '-Command', windowsDialog], {
        env: { ...process.env, FOUNDRY_PICK_OPTIONS: JSON.stringify(input) },
        windowsHide: true,
      });
    } else if (platform === 'linux' && (process.env.DISPLAY || process.env.WAYLAND_DISPLAY)) {
      result = await linuxDialog(input);
    } else {
      throw unavailable();
    }
    return result.stdout.replace(/\r?\n$/, '') || null;
  } catch (error) {
    const { code } = error as { code?: string | number };
    if (code === 'ENOENT') {
      throw unavailable(error);
    }
    if (platform === 'linux' && code === 1) {
      return null;
    }
    throw error;
  }
}
