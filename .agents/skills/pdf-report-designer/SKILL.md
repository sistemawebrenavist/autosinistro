---
name: pdf-report-designer
description: Diretrizes de design e padrões visuais para geração de relatórios gerenciais, extratos de consultas e documentos PDF corporativos de alta fidelidade na AutoSinistros. Use sempre que for criar ou aprimorar layouts de PDF no sistema.
---

# PDF Report Designer — AutoSinistros

Esta skill estabelece os padrões estéticos, tipográficos, arquiteturais e de segurança para a geração de PDFs oficiais da plataforma **AutoSinistros** (`autosinistros.com.br`).

---

## 1. Princípios de Design Visual

Relatórios gerenciais, extratos financeiros e laudos de inteligência veicular devem transmitir **clareza, precisão e solidez institucional**, seguindo fielmente a identidade visual oficial da AutoSinistros (ou a identidade da marca parceira White Label, quando aplicável).

### A. Paleta de Cores Institucional (AutoSinistros)
* **Azul-Marinho Estrutural (Cabeçalhos e Tabelas):** `#0B2A4A`
* **Vermelho Institucional (Acentos, Selos e Faixa de Destaque):** `#C8102E`
* **Surface Background (Cards de Metadados):** `#F8FAFC`
* **Border Neutral (Divisores e Contornos):** `#E2E8F0` / `#CBD5E1`
* **Text Primary (Títulos e Dados-Chave):** `#0F172A`
* **Text Secondary (Rótulos e Detalhes):** `#475569`
* **Success Accent (Positivo / Pago / Liberado):** `#15803D`
* **Warning Accent (Atenção / Em Análise / Pendente):** `#D97706`
* **Danger Accent (Recusado / Inadimplente / Sinistro Grave):** `#DC2626`

---

## 2. Anatomia do Documento Oficial

Todo relatório ou extrato gerado em PDF deve conter 4 blocos obrigatórios:

```
┌────────────────────────────────────────────────────────────────────────┐
│ 1. HEADER INSTITUCIONAL                                                │
│    • Logotipo oficial AutoSinistros (ou logo do White Label ativo)     │
│    • Título do relatório + subtítulo com período filtrado              │
│    • Faixa decorativa fina em Azul-Marinho (#0B2A4A) + Vermelho (#C8102E)│
├────────────────────────────────────────────────────────────────────────┤
│ 2. GRID DE METADADOS EXECUTIVOS (3 CARDS LADO A LADO)                  │
│    Card 1: Origem / Escopo (Operação, Cliente ou Parceiro)             │
│    Card 2: Resumo Quantitativo (Total de registros / Valor total BRL)  │
│    Card 3: Autenticação Digital (Data/Hora BRT + Código verificador)   │
├────────────────────────────────────────────────────────────────────────┤
│ 3. TABELA ESTRUTURADA (jspdf-autotable)                                │
│    • Cabeçalho Azul-Marinho (#0B2A4A) com texto branco em negrito      │
│    • Zebra striping (#FFFFFF e #F8FAFC) com padding legível            │
│    • Valores monetários alinhados à direita em formato R$ 0.000,00     │
│    • Respeito estrito à matriz de confidencialidade (nunca incluir     │
│      custos internos ou margem em PDFs gerados no Painel do Parceiro)  │
├────────────────────────────────────────────────────────────────────────┤
│ 4. RODAPÉ & PAGINAÇÃO (didDrawPage)                                    │
│    • Linha divisória fina (#CBD5E1)                                    │
│    • Identificação do emissor (AutoSinistros ou Marca Parceira)        │
│    • Paginação dinâmica ("Página X de Y") em todas as páginas          │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Regras Técnicas (jsPDF & AutoTable)

1. **Formatação Brasileira Obrigatória:**
   * CPF (`000.000.000-00`), CNPJ (`00.000.000/0000-00`), CPF/CNPJ parcialmente mascarado no Painel do Parceiro, CEP (`00000-000`), Datas (`DD/MM/AAAA`) e Moeda (`R$ 0.000,00`).
2. **Paginação Dinâmica:**
   * Usar `didDrawPage` para cabeçalho/rodapé consistentes em todas as páginas e calcular total de páginas com `doc.internal.getNumberOfPages()`.
3. **Rastreabilidade:**
   * Incluir protocolo/hash verificador gerado a partir do conteúdo + timestamp.
