import { registrarErro } from '@tatame/nucleo/armazenamento.js';
import { Component, type ReactNode } from 'react';
import { Botao, cx } from '../pecas/pecas';

/** Largura e margens de uma tela comum. O palco de Hoje e do quiz usa a largura toda e dispensa isto. */
export const Tela = ({ children, estreita, className }: { children: ReactNode; estreita?: boolean; className?: string }) => (
  <div className={cx('mx-auto w-full px-[var(--margem)] pt-5 lg:pt-8', estreita ? 'max-w-[calc(760px+2*var(--margem))]' : 'max-w-[calc(var(--largura)+2*var(--margem))]', className)}>{children}</div>
);

/** Uma tela que quebra não derruba o app: o erro vai para o relatório e a pessoa pode tentar de novo. */
export class Protecao extends Component<{ children: ReactNode; chave: string }, { erro: Error | null }> {
  state = { erro: null as Error | null };
  static getDerivedStateFromError = (erro: Error) => ({ erro });
  componentDidCatch(e: Error) { registrarErro(e, 'tela'); }
  componentDidUpdate(antes: { chave: string }) { if (antes.chave !== this.props.chave && this.state.erro) this.setState({ erro: null }); }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <Tela estreita>
        <h2 className="titulo-tela">Esta tela não abriu</h2>
        <p>Seu progresso está guardado. Confira a internet e tente de novo; se continuar, copie o relatório em Progresso, Ajustes.</p>
        <div className="flex gap-2"><Botao onClick={() => location.reload()}>Tentar de novo</Botao><a className="botao discreto" href="#/hoje">Ir para Hoje</a></div>
      </Tela>
    );
  }
}
