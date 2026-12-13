# AutoSinistros — Contexto de Produto (`PRODUCT.md`)

## Visão Geral
A **AutoSinistros** (`autosinistros.com.br`) é uma plataforma tecnológica centralizada de consultas de crédito e histórico veicular (*"Nunca compre veículo seminovo sem nos consultar."*), estruturada para operar tanto vendas diretas quanto canais parceiros (**Operações White Label** com marca/domínio próprio e **Parceiros Indicadores / Influenciadores** com links e cupons rastreáveis).

## Produtos Oficiais
1. **Crédito Pessoa Física**
2. **Crédito Pessoa Jurídica**
3. **Relatório Essencial (Veículo)**
4. **Relatório Completo (Veículo)**

## Perfis de Uso (Linguagem Amigável na Interface)
- **Super Administrador:** centro de comando completo (12 módulos consolidados: Painel Geral, Clientes, White Labels, Indicação & Influenciadores, Produtos & Preços, Financeiro, Produção, Inteligência Veicular, Relatórios e Extratos, Marketing & Suporte, Auditoria e Configurações).
- **Parceiro White Label / Indicador:** painel dedicado à operação própria (10 módulos: Painel de Controle, Meus Clientes, Produção e Consultas, Inteligência Veicular, Relatórios, Financeiro com solicitação de repasse, Marketing com materiais prontos e link automático, Meu Link de Indicação, Minha Conta e Suporte / Atendimento).

## Princípios Inegociáveis
- **Confidencialidade estrita:** parceiros nunca visualizam custos de APIs/fornecedores, margem da AutoSinistros nem dados de outros parceiros.
- **Zero dados fictícios ou padrões ocultos:** todo preço, comissão, percentual, banco, cliente e indicador vem do PostgreSQL ou de APIs oficiais (BrasilAPI).
- **Linguagem clara e humana (pt-BR):** sem jargões técnicos na interface (nunca exibir "tenant", "ledger", "payload", "slug" ou "RBAC" ao usuário final).
- **Segurança operacional:** CRUD completo nas entidades gerenciáveis, modal de confirmação obrigatório em ações sensíveis e trilha de auditoria imutável.
