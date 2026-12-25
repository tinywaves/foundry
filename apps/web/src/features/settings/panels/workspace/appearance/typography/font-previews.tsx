import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockLine,
} from '#components/ui/code-block';

const code = `function greet(name: string): string {
  return \`Good morning, \${name}!\`;
}`;
const sample = code.split('\n');

export function InterfaceFontPreview() {
  const { t } = useTranslation();
  return (
    <div className="space-y-1 rounded-md border px-3 py-2.5 font-sans">
      <p className="text-sm/5 font-semibold">{t('settings.appearance.interfaceFont.sampleTitle')}</p>
      <p className="text-xs/5 text-muted-foreground">{t('settings.appearance.interfaceFont.sampleBody')}</p>
    </div>
  );
}

export function MonospaceFontPreview() {
  const { t } = useTranslation();
  const { data: tokens } = useQuery({
    queryKey: ['typescript-preview', code],
    queryFn: async () => {
      const { highlightTypeScript } = await import('./highlight-typescript');
      return highlightTypeScript(code);
    },
    staleTime: Infinity,
    retry: false,
  });
  return (
    <CodeBlock
      className="
        border-border text-xs
        dark:bg-transparent
      "
    >
      <CodeBlockActions>
        <CodeBlockCopyButton
          value={code}
          labels={{
            copy: t('settings.appearance.monospaceFont.copy'),
            copied: t('settings.appearance.monospaceFont.copied'),
            failed: t('settings.appearance.monospaceFont.copyError'),
          }}
        />
      </CodeBlockActions>
      <CodeBlockContent
        aria-label="TypeScript"
        lineNumbers
        className="py-2.5 leading-5"
      >
        {sample.map((line, index) => (
          <CodeBlockLine key={line}>
            {tokens?.[index].map((token) => (
              <span
                key={token.offset}
                style={token.htmlStyle}
                className="
                  text-(--shiki-light)
                  dark:text-(--shiki-dark)
                "
              >
                {token.content}
              </span>
            )) ?? line}
          </CodeBlockLine>
        ))}
      </CodeBlockContent>
    </CodeBlock>
  );
}
