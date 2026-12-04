// Texto da política de privacidade e janela para lê-lo (cadastro, aceite e Perfil).
import React from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { DATA_CONTROLLER, PRIVACY_CONTACT, PRIVACY_VERSION } from '../privacy';

const Item = ({ title, children }: { title: string; children?: any }) => (
  <div>
    <h4 className="text-[12px] font-black text-sky-300 uppercase tracking-widest mb-1">{title}</h4>
    <p className="text-sm text-slate-200 leading-relaxed">{children}</p>
  </div>
);

export const PrivacyText: React.FC = () => (
  <div className="space-y-4 text-left">
    <Item title="Quais dados guardamos">
      Nome, e-mail, data de nascimento, sexo, foto, clube, estado e país do perfil; respostas do diário (sono, humor,
      estresse, fadiga, dor e local da dor, cor da urina); respostas dos treinos (esforço, recuperação, minutos e pesos
      da academia); tempos, recordes, testes físicos, vídeos de técnica e táticas.
    </Item>
    <Item title="Para quê">
      Só para o acompanhamento esportivo: ajustar a carga de treino, prevenir sobrecarga e lesões e acompanhar a sua
      evolução. Nada é vendido, não tem propaganda e nada é público.
    </Item>
    <Item title="Quem vê">
      Você e os técnicos das equipes em que você entrou. Mais ninguém.
    </Item>
    <Item title="Onde ficam">
      No Supabase (banco de dados e vídeos, com acesso protegido por regras de segurança), no Cloudflare (onde o site
      fica hospedado) e no Gmail da equipe (só para enviar os e-mails de cadastro e de troca de senha).
    </Item>
    <Item title="Lembrete no celular (opcional)">
      Se você ativar o lembrete do diário, guardamos o endereço de notificação do seu aparelho, criado pelo navegador,
      só para avisar quando o diário de hoje ainda não foi preenchido. Desativar no Perfil apaga esse endereço.
    </Item>
    <Item title="Menores de 18 anos">
      O uso precisa da autorização do pai, da mãe ou do responsável.
    </Item>
    <Item title="Seus direitos">
      Ver os seus dados (estão no site), corrigir (aba Perfil) e apagar tudo (botão "Apagar minha conta", no Perfil:
      apaga na hora e não tem volta).
    </Item>
    {DATA_CONTROLLER && <Item title="Responsável pelos dados">{DATA_CONTROLLER}</Item>}
    <Item title="Contato">
      Dúvidas ou pedidos sobre os seus dados: <a className="text-sky-300 underline" href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a>
    </Item>
    <p className="text-[12px] text-slate-500">Versão {PRIVACY_VERSION}</p>
  </div>
);

export const PrivacyModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="fixed inset-0 z-[100] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-title"
      className="bg-surface border border-white/10 rounded-3xl w-full max-w-lg max-h-[85vh] overflow-y-auto p-6"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 id="privacy-title" className="text-lg font-black text-white uppercase italic flex items-center gap-2">
          <ShieldCheck size={20} className="text-sky-400" /> Privacidade
        </h3>
        <button type="button" onClick={onClose} aria-label="Fechar" className="p-2 text-slate-400 hover:text-white">
          <X size={20} />
        </button>
      </div>
      <PrivacyText />
    </div>
  </div>
);
