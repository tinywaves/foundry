import { execFile } from 'node:child_process';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { promisify } from 'node:util';
import type { FilePickerInput, FilePickerResult } from '@dhzh/foundry-shared';

import { FilePickerError } from './contracts';

const execute = promisify(execFile);

// Options are passed as argv, never interpolated into executable AppleScript.
export const MAC_FILE_PICKER_SCRIPT = `
ObjC.import('AppKit');
function createPanel(options) {
  var panel = $.NSOpenPanel.openPanel;
  panel.canChooseFiles = options.kind !== 'directory';
  panel.canChooseDirectories = options.kind !== 'file';
  panel.allowsMultipleSelection = false;
  panel.resolvesAliases = true;
  if (options.title) panel.title = options.title;
  if (options.kind !== 'directory' && options.extensions && options.extensions.length) {
    // AppKit applies this filter to selectable directories too.
    panel.allowedFileTypes = options.kind === 'file-or-directory'
      ? options.extensions.concat(['public.folder'])
      : options.extensions;
  }
  return panel;
}
function run(argv) {
  var app = $.NSApplication.sharedApplication;
  app.setActivationPolicy($.NSApplicationActivationPolicyAccessory);
  var panel = createPanel(JSON.parse(argv[0]));
  app.activateIgnoringOtherApps(true);
  var selected = panel.runModal === $.NSModalResponseOK;
  return JSON.stringify({ path: selected ? ObjC.unwrap(panel.URL.path) : null });
}
`;

function windowsScript(input: FilePickerInput): string {
  const encoded = Buffer.from(JSON.stringify(input)).toString('base64');
  return `
$ErrorActionPreference = 'Stop'
$options = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}')) | ConvertFrom-Json
Add-Type -AssemblyName System.Windows.Forms
$dialog = $null
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
try {
  if ($options.kind -eq 'directory') {
    $dialog = New-Object System.Windows.Forms.FolderBrowserDialog
    $dialog.Description = $options.title
    $dialog.ShowNewFolderButton = $false
  } else {
    $dialog = New-Object System.Windows.Forms.OpenFileDialog
    $dialog.Title = $options.title
    $dialog.Multiselect = $false
    $dialog.CheckFileExists = $true
    if ($options.extensions.Count -gt 0) {
      $patterns = ($options.extensions | ForEach-Object { '*.' + $_ }) -join ';'
      $dialog.Filter = 'Files (' + $patterns + ')|' + $patterns
    }
  }
  $selected = $null
  if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) {
    if ($options.kind -eq 'directory') { $selected = $dialog.SelectedPath }
    else { $selected = $dialog.FileName }
  }
  [Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
  [Console]::Out.Write((@{ path = $selected } | ConvertTo-Json -Compress))
} finally {
  if ($null -ne $dialog) { $dialog.Dispose() }
  $owner.Dispose()
}
`;
}

function errorCode(error: unknown): unknown {
  return error instanceof Error ? Reflect.get(error, 'code') : undefined;
}

async function linuxPicker(input: FilePickerInput): Promise<FilePickerResult> {
  const args = ['--file-selection'];
  if (input.title) {
    args.push(`--title=${input.title}`);
  }
  if (input.kind === 'directory') {
    args.push('--directory');
  } else if (input.extensions?.length) {
    args.push(`--file-filter=${input.extensions.map((extension) => `*.${extension}`).join(' ')}`);
  }
  try {
    const { stdout } = await execute('zenity', args);
    return { path: stdout.replace(/\r?\n$/u, '') || null };
  } catch (error) {
    if (errorCode(error) === 1) {
      return { path: null };
    }
    if (errorCode(error) !== 'ENOENT') {
      throw error;
    }
  }
  const kdeArgs = [input.kind === 'directory' ? '--getexistingdirectory' : '--getopenfilename', '.'];
  if (input.kind === 'file' && input.extensions?.length) {
    kdeArgs.push(input.extensions.map((extension) => `*.${extension}`).join(' '));
  }
  if (input.title) {
    kdeArgs.push('--title', input.title);
  }
  try {
    const { stdout } = await execute('kdialog', kdeArgs);
    return { path: stdout.replace(/\r?\n$/u, '') || null };
  } catch (error) {
    if (errorCode(error) === 1) {
      return { path: null };
    }
    throw error;
  }
}

export async function openNativeFilePicker(input: FilePickerInput): Promise<FilePickerResult> {
  try {
    if (input.kind === 'file-or-directory' && process.platform !== 'darwin') {
      throw new FilePickerError('FILE_PICKER_UNAVAILABLE', 'Combined file and directory selection is currently supported on macOS', 503);
    }
    if (process.platform === 'linux') {
      return await linuxPicker(input);
    }
    let stdout: string;
    if (process.platform === 'darwin') {
      ({ stdout } = await execute('osascript', ['-l', 'JavaScript', '-e', MAC_FILE_PICKER_SCRIPT, JSON.stringify(input)]));
    } else if (process.platform === 'win32') {
      const script = Buffer.from(windowsScript(input), 'utf16le').toString('base64');
      ({ stdout } = await execute('powershell.exe', ['-NoProfile', '-STA', '-EncodedCommand', script], { windowsHide: true, encoding: 'utf8' }));
    } else {
      throw new FilePickerError('FILE_PICKER_UNAVAILABLE', 'Native file selection is unavailable on this platform', 503);
    }
    return JSON.parse(stdout) as FilePickerResult;
  } catch (error) {
    if (error instanceof FilePickerError) {
      throw error;
    }
    if (errorCode(error) === 'ENOENT') {
      throw new FilePickerError('FILE_PICKER_UNAVAILABLE', 'No native file picker is available', 503);
    }
    throw new FilePickerError('FILE_PICKER_FAILED', 'Unable to open the native file picker', 500);
  }
}
