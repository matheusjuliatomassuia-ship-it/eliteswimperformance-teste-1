# Swim Performance

**English summary:** Web app for a swimming team. Athletes log their daily well-being (sleep, mood, fatigue, soreness, hydration), answer each training session with effort (RPE) and duration, and compare their times with official qualifying standards. Coaches create teams with invite codes, plan workouts, and follow each athlete's training load, readiness and results. Built with React, TypeScript, Vite and Supabase (authentication, database with row-level security and video storage).

Aplicativo web para equipes de natação: o atleta registra como está no dia a dia, responde cada treino com o esforço e o tempo que treinou e acompanha seus tempos em relação aos índices oficiais. O técnico monta a equipe, planeja os treinos e acompanha a carga, a prontidão e os resultados de cada atleta.

**Acesse online:** [eliteswimperformance.netlify.app](https://eliteswimperformance.netlify.app)

> **Em desenvolvimento.** O login e o banco de dados já funcionam. O site ainda está em fase de testes com a equipe, e os prints abaixo são da versão anterior (serão atualizados).

## Sobre o projeto

O projeto nasceu da nossa própria equipe de natação. A ideia é juntar, num lugar só, o que hoje fica espalhado entre caderno, planilha e mensagem: o técnico acompanha o esforço, o descanso e a recuperação de cada atleta, e o atleta enxerga os próprios tempos, recordes e quanto falta para os índices das competições.

A primeira versão foi gerada no Google AI Studio. Depois de uma análise completa de código, segurança e regras do esporte, reconstruímos a base: login com o Supabase Auth, banco de dados com tabelas próprias e regras de acesso por usuário, remoção de dados pessoais e senhas do código e um repositório limpo.

## Funcionalidades

**Conta**

- Cadastro com confirmação por e-mail e opção **"Esqueci minha senha"**, com link para criar uma senha nova. Os e-mails estão em português.

**Para o atleta**

- **Diário de bem-estar:** horário de dormir e acordar (calcula as horas de sono), qualidade do sono, humor, estresse, fadiga, dor muscular e cor da urina, em escalas de toque. Um envio por dia.
- **Treino:** vê os treinos que o técnico prescreveu para o dia e responde cada um: se fez ou não (com o motivo), minutos reais, PSE (esforço) e PSR (recuperação). Na musculação, também o peso de cada exercício (o campo já vem com o peso da última vez).
- **Painel:** contagem regressiva para as próximas competições e um resumo automático (diário de hoje, prontidão, último treino e carga dos últimos 7 dias).
- **Tempos e recordes:** tempos por prova e piscina (25 m e 50 m), gráfico de evolução e quadro de melhores marcas com as bandeiras dos índices paulista (FAP) e brasileiro (CBDA) alcançados.
- **Simulador de metas e radar de índices:** digita um tempo e vê quanto falta para cada índice da sua categoria.
- **Competições e tática:** vê as competições da equipe e monta estratégias de prova com parciais, que pode compartilhar com o técnico.
- **Vídeo Lab, mural e biblioteca:** assiste às análises de vídeo feitas pelo técnico, lê os avisos e acessa os materiais da equipe.
- **Perfil:** dados pessoais, categoria calculada pela data de nascimento (muda sozinha na virada do ano) e entrada em equipes por código de convite.

**Para o técnico**

- **Equipes:** cria equipes com código de convite, organiza os atletas em turmas e corrige a categoria de um atleta quando preciso.
- **Planejamento de treinos:** natação, musculação, preparação física e preventivo, com duração e PSE prevista, para a equipe, uma turma ou um atleta, em um dia ou repetindo na semana.
- **Pesos da academia:** vê o peso de cada atleta por exercício, se subiu ou baixou e a evolução ao longo do tempo.
- **Painel e monitoramento:** prontidão de cada atleta comparada ao normal dele, alertas do dia (prontidão abaixo do normal, dor alta, diário não preenchido até 1 hora antes do treino da água), último treino, gráfico de carga prevista × realizada (carga = PSE × minutos), separando água e seco, e carga semanal de cada atleta: aguda × crônica (ACWR), monotonia, strain e metragem.
- **Competições e resultados:** cadastro de competições com prioridade (A, B e C) e lançamento dos tempos.
- **Vídeo Lab:** envia vídeos (até 50 MB) para a pasta privada do atleta e faz marcações sobre a imagem.
- **Avaliações físicas, mural de avisos e biblioteca de materiais.**

## Tecnologias usadas

- [React 19](https://react.dev/) com [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) para rodar e gerar o site
- [Tailwind CSS](https://tailwindcss.com/) para o visual
- [Recharts](https://recharts.org/) para os gráficos
- [Lucide](https://lucide.dev/) para os ícones
- [Supabase](https://supabase.com/): login (Auth), banco de dados PostgreSQL com regras de acesso por usuário (RLS) e armazenamento dos vídeos (Storage)
- [Netlify](https://www.netlify.com/) para publicar o site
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

O site já vem ligado ao banco de dados da equipe. A chave que aparece no código é a chave pública do Supabase: ela só permite o que as regras de acesso (RLS) liberam para cada usuário logado.

Para usar um banco próprio, crie um projeto no Supabase, rode no **SQL Editor** os arquivos da pasta `supabase/` nesta ordem (`schema.sql`, `002`, `003`, `004`, `005`, `006`, `007`, `008`, `009`) e troque o endereço e a chave pública em `src/supabaseSync.ts`.

Para gerar a versão de publicação (a mesma que vai para o Netlify):

```
npm run build
```

## Testes

O projeto ainda não tem testes automatizados. Os testes foram manuais, com uma conta de técnico e uma de atleta abertas ao mesmo tempo:

- Cadastro, entrada e saída como atleta e como técnico; cada perfil vê só as próprias telas.
- Entrada na equipe pelo código de convite e organização em turmas.
- Treino prescrito pelo técnico aparece para o atleta no dia certo; a resposta (PSE × minutos) entra na carga do painel e do monitoramento.
- Diário: as horas de sono são calculadas a partir dos horários de dormir e acordar, e só é possível um envio por dia.
- Tempos: com 00:56.40 nos 100 m livre (Juvenil 2, inverno), aparece o índice paulista alcançado e quanto falta para o brasileiro.
- Vídeo Lab: o vídeo enviado pelo técnico abre para o atleta, que não consegue enviar nem apagar.
- Banco de dados: as regras de acesso foram testadas com usuários simulados (um atleta não lê os dados de outro).

Testes automatizados dos cálculos (índices, prontidão e carga) estão nos próximos passos.

## Prints

As telas abaixo são da versão anterior e foram capturadas com contas fictícias. Serão substituídas pelas telas novas.

**Tela de entrada**

![Tela de entrada](imagens/01_tela_de_login.png)

**Diário de bem-estar do atleta**

![Diário de bem-estar](imagens/02_diario_bem_estar.jpg)

**Simulador de metas**

![Simulador de metas](imagens/03_simulador_de_indices.jpg)

**Radar de índices oficiais**

![Radar de índices](imagens/04_radar_de_indices.jpg)

**Estruturador de treino do técnico**

![Estruturador de treino](imagens/05_estruturador_de_treino.jpg)

## Estrutura do projeto

```
swim-performance/
├── index.html            # página principal
├── src/
│   ├── index.tsx         # ponto de entrada do React
│   ├── App.tsx           # navegação, login e carregamento dos dados
│   ├── auth.ts           # cadastro, entrada e perfil (Supabase Auth)
│   ├── supabaseSync.ts   # conexão com o banco de dados
│   ├── components/       # uma tela por arquivo (Diário, Treino, Tempos...)
│   ├── data/             # leitura e gravação de cada tabela do banco
│   └── utils/            # funções de apoio (máscara de tempo, índices)
├── supabase/             # scripts SQL do banco, na ordem de execução
├── services/             # leitura de vídeos antigos guardados no aparelho
├── constants/            # tabelas de índices CBDA e FAP
├── constants.ts          # listas fixas (grupos, categorias, provas)
├── types.ts              # formatos dos dados
├── public/               # logo e arquivos estáticos
├── imagens/              # prints usados neste README
└── package.json          # dependências e comandos
```

## Limitações

- Os índices exibidos são da temporada 2025 e precisam ser atualizados a cada regulamento.
- Os e-mails (confirmação de cadastro e troca de senha) saem de uma conta Gmail do projeto: limite de 30 e-mails por hora no Supabase e 500 por dia no Gmail, suficiente para uma equipe. Para várias equipes, o ideal é um domínio próprio com um serviço de envio.
- O chat da equipe foi retirado nesta versão e deve voltar no futuro.

## Próximos passos

- [x] Revogar a chave de API exposta e fechar o acesso público ao banco
- [x] Remover senhas e dados pessoais do código e criar um repositório limpo
- [x] Login com Supabase Auth e regras de acesso por usuário (RLS)
- [x] Banco de dados com tabelas separadas e equipe por código de convite
- [x] Carga de treino calculada com a duração real (PSE × minutos)
- [x] Nota de prontidão comparada à média do próprio atleta
- [x] Categoria calculada pela data de nascimento (o técnico pode corrigir)
- [ ] Índices atualizados a cada temporada
- [x] Registro de carga na musculação (peso por exercício)
- [ ] Gráficos de evolução para o atleta e explicação de cada escala
- [ ] Testes automatizados dos cálculos

## Autores

- **Matheus Juliato** — criador do projeto ([GitHub](https://github.com/matheusjuliatomassuia-ship-it))
- **Lucas Barreiros Reis** — [GitHub](https://github.com/lucasbreis007) · [LinkedIn](https://www.linkedin.com/in/lucas-barreiros-33a182374)
