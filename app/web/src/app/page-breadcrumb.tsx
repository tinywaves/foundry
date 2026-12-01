import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';

interface PageBreadcrumbItem {
  label: string;
  to?: string;
}

export function PageBreadcrumb({ items }: { items: PageBreadcrumbItem[] }) {
  const { t } = useTranslation();

  return (
    <Breadcrumb aria-label={t('a11y.breadcrumb')} className="min-w-0">
      <BreadcrumbList
        className="flex-nowrap text-sm font-medium text-foreground"
      >
        {items.map((item, index) => (
          <Fragment key={item.to ?? item.label}>
            {index > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem className={item.to ? 'shrink-0' : 'min-w-0'}>
              {item.to
                ? (
                    <BreadcrumbLink
                      render={<Link to={item.to} />}
                      className="truncate"
                      title={item.label}
                    >
                      {item.label}
                    </BreadcrumbLink>
                  )
                : (
                    <BreadcrumbPage className="truncate font-medium" title={item.label}>
                      {item.label}
                    </BreadcrumbPage>
                  )}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
