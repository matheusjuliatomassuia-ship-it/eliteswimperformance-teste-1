# Swim Performance

**English summary:** Web app for a swimming team where athletes log their daily well-being (sleep, mood, fatigue, pain, hydration) and training load, check their times against official qualifying standards, and coaches plan workouts and follow the team. Built with React, TypeScript, Vite and Supabase. Currently being rebuilt: login and data sync are disabled until the new authentication is finished.

Aplicativo web para equipes de natação: o atleta registra como está no dia a dia (sono, humor, fadiga, dor, hidratação e esforço no treino) e acompanha seus tempos em relação aos índices oficiais, enquanto o técnico prescreve treinos e acompanha a equipe.

**Acesse online:** [eliteswimperformance.netlify.app](https://eliteswimperformance.netlify.app)

> **Projeto em reconstrução.** O site publicado ainda é a versão antiga. O login e o salvamento de dados estão desativados enquanto refazemos a autenticação e o banco de dados com segurança. As telas abrem, mas nada é salvo no banco de dados por enquanto.

## Sobre o projeto

O projeto nasceu da nossa própria equipe de natação. A ideia é juntar, num lugar só, o que hoje fica espalhado entre caderno, planilha e mensagem: o técnico acompanha o esforço, o descanso e a recuperação de cada atleta, e o atleta enxerga os próprios tempos, recordes e quanto falta para os índices das competições.

A primeira versão foi gerada no Google AI Studio. Depois de uma análise completa de código, segurança e regras do esporte, estamos reorganizando o projeto: removemos dados pessoais e senhas que estavam no código, fechamos o acesso público ao banco de dados e limpamos o repositório. As próximas etapas estão em [Próximos passos](#próximos-passos).

## Funcionalidades

**Para o atleta**

- **Diário de bem-estar:** horário de dormir e acordar (calcula as horas de sono), qualidade do sono, humor, estresse, fadiga, dor muscular e cor da urina, em escalas de toque.
- **Diário de treino:** percepção de esforço (PSE) do treino na água e na academia.
- **Tempos e recordes:** registro de tempos por prova e piscina (25 m e 50 m), com quadro de melhores marcas.
- **Simulador de metas:** digita um tempo e vê, na hora, quanto falta (ou se já atingiu) o índice estadual (FAP) e o nacional (CBDA) da sua categoria.
- **Radar de índices:** tabelas de índices oficiais da CBDA e da FAP por categoria, temporada, piscina e gênero.

**Para o técnico**

- **Estruturador de treino:** monta o treino de água em blocos (aquecimento, pré-série, principal e soltura), com zona de intensidade, intervalo e material, e envia para um grupo ou atleta.
- **Treinos de academia, preparação física e preventivo.**
- **Painel e monitoramento da equipe:** prontidão e carga de cada atleta.
- **Competições:** cadastro de provas, resultados e parciais.
- **Cadastros:** grupos, categorias e tipos de treino.
- **Ferramentas extras:** laboratório de vídeo (análise de nado), avaliações físicas, biblioteca e mural de avisos.

## Tecnologias usadas

- [React 19](https://react.dev/) com [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) para rodar e gerar o site
- [Tailwind CSS](https://tailwindcss.com/) para o visual
- [Recharts](https://recharts.org/) para os gráficos
- [Lucide](https://lucide.dev/) para os ícones
- [Supabase](https://supabase.com/) como banco de dados (em reestruturação)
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

4. (Opcional) Para usar o resumo por IA, copie o arquivo `.env.example` com o nome `.env` e coloque sua chave do Gemini nele. Sem isso, o resto do site funciona.
5. Inicie o site:

```
npm run dev
```

6. Abra no navegador o endereço mostrado no terminal (normalmente `http://localhost:3000`).

Para gerar a versão de publicação (a mesma que vai para o Netlify):

```
npm run build
```

> **Atenção:** nunca envie o arquivo `.env` para o GitHub. Ele já está listado no `.gitignore`.

## Testes

O projeto ainda não tem testes automatizados. Os testes foram manuais, no site publicado, com contas fictícias:

- Cadastro e entrada como atleta e como técnico: as telas de cada perfil abrem corretamente.
- Diário: o total de horas de sono é calculado a partir dos horários de dormir e acordar.
- Simulador: com 00:56.40 nos 100 m livre (Juvenil 2, inverno), mostra o índice paulista atingido e 0,28 s para o índice brasileiro.
- Banco de dados: após o fechamento do acesso público, leitura e gravação com a chave pública são bloqueadas.

Testes automatizados dos cálculos (índices, prontidão e recordes) estão nos próximos passos.

## Prints

As telas abaixo foram capturadas com contas fictícias.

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
│   ├── App.tsx           # navegação, login e dados
│   ├── supabaseSync.ts   # conexão com o banco de dados
│   └── components/       # uma tela por arquivo (Diário, Tempos, Treino...)
├── services/             # IA (Gemini) e armazenamento de vídeos
├── constants/            # tabelas de índices CBDA e FAP
├── constants.ts          # listas fixas (grupos, cores, exemplos)
├── types.ts              # formatos dos dados
├── public/               # logo e arquivos estáticos
├── imagens/              # prints usados neste README
├── .env.example          # modelo das variáveis de ambiente
└── package.json          # dependências e comandos
```

## Limitações

- **Login temporariamente desativado:** o login antigo guardava as contas no próprio navegador e o banco estava aberto. Fechamos o acesso por segurança; o login volta com o Supabase Auth.
- O mural de avisos, o chat e os vídeos ainda ficam salvos só no aparelho de quem usa.
- O cálculo de carga de treino ainda considera uma duração fixa por treino, em vez da duração real.
- Os índices exibidos são da temporada 2025 e precisam ser atualizados a cada regulamento.
- O resumo por IA usa um modelo do Gemini que já foi desativado pelo Google.

## Próximos passos

- [x] Revogar a chave de API exposta e fechar o acesso público ao banco
- [x] Remover senhas e dados pessoais do código e criar um repositório limpo
- [ ] Login com Supabase Auth e regras de acesso por usuário (RLS)
- [ ] Banco de dados com tabelas separadas e equipe por código de convite
- [ ] Corrigir o cálculo de carga (PSE × duração) e a nota de prontidão
- [ ] Gráficos de evolução para o atleta e explicação de cada escala
- [ ] Testes automatizados dos cálculos

## Autores

- **Matheus Juliato** — criador do projeto ([GitHub](https://github.com/matheusjuliatomassuia-ship-it))
- **Lucas Barreiros Reis** — [GitHub](https://github.com/lucasbreis007) · [LinkedIn](https://www.linkedin.com/in/lucas-barreiros-33a182374)
