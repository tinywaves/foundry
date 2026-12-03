import {
  lazy,
  Suspense,
} from 'react';
import { useTranslation } from 'react-i18next';

import type { CodeEditorProps } from './code-editor';
import { loadCodeEditor } from './code-editor-loader';

const CodeEditor = lazy(async () => {
  const module = await loadCodeEditor();
  return { default: module.CodeEditor };
});

export function LazyCodeEditor(props: CodeEditorProps) {
  const { t } = useTranslation();

  return (
    <Suspense
      fallback={(
        <div
          style={{ height: props.height ?? '16rem' }}
          className="
            flex items-center justify-center text-xs text-muted-foreground
          "
        >
          {t('editor.loading')}
        </div>
      )}
    >
      <CodeEditor {...props} />
    </Suspense>
  );
}
