import type { ReactNode } from 'react';
import { cx } from './pecas';

/** Recolhível com título e resumo. O navegador cuida do teclado e do leitor de tela. */
export function Dobra({ titulo, resumo, aberta, aoMudar, children, id, className }: { titulo: ReactNode; resumo?: ReactNode; aberta?: boolean; aoMudar?: (aberta: boolean) => void; children: ReactNode; id?: string; className?: string }) {
  return (
    <details id={id} open={aberta} className={cx('group', className)} onToggle={(e) => aoMudar?.(e.currentTarget.open)}>
      <summary className="py-2 leading-snug font-bold"><span className="min-w-0 flex-1">{titulo}</span>{resumo != null && <span className="ml-auto text-right text-sm font-medium text-apoio">{resumo}</span>}</summary>
      <div className="pb-3">{children}</div>
    </details>
  );
}
