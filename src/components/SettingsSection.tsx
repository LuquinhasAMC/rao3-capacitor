import { cn } from '../lib/utils';

/**
 * Sessão de ajustes: o título pequeno fica na cor do divisor, com a linha
 * seguindo até a borda, e as opções da sessão moram dentro de um card.
 * Cada sessão é separada pelo próprio cabeçalho — não há divisor entre opções.
 */
export function SettingsSection({
  title,
  action,
  children,
  className,
  card = true,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** A prévia de leitura mostra o próprio molde, então dispensa o card. */
  card?: boolean;
}) {
  return (
    <section className={cn('pt-[5px]', className)}>
      <div className="flex items-center gap-2 pb-1.5 pt-[5px]">
        <h2 className="shrink-0 text-[12px] font-semibold text-muted-foreground">{title}</h2>
        <span className="h-px flex-1 bg-border" aria-hidden />
        {action}
      </div>
      {card ? <div className="rounded-2xl border bg-card px-4">{children}</div> : children}
    </section>
  );
}
