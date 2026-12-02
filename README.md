# Brownie — painel de gerenciamento de vendas

Sistema web simples para controlar vendas, pagamentos, dívidas, estoque e preços de uma pequena
confeitaria. Funciona abrindo `index.html` no navegador: não há servidor, cookies nem rastreamento.
Os dados ficam somente no `localStorage` do navegador.

## Páginas

| Página | Função |
| --- | --- |
| `index.html` | Visão geral: indicadores, pedidos recentes e estoque |
| `vendas.html` | Registrar venda com pagamento inicial opcional |
| `pedidos.html` | Buscar, filtrar, detalhar, cancelar e excluir pedidos |
| `estoque.html` | Consultar e movimentar o estoque |
| `dividas.html` | Pedidos com saldo a receber |
| `pagamentos.html` | Registrar pagamentos parciais ou totais |
| `produtos.html` | Consultar e alterar preços |
| `dados.html` | Privacidade, backup, restauração e apagar dados |

## Estrutura

```text
brownie-site/
├── css/
│   └── style.css            # estilos (único arquivo, carregado no head)
├── img/                     # background.jpg e image.jpg (imagens de fundo)
├── js/
│   ├── core/                # módulos compartilhados
│   │   ├── config.js        # constantes globais
│   │   ├── formatters.js    # formatação de moeda, datas e texto
│   │   ├── storage.js       # acesso ao localStorage
│   │   ├── validation.js    # validação dos dados salvos/importados
│   │   ├── store.js         # estado e regras de negócio
│   │   └── ui.js            # avisos, confirmações, badges e menu
│   └── pages/               # um script por página
└── *.html                   # páginas semânticas (scripts no fim do body)
```

Cada módulo de `core/` expõe suas funções em `window.Brownie` (`config`, `format`, `storage`,
`validation`, `store`, `ui`). A ordem dos `<script>` no fim de cada página importa.
Valores monetários são sempre inteiros em centavos.

## Convenções de código

| Elemento | Convenção |
| --- | --- |
| Tags, atributos e valores HTML | minúsculas, aspas duplas |
| Classes, IDs e propriedades CSS | `kebab-case` |
| Variáveis, funções e métodos JS | `camelCase` |
| Classes JS | `PascalCase` |
| Constantes globais JS | `UPPER_SNAKE_CASE` |
| Arquivos e pastas | `kebab-case` |
| Indentação / codificação / fim de linha | 4 espaços / UTF-8 / LF (ver `.editorconfig`) |
| Comentários | em português, o idioma do projeto |
| JavaScript no HTML | no final do `body` |
| CSS no HTML | no `head` |
| Git | branch principal `main`; commits no padrão Conventional Commits (`feat:`, `fix:`, `docs:`, `refactor:`, `style:`, `chore:`) |

Princípios: HTML semântico, código modularizado, nomes descritivos, funções com responsabilidade
única, formatação consistente e separação de responsabilidades (dados em `store`, validação em
`validation`, interface em `ui` e nas páginas).

## Acessibilidade e privacidade

- Navegação por teclado, foco visível, link “Ir para o conteúdo principal” e regiões ARIA.
- Contraste mínimo AA; situação nunca indicada apenas por cor.
- Confirmações claras para ações destrutivas; backup e restauração validados.
- Nenhum dado sai do navegador; nomes de clientes são dados pessoais (LGPD): registre só o necessário.
