# FreeTarot — Mesa Profissional Rider-Waite-Smith

**Demo Online (PWA Instalável):** [https://gumarcatto.github.io/FreeTarot/](https://gumarcatto.github.io/FreeTarot/)

Aplicativo web **Mobile-First (PWA 100% offline)** desenvolvido para **tarólogos profissionais e praticantes que não estão com o baralho físico em mãos**. O foco é substituir o maço físico com agilidade, fidelidade visual e zero ruído.

> **Privacidade Efêmera ("Zero Rastros"):** o aplicativo não grava histórico, consulentes ou tiragens em `localStorage`, `sessionStorage`, `IndexedDB` ou servidores externos. Fechou a aba, a sessão inteira é esquecida.

---

## Principais Recursos

### 1. Baralho Completo Rider-Waite-Smith (1909) Offline
- Todas as **78 ilustrações originais de domínio público** (22 Arcanos Maiores + 56 Arcanos Menores cênicos de Pamela Colman Smith) embutidas localmente com Service Worker (`freetarot-rws-v4`) e ícones PNG reais (`192×192` e `512×512`, `any` e `maskable`) para instalação nativa sem internet.
- **Filtros de Composição:** baralho Completo (78), apenas Arcanos Maiores (22), apenas Arcanos Menores (56), além de filtros avançados para Cartas da Corte (16), Numeradas (40) e Naipes individuais (Paus, Copas, Espadas, Ouros).
- **Catálogo Rápido (`Baralho`):** acesse as 78 cartas a qualquer momento sem alterar a mesa em andamento, com filtro por naipes e **busca sem acentos** (nome PT/EN, numeral e palavras-chave normais e invertidas).

### 2. Física Real do Maço (Sem "Moeda Mágica" Artificial)
- Em vez de sortear invertidas por porcentagem aleatória em cada carta, o app mantém uma **pilha física viva de 78 cartas em memória RAM**:
  - **Embaralhamento realista:** modelo Gilbert–Shannon–Reeds (*riffle shuffle*), *overhand shuffle* em pacotes e **cortes físicos com rotação de 180°** em fatias do maço (quando invertidas estão habilitadas).
  - **Corte Manual em 3 Montes:** divida o maço em 3 montes contíguos (`A`, `B`, `C`), escolha a ordem de reagrupamento e decida entre **Aplicar ao Maço** ou **Cortar & Tirar Agora** (mantendo inversões em bloco quando ativas).
  - **Botão "Alinhar em Pé":** desvira todas as cartas da pilha mantendo a ordem física atual, exatamente como alinhar um baralho na mão.
  - **Chave Liga/Desliga de Invertidas:** permite ocultar orientações invertidas a qualquer momento.

### 3. Gesto Híbrido de Embaralhamento
- **Toque rápido:** aplica embaralhamento criptográfico (`crypto.getRandomValues`) e tira as cartas na hora.
- **Segurar o botão:** embaralha continuamente coletando entropia do tempo e movimento do toque até você soltar.
- **Modo de Revelação:** escolha se as cartas já caem **abertas** na mesa ou **fechadas** (para virar uma a uma ou usar *Revelar Todas*).

### 4. Tiragens Livres & Métodos Clássicos
- **Quantidade Livre:** 1 a 15 cartas em grade limpa.
- **Métodos Clássicos Posicionados:**
  - **Três Cartas** (Passado, Presente, Futuro)
  - **Cruz de Peladan** (5 cartas)
  - **Templo de Afrodite** (7 cartas — Pessoa A, Pessoa B e Futuro)
  - **Ferradura** (7 cartas)
  - **Cruz Celta** (10 cartas, incluindo a Carta 2 cruzada a 90° sobre a Carta 1)
  - **Mandala Astrológica** (12 casas + síntese central)

### 5. Ferramentas Reais de Consulta
- **Espelhar Mesa 180°:** gire a disposição principal e clarificadoras para o consulente sentado à sua frente (*Desespelhar* retorna à visão do tarólogo), mantendo cabeçalho, significador, fundo do maço e botões em pé.
- **Equilíbrio Elemental & Arcanos (colapsável):** painel discreto que analisa apenas as cartas reveladas (Fogo, Água, Ar, Terra e Éter quando presente, proporção Maiores/Menores, Em pé/Invertidas e elementos ausentes).
- **+1 Carta Clarificadora:** puxada do topo do maço restante sem repetição.
- **Fundo do Maço:** espiar a última carta da base do baralho restante.
- **Significador Opcional:** separe manualmente 1 carta para o consulente antes de embaralhar.
- **Mesa Limpa + Ficha Sob Demanda:** a mesa exibe apenas as cartas; tocar em qualquer carta revelada abre sua ficha técnica (nome PT/EN, elemento, correspondência astrológica, palavras-chave e significados tradicional normal e invertido).
- **Modais Acessíveis em Pilha LIFO:** `Escape` fecha apenas o modal do topo, bloqueio de scroll com contagem de referência e restauração automática de foco ao fechar.
- **Exportação Efêmera Sob Demanda:** copie o resumo em texto para WhatsApp ou gere uma imagem **PNG** da mesa atual em memória (grade adaptativa até 4×4 para a Mandala, textos truncados com segurança e pergunta opcional no cabeçalho — sem salvar nada no aparelho).

### 6. Modo Cartomante IA (Pergunta + Escolha Automática + Interpretação)
- Além da **Mesa Profissional**, o aplicativo traz a aba **Cartomante IA**: você faz uma pergunta, a IA escolhe o método e quantas cartas tirar, o motor físico real embaralha e sorteia as cartas na mesa e a IA interpreta a tiragem conectada (considerando posições e cartas invertidas).
- **Progresso em Etapas + Cancelamento Real:** stepper acessível (`1. Plano`, `2. Sorteio`, `3. Leitura`) com botão **Cancelar** baseado em `AbortController` — preserva as cartas já sorteadas caso a consulta seja cancelada após o sorteio.
- **Reinterpretar Mesmas Cartas:** solicite uma nova leitura mantendo exatamente as mesmas cartas na mesa.
- **Exportar PNG / Texto na Consulta IA:** o modal de exportação inclui a pergunta no cabeçalho do PNG e o texto completo da interpretação.
- **Detecção Offline/Online:** quando sem internet (`useSyncExternalStore`), exibe aviso editorial discreto e desabilita apenas as chamadas de IA, mantendo a Mesa Profissional, o Catálogo (78), fichas, Equilíbrio da Mesa e exportação funcionando 100% offline.
- Projetado para rodar com **Cloudflare Workers (plano gratuito)** + chave gratuita do **Google AI Studio (Gemini)** ou **Groq (Llama 3.3 70B)**, mantendo a chave protegida no servidor e o histórico 100% efêmero.

---

## Como Ativar o Cartomante IA Gratuitamente (Cloudflare Worker)

1. Crie uma chave de API gratuita no [Google AI Studio (Gemini)](https://aistudio.google.com/) e/ou na [Groq](https://console.groq.com/).
2. Entre na pasta `worker/` e publique na sua conta gratuita da Cloudflare:
   ```bash
   cd worker
   npx wrangler login
   npx wrangler secret put GEMINI_API_KEY
   # opcional como fallback automático: npx wrangler secret put GROQ_API_KEY
   npx wrangler deploy
   ```
3. Copie a URL gerada (ex.: `https://freetarot-oracle-api.SEU-SUBDOMINIO.workers.dev`).
4. No seu repositório GitHub, acesse **Settings → Secrets and variables → Actions → Variables** e crie a variável `VITE_ORACLE_API_URL` com essa URL (e rode o workflow de deploy). Quem abrir o app já usa o Cartomante IA direto sem configurar nada!

---

## Como Rodar Localmente

Pré-requisitos: **Node.js 20+**

```bash
npm install
npm run dev
```

### Testes, Ícones PWA e Build de Produção

```bash
npm test
node scripts/generate-icons.mjs   # regenera public/icons/icon-192.png e icon-512.png sem deps externas
npm run build
npm run preview
```

---

## Como Publicar no GitHub Pages (Demo Online + PWA Instalável)

O projeto já está configurado com `base: './'` no Vite e workflow automático em `.github/workflows/deploy.yml`.

1. Crie um repositório no GitHub (por exemplo, `FreeTarot`) e envie o código para a branch `main`:
   ```bash
   git remote add origin https://github.com/gumarcatto/FreeTarot.git
   git push -u origin main
   ```
2. No GitHub, acesse **Settings → Pages → Build and deployment → Source** e selecione **GitHub Actions**.
3. O workflow rodará os testes (`npm test`), fará o build (`npm run build`) e publicará o PWA em [https://gumarcatto.github.io/FreeTarot/](https://gumarcatto.github.io/FreeTarot/).
4. No celular (Android/Chrome ou iOS/Safari), basta abrir o link e tocar em **Adicionar à tela inicial** para instalar como app offline.

---

## Créditos e Licença

- **Código-fonte:** Licença [MIT](./LICENSE).
- **Ilustrações:** *Rider-Waite-Smith Tarot Deck* (1909), ilustrado por Pamela Colman Smith e publicado originalmente por William Rider & Son — **Domínio Público** nos EUA e no Brasil.
