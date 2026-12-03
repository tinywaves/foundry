import { execFile } from 'node:child_process';
import process from 'node:process';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

import { MAC_FILE_PICKER_SCRIPT } from '../src/features/file-picker/native';

const execute = promisify(execFile);

it.skipIf(process.platform !== 'darwin')('allows native folder confirmation alongside filtered archive files', async () => {
  // Use the production panel configuration with real AppKit, without displaying a dialog.
  const script = `${MAC_FILE_PICKER_SCRIPT}
ObjC.import('CoreServices');
function run() {
  return JSON.stringify(['file-or-directory', 'file', 'directory'].map(function(kind) {
    var panel = createPanel({kind: kind, extensions: ['skill', 'zip']});
    var types = panel.allowedFileTypes.isNil() ? [] : ObjC.deepUnwrap(panel.allowedFileTypes);
    return {
      kind: kind,
      files: Boolean(panel.canChooseFiles),
      directories: Boolean(panel.canChooseDirectories),
      multiple: Boolean(panel.allowsMultipleSelection),
      types: types,
      acceptsFolderType: types.some(function(type) {
        return Boolean($.UTTypeConformsTo($('public.folder'), $(type)));
      })
    };
  }));
}
`;
  const { stdout } = await execute('osascript', ['-l', 'JavaScript', '-e', script]);
  expect(JSON.parse(stdout)).toEqual([
    { kind: 'file-or-directory', files: true, directories: true, multiple: false, types: ['skill', 'zip', 'public.folder'], acceptsFolderType: true },
    { kind: 'file', files: true, directories: false, multiple: false, types: ['skill', 'zip'], acceptsFolderType: false },
    { kind: 'directory', files: false, directories: true, multiple: false, types: [], acceptsFolderType: false },
  ]);
});
