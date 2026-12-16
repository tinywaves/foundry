import { Layout, LayoutContent, LayoutHeader } from '@astryxdesign/core/Layout';
import { HStack, StackItem } from '@astryxdesign/core/Stack';
import type { ReactNode } from 'react';

type PageLayoutProps = {
  children: ReactNode;
  toolbar?: {
    left?: ReactNode;
    right?: ReactNode;
  };
};

export function PageLayout({ children, toolbar }: PageLayoutProps) {
  return (
    <Layout
      header={toolbar && (
        <LayoutHeader padding={0}>
          <HStack className="page-toolbar" height="var(--titlebar-height)" vAlign="center" paddingInline={4}>
            <StackItem size="fill">{toolbar.left}</StackItem>
            {toolbar.right}
          </HStack>
        </LayoutHeader>
      )}
    >
      <LayoutContent className={toolbar ? undefined : 'page-without-toolbar'} padding={4}>
        {children}
      </LayoutContent>
    </Layout>
  );
}
