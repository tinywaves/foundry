import { Field as FieldPrimitive } from '@base-ui/react/field';
import { ApiError } from '@foundry/client';
import { providerProtocol } from '@foundry/contracts';
import type { ProviderDetail } from '@foundry/contracts';
import Loading02Icon from '@hugeicons/core-free-icons/Loading02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { PasswordInput } from '#components/password-input/index';
import { Button } from '#components/ui/button';
import { DialogFooter } from '#components/ui/dialog';
import { Field } from '#components/ui/field';
import { Input } from '#components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#components/ui/select';
import { Textarea } from '#components/ui/textarea';
import { client, queryClient } from '#app/data/client';
import type { MessageKey } from '#app/i18n';
import { providerList } from '#app/data/provider-list';
import { useNotifications } from '../../../notifications/use-notifications';
import { protocols } from '../protocols';
import { IconPicker } from './icon-picker';
import { createModelDraft } from './model-draft';
import { Models } from './models';
import { validateProvider } from './validation';

const protocolOptions = providerProtocol.options.map((value) => ({
  value,
  label: protocols[value].label,
}));

export function ProviderForm({ nameRef, provider, onClose, busy, setBusy }: {
  nameRef: Ref<HTMLInputElement>;
  provider?: ProviderDetail;
  onClose: () => void;
  busy?: 'icon' | 'save';
  setBusy: (busy?: 'icon' | 'save') => void;
}) {
  const { t } = useTranslation();
  const notifications = useNotifications();
  const isBusy = busy !== undefined;
  const [name, setName] = useState(provider?.name ?? '');
  const [protocol, setProtocol] = useState(provider?.protocol ?? 'openai-chat');
  const [baseUrl, setBaseUrl] = useState(provider?.baseUrl ?? '');
  const [apiKey, setApiKey] = useState<string | null>();
  const [website, setWebsite] = useState(provider?.website ?? '');
  const [description, setDescription] = useState(provider?.description ?? '');
  const [icon, setIcon] = useState(provider?.icon ?? null);
  const [models, setModels] = useState(
    () => provider?.models.map((model) => createModelDraft(model)) ?? [],
  );
  const [activeModel, setActiveModel] = useState<string>();
  const iconErrorId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [iconError, setIconError] = useState<MessageKey>();
  const [requiresNewKey, setRequiresNewKey] = useState(false);

  const displayedKey = apiKey === undefined ? provider?.apiKey : apiKey;
  const connection = { protocol, baseUrl, apiKey };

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

  useEffect(() => {
    if (attempt) {
      formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [attempt]);

  async function save() {
    if (isBusy) {
      return;
    }
    setRequiresNewKey(false);
    const input = validation ?? validate();
    if (!input.data) {
      if (input.invalid.size === 1 && input.invalid.has('models')) {
        setActiveModel(input.modelErrors.values().next().value);
      }
      setAttempt((value) => value + 1);
      return;
    }
    setBusy('save');
    try {
      if (provider) {
        await client.providers.update(provider.id, input.data, provider.updatedAt);
      } else {
        await client.providers.create(input.data);
      }
      void queryClient.invalidateQueries({ queryKey: providerList.queryKey });
      notifications.inApp({
        body: t(provider ? 'providers.saved' : 'providers.added'),
        id: 'provider-save',
      });
      onClose();
    } catch (error_) {
      if (error_ instanceof ApiError && error_.code === 'REENTER_CREDENTIALS') {
        setRequiresNewKey(true);
        setAttempt((value) => value + 1);
      } else if (error_ instanceof ApiError && error_.code === 'INVALID_ICON') {
        setIconError('providers.iconError');
      } else if (provider && error_ instanceof ApiError && error_.code === 'PROVIDER_IN_USE') {
        void queryClient.invalidateQueries({ queryKey: providerList.queryKey });
        void queryClient.invalidateQueries({ queryKey: ['providers', provider.id], exact: true });
        notifications.inApp({ type: 'error', body: t('providers.inUse') });
      } else {
        notifications.inApp({
          type: 'error',
          body: t(
            error_ instanceof ApiError && error_.code === 'PROVIDER_CHANGED'
              ? 'sources.providerChanged'
              : 'providers.saveError',
          ),
          id: 'provider-save',
        });
      }
    } finally {
      setBusy();
    }
  }

  return (
    <form
      ref={formRef}
      noValidate
      className="flex min-h-0 min-w-0 flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="-m-3 flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
        <IconPicker
          icon={icon}
          onChange={setIcon}
          disabled={isBusy}
          onReadingChange={(isReading) => setBusy(isReading ? 'icon' : undefined)}
          errorId={iconMessage ? iconErrorId : undefined}
          onError={setIconError}
        />
        {iconMessage && (
          <p
            role="alert"
            id={iconErrorId}
            className="text-destructive"
          >
            {t(iconMessage)}
          </p>
        )}
        <Field
          label={t('providers.name')}
          required
          error={validation?.invalid.has('name') ? t('providers.invalidName') : undefined}
        >
          <Input
            ref={nameRef}
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Field label={t('providers.protocol')} required>
          <Select
            items={protocolOptions}
            required
            value={protocol}
            onValueChange={(value) => {
              if (value) {
                setProtocol(value);
              }
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {protocolOptions.map(({ value, label }) => (
                  <SelectItem
                    key={value}
                    value={value}
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field
          label={t('providers.baseUrl')}
          required
          error={
            validation?.invalid.has('baseUrl')
              ? t('providers.invalidUrl')
              : (requiresNewKey ? t('providers.reenter') : undefined)
          }
        >
          <Input
            required
            type="url"
            value={baseUrl}
            placeholder={protocols[protocol].placeholder}
            onChange={(event) => {
              setBaseUrl(event.target.value);
              setRequiresNewKey(false);
            }}
          />
        </Field>
        <Field
          label={t('providers.apiKey')}
          error={validation?.invalid.has('apiKey') ? t('providers.invalidKey') : undefined}
        >
          <PasswordInput
            value={displayedKey ?? ''}
            disabled={isBusy}
            showLabel={t('providers.showKey')}
            hideLabel={t('providers.hideKey')}
            onChange={(event) => {
              setApiKey(event.target.value || (provider?.hasApiKey ? null : undefined));
              setRequiresNewKey(false);
            }}
          />
        </Field>
        <Field
          label={t('providers.website')}
          error={validation?.invalid.has('website') ? t('providers.invalidWebsite') : undefined}
        >
          <Input type="url" value={website} onChange={(event) => setWebsite(event.target.value)} />
        </Field>
        <Field label={t('providers.description')}>
          <FieldPrimitive.Control
            render={<Textarea rows={2} />}
            value={description}
            onValueChange={setDescription}
          />
        </Field>
        <Models
          connection={{ ...connection, providerId: provider?.id }}
          models={models}
          errors={validation?.modelErrors}
          onChange={setModels}
          active={activeModel}
          onActiveChange={setActiveModel}
          isDisabled={isBusy}
        />
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isBusy}
        >
          {t('providers.cancel')}
        </Button>
        <Button type="submit" disabled={isBusy} aria-busy={busy === 'save'}>
          {busy === 'save' && (
            <HugeiconsIcon
              icon={Loading02Icon}
              className="animate-spin"
              aria-hidden="true"
            />
          )}
          <span>{t(provider ? 'providers.save' : 'providers.create')}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
