# Swim Performance

**English summary:** Web app for a swimming team, installable on the phone. Athletes log their daily well-being (sleep, mood, fatigue, soreness, hydration), get a push reminder when they forget, answer each training session with effort (RPE) and duration, and compare their times with official qualifying standards. Coaches create teams with invite codes, plan workouts, and follow each athlete's training load, readiness and results. Built with React, TypeScript, Vite and Supabase (authentication, database with row-level security, storage, Edge Functions and scheduled jobs), tested with Vitest and hosted on Cloudflare.

Aplicativo web para equipes de natação: o atleta registra como está no dia a dia, responde cada treino com o esforço e o tempo que treinou e acompanha seus tempos em relação aos índices oficiais. O técnico monta a equipe, planeja os treinos e acompanha a carga, a prontidão e os resultados de cada atleta. Funciona no computador e no celular, e pode ser instalado na tela inicial como um aplicativo.

**Acesse online:** [elite.swimperformance.workers.dev](https://elite.swimperformance.workers.dev)

![Diário de bem-estar do atleta](imagens/01_diario_bem_estar.jpg)

## Sobre o projeto

O projeto nasceu da nossa própria equipe de natação. A ideia é juntar, num lugar só, o que hoje fica espalhado entre caderno, planilha e mensagem: o técnico acompanha o esforço, o descanso e a recuperação de cada atleta, e o atleta enxerga os próprios tempos, recordes e quanto falta para os índices das competições.

A primeira versão foi gerada no Google AI Studio. Depois de uma análise completa de código, segurança e regras do esporte, reconstruímos a base: login com o Supabase Auth, banco de dados com tabelas próprias e regras de acesso por usuário, remoção de dados pessoais e senhas do código, testes automatizados dos cálculos e um repositório limpo.

## Funcionalidades

**Conta e privacidade**

- Cadastro com confirmação por e-mail e opção **"Esqueci minha senha"**. Os e-mails estão em português.
- Cadastro de **técnico só com o código de técnico** da equipe (o código fica guardado no banco, não no código do site). Atletas se cadastram livremente e entram na equipe pelo código de convite.
- Política de privacidade com aceite obrigatório no cadastro (pensando na LGPD) e botão **"Apagar minha conta"**, que apaga a conta e todos os dados na hora.

**Para o atleta**

- **Diário de bem-estar:** horário de dormir e acordar (calcula as horas de sono), qualidade do sono, humor, estresse, fadiga, dor muscular e cor da urina (8 tons), em escalas de toque com a explicação de cada nota. Um envio por dia.
- **Lembrete do diário:** aviso dentro do site e, se o atleta ativar, **notificação no celular às 7h e às 12h**, só quando o diário do dia ainda não foi preenchido.
- **Treino:** vê os treinos que o técnico prescreveu para o dia e responde cada um: se fez ou não (com o motivo), minutos reais, PSE (esforço) e PSR (recuperação). Na musculação, também o peso de cada exercício (o campo já vem com o peso da última vez).
- **Painel:** contagem regressiva para as próximas competições e um resumo automático (diário de hoje, prontidão, último treino e carga dos últimos 7 dias).
- **Minha evolução:** gráficos de prontidão, carga por semana, pesos da academia e tempos, com períodos de 2 a 12 semanas.
- **Tempos e recordes:** tempos por prova e piscina (25 m e 50 m) e quadro de melhores marcas com as bandeiras dos índices paulista (FAP) e brasileiro (CBDA) e dos Troféus Maria Lenk e José Finkel alcançados.
- **Simulador de metas e radar de índices:** digita um tempo e vê quanto falta para cada índice da sua categoria (temporada 2026).
- **Competições e tática:** vê as competições da equipe e monta estratégias de prova com parciais, que pode compartilhar com o técnico.
- **Vídeo Lab, mural e biblioteca:** assiste às análises de vídeo feitas pelo técnico, lê os avisos e acessa os materiais da equipe.
- **Perfil:** dados pessoais, categoria calculada pela data de nascimento (muda sozinha na virada do ano), entrada em equipes por código de convite, instalação do app e lembrete no celular. Quem ainda não informou a data de nascimento vê um aviso para completar o perfil.

**Para o técnico**

- **Equipes:** cria equipes com código de convite, organiza os atletas em grupos (cada atleta fica em um grupo só por equipe) e corrige a categoria de um atleta quando preciso.
- **Planejamento de treinos:** natação, musculação, preparação física e preventivo, com duração e PSE prevista, para a equipe, um grupo ou um atleta, em um dia ou repetindo na semana, com ajuste individual.
- **Painel com alertas do dia:** prontidão abaixo do normal do próprio atleta, dor alta, diário não preenchido até 1 hora antes do treino da água e carga subindo rápido. Os dados se atualizam sozinhos a cada 2 minutos e ao voltar para a aba.
- **Monitoramento:** carga prevista × realizada (carga = PSE × minutos), separando água e seco, e carga semanal de cada atleta: aguda × crônica (ACWR), monotonia, strain e metragem.
- **Atletas:** a mesma tela "Minha evolução" de cada atleta da equipe.
- **Pesos da academia:** peso de cada atleta por exercício, se subiu ou baixou e a evolução.
- **Competições e resultados:** cadastro de competições com prioridade (A, B e C) e lançamento dos tempos.
- **Vídeo Lab:** envia vídeos (até 50 MB) para a pasta privada do atleta e faz marcações sobre a imagem.
- **Avaliações físicas, mural de avisos e biblioteca de materiais.**

## Tecnologias usadas

- [React 19](https://react.dev/) com [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) para rodar e gerar o site
- [Tailwind CSS](https://tailwindcss.com/) para o visual
- [Recharts](https://recharts.org/) para os gráficos e [Lucide](https://lucide.dev/) para os ícones
- [Supabase](https://supabase.com/): login (Auth), banco PostgreSQL com regras de acesso por usuário (RLS), armazenamento dos vídeos (Storage), Edge Function e agendamento (pg_cron) para o lembrete
- PWA (manifest + service worker) e Web Push para instalar no celular e receber notificações
- [Vitest](https://vitest.dev/) para os testes automatizados
- [Cloudflare Workers](https://workers.cloudflare.com/) para publicar o site (cada `git push` publica sozinho)
- Primeira versão gerada com o [Google AI Studio](https://aistudio.google.com/)

## Como rodar

Você precisa ter o [Node.js](https://nodejs.org/) instalado (versão 20 ou mais nova). Os comandos abaixo são para o terminal do Windows (PowerShell) ou o terminal do VS Code.

1. Baixe o projeto (botão **Code > Download ZIP** aqui no GitHub) e extraia a pasta, ou clone com o Git.
2. Abra o terminal **dentro da pasta do projeto** (a pasta onde está o `package.json`).
3. Instale as dependências:

```
npm install
```

4. Inicie o site:

```
npm run dev
```

5. Abra no navegador o endereço mostrado no terminal (normalmente `http://localhost:3000`).

O site já vem ligado ao banco de dados da equipe. A chave que aparece no código é a chave pública do Supabase: ela só permite o que as regras de acesso (RLS) liberam para cada usuário logado. A instalação no celular e o lembrete por notificação só funcionam no site publicado, não no `npm run dev`.

Para gerar a versão de publicação:

```
npm run build
```

### Usar um banco próprio

1. Crie um projeto no Supabase e rode no **SQL Editor** os arquivos da pasta `supabase/` nesta ordem: `schema.sql` e depois `002` a `011`, `013` e `014` (o `012` fica para o passo 3).
2. Troque o endereço e a chave pública em `src/supabaseSync.ts`.
3. Para o lembrete no celular: gere as chaves com `npx web-push generate-vapid-keys`, coloque a pública em `src/push.ts`, cadastre `VAPID_PUBLIC_KEY` e `VAPID_PRIVATE_KEY` em **Edge Functions > Secrets**, publique `supabase/functions/lembrete-diario/index.ts` com o nome `lembrete-diario` (com "Verify JWT" desligado) e, por último, rode o `012_agendar_lembrete.sql`.
4. Código de técnico: o `014` cria um código aleatório e mostra no resultado. Para ver de novo, rode no SQL Editor `select decrypted_secret from vault.decrypted_secrets where name = 'codigo_tecnico';`. O fim do arquivo `014` mostra como trocar o código. Não coloque o código no GitHub.

## Testes

Os cálculos têm testes automatizados com o Vitest:

```
npm test
```

São 73 testes em 6 arquivos, cobrindo a nota de prontidão e o "normal" do atleta, a carga semanal (ACWR, monotonia e strain), a categoria pela data de nascimento, os gráficos de evolução, as regras de índice por categoria e a repetição dos treinos na semana.

Também foram feitos testes manuais com uma conta de técnico e uma de atleta abertas ao mesmo tempo (cadastro, convite, treino, diário, tempos, vídeos), e as regras de acesso do banco foram testadas num PostgreSQL local com usuários simulados (um atleta não lê os dados de outro; o lembrete só vai para quem ainda não preencheu o diário).

## Prints

As telas foram capturadas com contas de teste.

**Painel do atleta**

![Painel do atleta](imagens/02_painel_atleta.jpg)

**Treino do dia**

![Treino do dia do atleta](imagens/03_treino_atleta.jpg)

**Recordes com os índices alcançados**

![Quadro de recordes](imagens/04_recordes_indices.jpg)

**Simulador de metas**

![Simulador de metas](imagens/05_simulador.jpg)

**Painel do técnico**

![Painel do técnico](imagens/06_painel_tecnico.jpg)

**Planejamento de treinos do técnico**

![Treinos do técnico](imagens/07_treino_tecnico.jpg)

**Monitoramento da carga**

![Monitoramento](imagens/08_monitoramento.jpg)

**No celular**

![Diário e painel no celular](imagens/09_celular.jpg)

## Estrutura do projeto

```
swimperformance/
├── index.html            # página principal
├── src/
│   ├── index.tsx         # ponto de entrada do React
│   ├── App.tsx           # navegação, login e carregamento dos dados
│   ├── auth.ts           # cadastro, entrada, perfil e apagar conta
│   ├── supabaseSync.ts   # conexão com o banco de dados
│   ├── privacy.ts        # versão e contato da política de privacidade
│   ├── pwa.ts            # instalação na tela inicial
│   ├── push.ts           # lembrete do diário por notificação
│   ├── components/       # uma tela por arquivo (Diário, Treino, Tempos...)
│   ├── data/             # leitura e gravação de cada tabela do banco
│   └── utils/            # cálculos (prontidão, carga, categoria, índices) e seus testes
├── supabase/             # scripts SQL na ordem de execução + Edge Function
├── services/             # leitura de vídeos antigos guardados no aparelho
├── constants/            # tabelas de índices CBDA e FAP
├── constants.ts          # listas fixas (grupos, categorias, provas)
├── types.ts              # formatos dos dados
├── public/               # ícones, manifest e service worker
├── imagens/              # prints usados neste README
└── package.json          # dependências e comandos
```

## Limitações

- Os índices são da temporada 2026 e precisam ser atualizados a cada regulamento.
- Os e-mails (confirmação de cadastro e troca de senha) saem de uma conta Gmail do projeto: limite de 30 e-mails por hora no Supabase e 500 por dia no Gmail, suficiente para uma equipe. Para várias equipes, o ideal é um domínio próprio com um serviço de envio.
- No iPhone, a notificação só funciona com o site instalado na tela inicial (iOS 16.4 ou mais novo).
- O chat da equipe foi retirado nesta versão e deve voltar no futuro.

## Próximos passos

- [x] Login com Supabase Auth, regras de acesso por usuário (RLS) e repositório limpo
- [x] Carga de treino com a duração real (PSE × minutos) e carga semanal (ACWR)
- [x] Prontidão comparada ao normal do próprio atleta e alertas para o técnico
- [x] Categoria pela data de nascimento e índices da temporada 2026
- [x] Gráficos de evolução e explicação de cada escala
- [x] Privacidade (LGPD) e apagar conta
- [x] Testes automatizados dos cálculos
- [x] Instalável no celular e lembrete do diário por notificação
- [x] Cadastro de técnico com código, um grupo por atleta e nova identidade visual (nome e logo Swim Performance)
- [ ] Técnico poder liberar a correção de um diário enviado com erro
- [ ] Domínio próprio
- [ ] Índices da temporada 2027

## Autores

- **Matheus Juliato** — criador do projeto ([GitHub](https://github.com/matheusjuliatomassuia-ship-it))
- **Lucas Barreiros Reis** — [GitHub](https://github.com/lucasbreis007) · [LinkedIn](https://www.linkedin.com/in/lucas-barreiros-reis-33a182374)
