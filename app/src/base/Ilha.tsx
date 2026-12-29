import { useEffect, useRef } from 'react';

/**
 * Pedaço de tela desenhado direto no DOM (player do YouTube, boneco 3D e telas ainda não portadas).
 * `montar` recebe um elemento vazio e pode devolver a função que desliga tudo.
 */
export function Ilha({ montar, chave = '', className, ...p }: { montar: (el: HTMLDivElement) => void | (() => void) | Promise<void>; chave?: string | number; className?: string } & Record<string, unknown>) {
  const ref = useRef<HTMLDivElement>(null);
  const fn = useRef(montar);
  fn.current = montar;
  useEffect(() => {
    // Cada montagem ganha um elemento só dela: o que sobrar da anterior não alcança a nova.
    const casa = document.createElement('div');
    ref.current!.replaceChildren(casa);
    const desligar = fn.current(casa);
    return () => { if (typeof desligar === 'function') desligar(); casa.remove(); };
  }, [chave]);
  return <div ref={ref} className={className} {...p} />;
}
