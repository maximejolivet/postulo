import { cn } from '@/lib/utils';

/** Initiales d'un nom : « Atelier Lumen SAS » → « AL ». Un seul mot → ses deux premières lettres. */
export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0];
  return letters.toUpperCase();
}

interface CompanyLogoProps {
  name: string;
  size?: 'xs' | 'sm' | 'lg';
  className?: string;
  /** URL du logo importé ; à défaut, les initiales du nom. */
  src?: string | null;
}

/** Logo carré d'une entreprise (initiales à défaut de logo importé). Décoratif : le nom est déjà affiché à côté. */
export function CompanyLogo({ name, size = 'sm', className, src }: CompanyLogoProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid aspect-square shrink-0 place-items-center overflow-hidden rounded-sm border border-border bg-card font-heading font-semibold text-foreground',
        size === 'lg' ? 'size-14 text-xl' : size === 'xs' ? 'size-6 text-[0.625rem]' : 'size-10 text-sm',
        className,
      )}
    >
      {src ? <img src={src} alt="" className="size-full object-contain" /> : <span className="bg-muted size-full grid place-items-center">{initialsOf(name)}</span>}
    </span>
  );
}
