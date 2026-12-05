// Perfil: instalar o site na tela inicial do celular.
import React, { useEffect, useState } from 'react';
import { Smartphone, CheckCircle2, Download } from 'lucide-react';
import { canPromptInstall, isInstalled, isIos, onInstallChange, promptInstall } from '../pwa';

const InstallApp: React.FC = () => {
  const [, refresh] = useState(0);
  useEffect(() => onInstallChange(() => refresh((n) => n + 1)), []);

  const installed = isInstalled();
  const ios = isIos();
  const canPrompt = canPromptInstall();

  return (
    <div className="bg-surface border border-white/5 rounded-3xl p-6 md:p-8 space-y-4">
      <h3 className="text-sm font-black text-white uppercase italic tracking-widest flex items-center">
        <Smartphone size={18} className="mr-2 text-sky-400" /> App no celular
      </h3>

      {installed ? (
        <p className="text-sm text-emerald-400 flex items-center gap-2">
          <CheckCircle2 size={16} /> Você já está usando o Swim Performance instalado na tela inicial.
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-300">
            Instale o Swim Performance na tela inicial: ele abre em tela cheia, como um aplicativo, e fica a um toque
            de distância para preencher o diário.
          </p>
          {ios ? (
            <ol className="text-sm text-slate-300 list-decimal pl-5 space-y-1">
              <li>Abra este site no <strong className="text-white">Safari</strong>.</li>
              <li>Toque em <strong className="text-white">Compartilhar</strong> (o quadrado com a seta para cima).</li>
              <li>Toque em <strong className="text-white">Adicionar à Tela de Início</strong> e depois em <strong className="text-white">Adicionar</strong>.</li>
            </ol>
          ) : canPrompt ? (
            <button
              type="button"
              onClick={() => { promptInstall(); }}
              className="px-4 py-3 rounded-xl bg-sky-500 text-white text-[12px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-sky-400"
            >
              <Download size={16} /> Instalar na tela inicial
            </button>
          ) : (
            <p className="text-sm text-slate-300">
              No Chrome: toque no menu <strong className="text-white">⋮</strong> (canto de cima) e depois em{' '}
              <strong className="text-white">Instalar app</strong> ou <strong className="text-white">Adicionar à tela inicial</strong>.
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default InstallApp;
