import { Button } from '@astryxdesign/core/Button';
import { FieldStatus } from '@astryxdesign/core/Field';
import { FormLayout } from '@astryxdesign/core/FormLayout';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import { HStack, StackItem, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ApiError } from '@foundry/client';
import { providerProtocol } from '@foundry/contracts';
import type { Provider } from '@foundry/contracts';
import * as stylex from '@stylexjs/stylex';
import { EyeIcon, EyeOffIcon, ImagePlusIcon, XIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { client, queryClient } from '../../../app/client';
import type { MessageKey } from '../../../app/i18n';
import { createModelDraft } from './model-draft';
import { Models } from './models';
import { validateProvider } from './validation';

const styles = stylex.create({
  icon: {
    'display': 'grid',
    'position': 'relative',
    ':not(:hover):not(:has(:focus-visible))': {
      '@media (hover: hover)': {
        '--remove-icon-opacity': 0,
        '--remove-icon-events': 'none',
      },
    },
  },
  picker: {
    height: 64,
  },
  preview: {
    width: 56,
    height: 56,
    objectFit: 'contain',
  },
  removePosition: {
    position: 'absolute',
    display: 'grid',
    opacity: 'var(--remove-icon-opacity, 1)',
    pointerEvents: 'var(--remove-icon-events, auto)',
    top: 0,
    right: 0,
    transform: 'translate(50%, -50%)',
  },
  removeIcon: {
    height: 'var(--spacing-4)',
    borderRadius: 'var(--radius-full)',
  },
  keyToggle: {
    order: 1,
  },
});

const protocols = {
  'openai-chat': ['OpenAI Chat Completions', 'https://api.openai.com/v1'],
  'openai-responses': ['OpenAI Responses', 'https://api.openai.com/v1'],
  'anthropic': ['Anthropic Messages', 'https://api.anthropic.com/v1'],
  'google': ['Google Gemini', 'https://generativelanguage.googleapis.com/v1beta'],
  'ollama': ['Ollama', 'http://localhost:11434'],
};

export function ProviderForm({ header, provider, onClose, isBusy, setIsBusy }: {
  header: ReactNode;
  provider?: Provider;
  onClose: () => void;
  isBusy: boolean;
  setIsBusy: (isBusy: boolean) => void;
}) {
  const { t } = useTranslation();
  const formId = useId();
  const [name, setName] = useState(provider?.name ?? '');
  const [protocol, setProtocol] = useState(provider?.protocol ?? 'openai-chat');
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? '');
  const [apiKey, setApiKey] = useState<string | null>('');
  const [isKeyVisible, setIsKeyVisible] = useState(false);
  const [website, setWebsite] = useState(provider?.website ?? '');
  const [description, setDescription] = useState(provider?.description ?? '');
  const [icon, setIcon] = useState(provider?.icon ?? null);
  const [models, setModels] = useState(() => provider?.models.map((model) => createModelDraft(model)) ?? []);
  const [activeModel, setActiveModel] = useState<string>();
  const iconErrorId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [iconError, setIconError] = useState<MessageKey>();
  const [saveError, setSaveError] = useState<MessageKey>();
  const [isPicking, setIsPicking] = useState(false);

  const connection = { protocol, baseUrl, apiKey: apiKey === '' ? undefined : apiKey };

  function validate() {
    return validateProvider({
      name,
      ...connection,
      enabled: provider?.enabled,
      icon,
      description,
      website,
    }, models);
  }

  const validation = attempt ? validate() : undefined;
  const iconMessage = validation?.invalid.has('icon') ? 'providers.iconError' : iconError;
  const nameStatus = validation?.invalid.has('name') ? status('providers.invalidName') : undefined;

  function status(key?: MessageKey) {
    return key ? { type: 'error' as const, message: t(key) } : undefined;
  }

  useEffect(() => {
    if (attempt) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [attempt]);

  async function pick() {
    setIconError(undefined);
    setIsBusy(true);
    setIsPicking(true);
    try {
      const selected = await client.providers.pickIcon(t('providers.icon'));
      if (selected.icon) {
        setIcon(selected.icon);
      }
    } catch (error_) {
      setIconError(error_ instanceof ApiError && error_.code === 'INVALID_ICON' ? 'providers.iconError' : 'providers.pickerError');
    } finally {
      setIsPicking(false);
      setIsBusy(false);
    }
  }

  async function save() {
    if (isBusy) {
      return;
    }
    setSaveError(undefined);
    const input = validation ?? validate();
    if (!input.data) {
      if (input.invalid.size === 1 && input.invalid.has('models')) {
        setActiveModel(input.modelErrors.values().next().value);
      }
      setAttempt((value) => value + 1);
      return;
    }
    setIsBusy(true);
    try {
      if (provider) {
        await client.providers.update(provider.id, input.data);
      } else {
        await client.providers.create(input.data);
      }
      void queryClient.invalidateQueries({ queryKey: ['providers', 'list'] });
      onClose();
    } catch (error_) {
      if (error_ instanceof ApiError && error_.code === 'REENTER_CREDENTIALS') {
        setSaveError('providers.reenter');
        setAttempt((value) => value + 1);
      } else if (error_ instanceof ApiError && error_.code === 'INVALID_ICON') {
        setIconError('providers.iconError');
      } else {
        setSaveError('providers.saveError');
      }
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <Layout
      header={header}
      footer={(
        <LayoutFooter>
          <VStack gap={2}>
            {saveError === 'providers.saveError' && <Text role="alert">{t(saveError)}</Text>}
            <HStack justify="end" gap={2}>
              <Button label={t('providers.cancel')} onClick={onClose} isDisabled={isBusy} />
              <Button
                label={t(provider ? 'providers.save' : 'providers.create')}
                variant="primary"
                type="submit"
                form={formId}
                isLoading={isBusy && !isPicking}
                isDisabled={isBusy}
              />
            </HStack>
          </VStack>
        </LayoutFooter>
      )}
    >
      <LayoutContent>
        <form
          id={formId}
          ref={formRef}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <FormLayout>
            <VStack align="start" gap={1} paddingBlockStart={3}>
              <div {...stylex.props(styles.icon)}>
                <Button
                  isIconOnly
                  size="lg"
                  xstyle={styles.picker}
                  label={t('providers.icon')}
                  tooltip={t('providers.icon')}
                  aria-describedby={iconMessage ? iconErrorId : undefined}
                  isLoading={isPicking}
                  isDisabled={isBusy}
                  icon={(
                    <StackItem as="span" size="static">
                      {icon ? <img {...stylex.props(styles.preview)} src={icon} alt="" /> : <ImagePlusIcon size={28} />}
                    </StackItem>
                  )}
                  onClick={() => void pick()}
                />
                {icon && (
                  <div {...stylex.props(styles.removePosition)}>
                    <Button
                      isIconOnly
                      size="sm"
                      variant="primary"
                      xstyle={styles.removeIcon}
                      label={t('providers.removeIcon')}
                      icon={<XIcon size={10} />}
                      isDisabled={isBusy}
                      onClick={() => {
                        setIcon(null);
                        setIconError(undefined);
                      }}
                    />
                  </div>
                )}
              </div>
              {iconMessage && <FieldStatus id={iconErrorId} type="error" variant="detached" message={t(iconMessage)} />}
            </VStack>
            <TextInput
              label={t('providers.name')}
              isRequired
              value={name}
              status={nameStatus}
              onChange={setName}
            />
            <Selector
              label={t('providers.protocol')}
              isRequired
              value={protocol}
              width="100%"
              options={providerProtocol.options.map((value) => ({ value, label: protocols[value][0] }))}
              onChange={(value) => setProtocol(providerProtocol.parse(value))}
            />
            <TextInput
              label={t('providers.baseUrl')}
              isRequired
              type="url"
              value={baseUrl}
              placeholder={protocols[protocol][1]}
              status={validation?.invalid.has('baseUrl')
                ? status('providers.invalidUrl')
                : status(saveError === 'providers.reenter' ? saveError : undefined)}
              onChange={(value) => {
                setBaseUrl(value);
                setSaveError(undefined);
              }}
            />
            <HStack align="end" gap={1}>
              <StackItem size="fill">
                <TextInput
                  label={t('providers.apiKey')}
                  value={apiKey ?? ''}
                  type={isKeyVisible ? 'text' : 'password'}
                  autoComplete="new-password"
                  autoCapitalize="none"
                  hasAutoCorrect={false}
                  hasSpellCheck={false}
                  controlStyle={{ readingFlow: 'flex-visual' }}
                  startIcon={(
                    <Button
                      type="button"
                      isIconOnly
                      size="sm"
                      variant="ghost"
                      xstyle={styles.keyToggle}
                      icon={isKeyVisible ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                      label={t(isKeyVisible ? 'providers.hideKey' : 'providers.showKey')}
                      isDisabled={!apiKey || isBusy}
                      onClick={() => setIsKeyVisible((visible) => !visible)}
                    />
                  )}
                  placeholder={apiKey !== null && provider?.hasApiKey ? t('providers.keep') : undefined}
                  status={validation?.invalid.has('apiKey') ? status('providers.invalidKey') : undefined}
                  onChange={(value) => {
                    setApiKey(value);
                    if (!value) {
                      setIsKeyVisible(false);
                    }
                    setSaveError(undefined);
                  }}
                />
              </StackItem>
              {apiKey !== null && provider?.hasApiKey && (
                <Button
                  isIconOnly
                  variant="ghost"
                  icon={<XIcon size={16} />}
                  label={t('providers.removeKey')}
                  onClick={() => {
                    setApiKey(null);
                    setIsKeyVisible(false);
                    setSaveError(undefined);
                  }}
                />
              )}
            </HStack>
            <TextInput
              label={t('providers.website')}
              type="url"
              value={website}
              status={validation?.invalid.has('website') ? status('providers.invalidWebsite') : undefined}
              onChange={setWebsite}
            />
            <TextArea label={t('providers.description')} rows={2} value={description} onChange={setDescription} />
            <Models
              connection={{ ...connection, providerId: provider?.id }}
              models={models}
              errors={validation?.modelErrors}
              onChange={setModels}
              active={activeModel}
              onActiveChange={setActiveModel}
              isDisabled={isBusy}
            />
          </FormLayout>
        </form>
      </LayoutContent>
    </Layout>
  );
}
