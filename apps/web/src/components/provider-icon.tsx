import type { ProviderSummary } from '@foundry/contracts';
import { Avatar, AvatarFallback, AvatarImage } from '#components/ui/avatar';

const graphemes = new Intl.Segmenter();

function initials(name: string) {
  const words = name.match(/[\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]\S*/gu) ?? [name];
  const parts = words.length > 1 ? [words[0], words.at(-1)!] : words;
  return parts.map((part) => graphemes.segment(part).containing(0)?.segment).join('').toUpperCase();
}

export function ProviderIcon({ icon, name, size }: Pick<ProviderSummary, 'icon' | 'name'> & {
  size?: 'sm' | 'default';
}) {
  return (
    <Avatar
      size={size}
      aria-hidden="true"
      className="
        rounded-md
        after:rounded-md
        data-[size=sm]:size-4
      "
    >
      {icon && (
        <AvatarImage
          src={icon}
          alt=""
          className="
            rounded-md bg-background object-contain p-1
            group-data-[size=sm]/avatar:p-0.5
            dark:bg-foreground
          "
        />
      )}
      <AvatarFallback
        className="
          rounded-md text-xs font-medium
          group-data-[size=sm]/avatar:text-[9px]
        "
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
