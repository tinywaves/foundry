import type { ProviderSummary } from '@foundry/contracts';
import { Avatar, AvatarFallback, AvatarImage } from '#components/ui/avatar';

const graphemes = new Intl.Segmenter();

function initials(name: string) {
  const words = name.match(/[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]\S*/gu) ?? [name];
  const parts = words.length > 1 ? [words[0], words.at(-1)!] : words;
  return parts.map((part) => graphemes.segment(part).containing(0)?.segment).join('').toUpperCase();
}

export function ProviderIcon({ icon, name }: Pick<ProviderSummary, 'icon' | 'name'>) {
  return (
    <Avatar
      aria-hidden="true"
      className="
        size-9 rounded-lg
        after:rounded-lg
      "
    >
      {icon && (
        <AvatarImage
          src={icon}
          alt=""
          className="
            rounded-lg bg-background object-contain p-1
            dark:bg-foreground
          "
        />
      )}
      <AvatarFallback className="rounded-lg text-xs font-medium">{initials(name)}</AvatarFallback>
    </Avatar>
  );
}
