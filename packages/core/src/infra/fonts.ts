import { execFile } from 'node:child_process';
import process from 'node:process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

function fontCommand(): [string, string[]] {
  switch (process.platform) {
    case 'darwin': {
      return ['/usr/bin/osascript', [
        '-l',
        'JavaScript',
        '-e',
        'ObjC.import("AppKit"); $.NSFontManager.sharedFontManager.availableFontFamilies.js.map(f => f.js).join("\\n")',
      ]];
    }
    case 'win32': {
      return ['powershell.exe', [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        [
          '$ErrorActionPreference = \'Stop\'',
          '[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)',
          'Add-Type -AssemblyName PresentationCore',
          '[System.Windows.Media.Fonts]::SystemFontFamilies | ForEach-Object { $_.Source }',
        ].join('; '),
      ]];
    }
    default: {
      return ['fc-list', ['--format=%{family[0]}\\n']];
    }
  }
}

export async function listFonts() {
  const [file, args] = fontCommand();
  const { stdout } = await execute(file, args, { windowsHide: true, timeout: 4000 });
  const names = stdout.split('\n').map((name) => name.trim()).filter(Boolean);
  return [...new Set(names)].toSorted((a, b) => a.localeCompare(b));
}
