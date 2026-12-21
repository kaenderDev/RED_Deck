# RED_Deck

Administrador de fichas e criador de personagens para **Cyberpunk RED** (*Core Rulebook v1.22* + DLC **Cyberpunk: Edgerunners Mission Kit — 2070s**).

## Stack

- **Frontend:** React + TypeScript + Vite
- **Hospedagem:** GitHub Pages (deploy automático via GitHub Actions)
- **Persistência:** SQLite leve rodando no cliente (SQLite WASM / `sql.js` com persistência local + exportação `.sqlite` / `.json`)
- **Testes & Qualidade:** Vitest, Testing Library e ESLint

## Estrutura do Projeto

```text
src/
├── rules/   # Motor de regras puro (Interlock, derivados, 2045 vs 2070s)
├── data/    # Compêndios estruturados (Core v1.22 + Edgerunners Mission Kit)
├── db/      # Camada de persistência SQLite no cliente
└── ui/      # Design System Cyberpunk RED, layout responsivo, componentes e páginas
```

## Comandos

```bash
npm install      # Instala dependências
npm run dev      # Servidor de desenvolvimento local
npm run lint     # Verificação ESLint
npm test         # Executa testes unitários (Vitest)
npm run build    # Type-check + build de produção (base /RED_Deck/)
npm run preview  # Pré-visualização local do build
```

## Deploy no GitHub Pages

O workflow em `.github/workflows/deploy.yml` executa `lint`, `test`, `build` e publica automaticamente o diretório `dist/` no GitHub Pages a cada push na branch `main`.

> Em **Settings → Pages** no GitHub, selecione **Source: GitHub Actions**.

## Aviso Legal

Projeto independente feito por fãs para uso em mesa de RPG, sem afiliação oficial com a R. Talsorian Games ou CD Projekt Red.
