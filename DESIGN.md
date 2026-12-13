# AutoSinistros — Sistema de Design (`DESIGN.md`)

## Modo de Superfície (`Impeccable`)
- **Modo:** `Operate` (painéis administrativos, gestão financeira, inteligência veicular e ferramentas operacionais).
- **Prioridade:** escaneabilidade instantânea, hierarquia tipográfica limpa, consistência entre módulos, baixo ruído visual e precisão numérica (`tabular-nums`).

## Paleta Institucional
Baseada fielmente em `public/logo-autosinistros.jpeg` e nas especificações oficiais:

| Token CSS | Valor | Uso |
|---|---|---|
| `--brand-navy` | `#0B2A4A` | Menu lateral estrutural, cabeçalhos de tabela e elementos de autoridade |
| `--brand-navy-hover` | `#123963` | Hover de itens do menu lateral |
| `--brand-red` | `#C8102E` | Ações principais, item selecionado, destaques institucionais e exclusões |
| `--brand-red-hover` | `#A60D26` | Hover de botões primários |
| `--surface-bg` | `#FFFFFF` | Fundo principal das telas e cartões |
| `--surface-subtle` | `#F8FAFC` | Fundos de tabela (zebra), filtros e áreas secundárias |
| `--border-soft` | `#E2E8F0` | Bordas suaves dos cartões e divisores |
| `--text-primary` | `#0F172A` | Títulos, valores de KPIs e texto principal |
| `--text-secondary` | `#475569` | Rótulos, subtítulos e metadados |
| `--status-positive` | `#15803D` | Indicadores positivos, pago, liberado, ativo |
| `--status-warning` | `#D97706` | Atenção, pendente, em análise, em implantação |
| `--status-negative` | `#DC2626` | Negativo, recusado, inadimplente, suspenso |

> Quando acessado por um **domínio de Operação White Label**, `--brand-navy` e `--brand-red` podem ser sobrescritos dinamicamente pelas cores cadastradas daquela marca parceira via `BrandContext`.

## Tipografia & Números
- **Fonte principal:** `Inter` / `Plus Jakarta Sans` com fallback de sistema (`system-ui, sans-serif`).
- **Valores monetários, percentuais e contagens:** sempre com `font-variant-numeric: tabular-nums` para alinhamento perfeito em cards e tabelas.

## Movimento e Acessibilidade (`Motion Design` + `UI UX Pro Max`)
- Transições curtas e objetivas (`150ms–200ms`, `cubic-bezier(0.2, 0, 0, 1)`) apenas em propriedades compostas (`opacity`, `transform`).
- Suporte obrigatório a `@media (prefers-reduced-motion: reduce)` desabilitando animações não essenciais.
- Contraste mínimo **WCAG AA**, navegação completa por teclado, foco visível (`focus-visible:ring-2`) e rótulos acessíveis em todos os campos e botões de ícone.
- **Modal de Confirmação (`ConfirmModal`)** obrigatório para exclusões, suspensões, alterações financeiras e aprovações/recusas.
