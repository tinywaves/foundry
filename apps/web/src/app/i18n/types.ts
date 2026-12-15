import type { definitions, language } from '@foundry/contracts';
import type { en } from './locales/en';

export type Locale = Exclude<typeof definitions[typeof language]['choices'][number], 'system'>;

type Translated<T> = T extends string ? string : { [K in keyof T]: Translated<T[K]> };
export type Messages = Translated<typeof en>;

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
