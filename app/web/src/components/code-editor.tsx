import Editor from '@monaco-editor/react';
import { KeyMod, KeyCode } from 'monaco-editor/editor/editor.api.js';
import type { editor } from 'monaco-editor';
import {
  useMemo,
  useEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { useTranslation } from 'react-i18next';

import '@/lib/monaco';

export interface CodeEditorProps {
  value: string;
  path?: string;
  language?: string;
  onSave?: () => void;
  showLineNumbers?: boolean;
  ariaLabel: string;
  placeholder: string;
  readOnly?: boolean;
  height?: string;
  onChange: (value: string) => void;
}

export function CodeEditor({
  value,
  path,
  language = path ? undefined : 'markdown',
  onSave,
  showLineNumbers = false,
  ariaLabel,
  placeholder,
  readOnly = false,
  height = '16rem',
  onChange,
}: CodeEditorProps) {
  const { t } = useTranslation();
  const saveRef = useRef(onSave);
  useEffect(() => {
    saveRef.current = onSave;
  }, [onSave]);
  const isDark = useSyncExternalStore(subscribeTheme, isDarkTheme);
  const options = useMemo<editor.IStandaloneEditorConstructionOptions>(
    () => ({
      ariaLabel,
      automaticLayout: true,
      contextmenu: true,
      folding: showLineNumbers,
      glyphMargin: false,
      lineDecorationsWidth: 12,
      lineNumbers: showLineNumbers ? 'on' : 'off',
      minimap: { enabled: false },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      padding: { top: 12, bottom: 12 },
      placeholder,
      readOnly,
      renderLineHighlight: 'none',
      scrollBeyondLastLine: false,
      wordWrap: 'on',
      wrappingIndent: 'none',
    }),
    [ariaLabel, placeholder, readOnly, showLineNumbers],
  );

  return (
    <Editor
      height={height}
      path={path}
      language={language}
      theme={isDark ? 'vs-dark' : 'vs'}
      value={value}
      options={options}
      loading={(
        <div className="text-xs text-muted-foreground">
          {t('editor.loading')}
        </div>
      )}
      onMount={(instance) => {
        if (saveRef.current) {
          instance.addCommand(KeyMod.CtrlCmd | KeyCode.KeyS, () => saveRef.current?.());
        }
      }}
      onChange={(content = '') => {
        onChange(content);
      }}
    />
  );
}

function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  return () => observer.disconnect();
}

function isDarkTheme() {
  return document.documentElement.classList.contains('dark');
}
