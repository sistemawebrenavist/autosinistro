# AUTOSINISTROS

ESPECIFICAÇÃO TÉCNICA E FUNCIONAL

SISTEMA ADMINISTRATIVO — SUPER ADMINISTRADOR

> Versão: 2.0
 | Perfil: Super Administrador
 | Responsável: Wellington
 | Projeto: autosinistros.com.br

## 1. OBJETIVO DO SISTEMA

Desenvolver um painel administrativo completo para gerenciar toda a operação comercial, financeira e tecnológica da AutoSinistros.

O Super Administrador terá controle integral sobre:

- Clientes pessoas físicas e jurídicas.
- Clientes pré-pagos e pós-pagos.
- White Labels (franqueados).
- Influenciadores e parceiros de indicação.
- Produtos e consultas.
- Preços de venda e custos internos.
- Comissões e participações comerciais.
- Cupons e links de indicação.
- Faturamento e recebimentos.
- Pagamentos e solicitações de repasse.
- Produção e desempenho comercial.
- Estatísticas e inteligência veicular.
- Relatórios e auditoria.
O sistema deverá funcionar como um verdadeiro centro de comando da empresa.

## 2. IDENTIDADE VISUAL

Todas as telas administrativas deverão seguir o padrão visual aprovado para a AutoSinistros.

Identidade:

- Logotipo oficial AutoSinistros.
- Azul-marinho como cor estrutural do menu lateral.
- Vermelho institucional para ações principais e seleções.
- Fundo branco.
- Cartões com bordas suaves.
- Tipografia moderna, limpa e de fácil leitura.
- Ícones padronizados.
- Indicadores positivos em verde.
- Indicadores de atenção em amarelo.
- Indicadores negativos em vermelho.
O layout deverá ser responsivo e manter a mesma identidade visual em todas as telas.

## 3. MENU PRINCIPAL DO SUPER ADMINISTRADOR

O menu lateral deverá conter:

- Painel Geral
- Clientes
- White Labels
- Programa de Indicação
- Influenciadores e Parceiros
- Produtos e Consultas
- Tabela de Preços
- Financeiro
- Produção
- Inteligência Veicular
- Relatórios e Extratos
- Faturas e Cobranças
- Pagamentos e Repasses
- Cupons e Links
- Auditoria
- Configurações
Cada item deverá possuir sua própria tela e funcionalidades.

## 4. PAINEL GERAL

Tela inicial do Super Administrador.

Objetivo: apresentar uma visão consolidada de toda a operação.

### 4.1 Filtros de período

Disponibilizar:

- Hoje.
- Ontem.
- Últimos 7 dias.
- Últimos 30 dias.
- Este mês.
- Mês anterior.
- Este ano.
- Período personalizado.
Todos os indicadores deverão respeitar o período selecionado.

### 4.2 Indicadores financeiros

Apresentar quatro cartões principais:

A) Faturamento do mês

- Faturamento bruto.
- Crescimento percentual.
- Comparativo com mês anterior.
B) Receita da plataforma

- Participação financeira da AutoSinistros.
- Receita líquida de participação dos parceiros, conforme as regras comerciais configuradas.
C) Repasses aos parceiros

- Valores devidos aos White Labels.
- Valores devidos aos indicadores.
- Valores já pagos.
- Valores pendentes.
D) Custo das consultas

- Custo total das APIs e fornecedores.
- Custo médio por consulta.
- Custo individual por produto.
Este último cartão será exclusivo do Super Administrador.

### 4.3 Indicadores operacionais

- Total de consultas realizadas.
- Clientes ativos.
- Clientes PF.
- Clientes PJ.
- Clientes pré-pagos.
- Clientes pós-pagos.
- White Labels ativos.
- Indicadores ativos.
- Valores a receber.
### 4.4 Gráficos

Faturamento: evolução diária, semanal e mensal.

Consultas por produto:

- Crédito Pessoa Física.
- Crédito Pessoa Jurídica.
- Relatório Essencial (Veículo).
- Relatório Completo (Veículo).
Produção dos White Labels: ranking por quantidade de consultas e faturamento.

Participação financeira: divisão entre AutoSinistros e parceiros.

### 4.5 Últimas atividades

Tabela contendo:

- Data e hora.
- Cliente.
- Produto.
- Valor.
- Origem.
- Status.
- Ação para visualizar detalhes.
### 4.6 Inteligência de ocorrências

Apresentar estatísticas de veículos consultados:

- Leilão.
- Perda Total.
- Roubo e Furto.
- Acidente/Colisão.
- Alagamento.
- Veículo Recuperado.
- Outras ocorrências.
Exemplo: 10.000 veículos distintos consultados, sendo 1.000 com apontamento de leilão e 2.000 com apontamento de perda total.

Um mesmo veículo poderá aparecer em mais de uma categoria, mas deverá ser contado uma única vez dentro de cada categoria.

### 4.7 Veículos mais consultados

Ranking contendo:

- Marca.
- Modelo.
- Ano.
- Quantidade de consultas.
- Percentual.
### 4.8 Consultas por estado

Mapa do Brasil com:

- Quantidade de consultas por estado.
- Principais cidades.
- Marcas e modelos mais consultados.
- Distribuição das ocorrências.
## 5. CLIENTES

Módulo para administrar todos os clientes da plataforma.

### 5.1 Tela de clientes cadastrados

Tabela com:

- Nome ou razão social.
- CPF ou CNPJ.
- Tipo de pessoa.
- Modalidade comercial.
- Data de cadastro.
- Produtos liberados.
- Saldo ou fatura.
- Status.
- Ações.
Filtros:

- Pessoa Física.
- Pessoa Jurídica.
- Pré-pago.
- Pós-pago.
- Ativos.
- Suspensos.
- Inadimplentes.
### 5.2 Novo cliente

O Super Administrador poderá cadastrar manualmente clientes PF e PJ.

O cadastro deverá permitir:

Dados cadastrais:

- Nome completo ou razão social.
- CPF ou CNPJ.
- E-mail.
- Telefone.
- Endereço.
- Responsável pelo cadastro.
Dados comerciais:

- Tipo de pessoa: PF ou PJ.
- Modalidade: pré-pago ou pós-pago.
- Produtos liberados.
- Tabela de preços individual.
- Limite de consumo.
- Data de vencimento.
- Status da conta.
Para clientes PJ pós-pagos, o administrador deverá cadastrar os dados da empresa, selecionar os produtos, configurar os preços e estabelecer a data de vencimento, por exemplo, dia 10 de cada mês.

O cadastro deverá seguir o modelo administrativo já utilizado no sistema Renacred.

### 5.3 Editar dados cadastrais

Abas:

- Dados Cadastrais.
- Produtos e Preços.
- Faturamento e Limites.
- Usuários e Acessos.
- Chaves de API.
- Histórico de Consumo.
### 5.4 Ações disponíveis

- Editar cadastro.
- Configurar preços.
- Liberar ou bloquear produtos.
- Ajustar saldo.
- Alterar limite.
- Consultar extrato.
- Gerar fatura.
- Suspender acesso.
- Reativar cliente.
- Alterar senha.
- Consultar histórico de utilização.
## 6. WHITE LABELS

Este será um dos módulos mais importantes da plataforma.

O White Label será um parceiro comercial que terá sua própria operação, com domínio ou endereço personalizado, identidade visual própria e clientes vinculados.

A AutoSinistros fornecerá toda a infraestrutura tecnológica.

### 6.1 Tela de White Labels cadastrados

Tabela:

- Nome comercial.
- Razão social.
- CPF/CNPJ do titular.
- Domínio.
- Data de cadastro.
- Quantidade de clientes.
- Consultas realizadas.
- Faturamento gerado.
- Participação do parceiro.
- Status.
- Ações.
Filtros:

- Ativos.
- Suspensos.
- Em implantação.
- Maior produção.
- Maior faturamento.
### 6.2 Cadastrar novo White Label

Dados do responsável:

- Nome completo.
- CPF.
- E-mail.
- Telefone.
Dados da empresa:

- Razão social.
- Nome fantasia.
- CNPJ.
- Endereço.
- Responsável legal.
Identidade comercial:

- Nome escolhido para o site.
- Logotipo.
- Cores da identidade visual.
- Domínio próprio.
- E-mail de atendimento.
- Telefone comercial.
Configuração comercial:

- Percentual de participação do White Label.
- Percentual de participação da AutoSinistros.
- Produtos disponíveis.
- Preços cobrados dos clientes.
- Regras de faturamento.
- Condições de repasse.
O sistema deverá permitir que cada White Label tenha condições comerciais próprias.

### 6.3 Configuração financeira do White Label

Criar uma aba chamada Participação Financeira.

Apresentar, para cada produto:


| Produto | Preço de venda | Participação do parceiro | AutoSinistros |
| --- | --- | --- | --- |
| Crédito PF | Configurável | Configurável | Calculado |
| Crédito PJ | Configurável | Configurável | Calculado |
| Relatório Essencial | Configurável | Configurável | Calculado |
| Relatório Completo | Configurável | Configurável | Calculado |

O custo de aquisição das consultas deverá aparecer exclusivamente para o Super Administrador.

O sistema deverá permitir alterar preços e percentuais individualmente por White Label.

### 6.4 Clientes vinculados

Ao entrar no cadastro de determinado White Label, deverá ser possível visualizar:

- Clientes cadastrados.
- Pessoa Física.
- Pessoa Jurídica.
- Clientes pré-pagos.
- Clientes pós-pagos.
- Consultas realizadas.
- Faturamento gerado.
- Clientes ativos e suspensos.
### 6.5 Produção individual

Apresentar:

- Total de consultas.
- Consultas por produto.
- Faturamento bruto.
- Participação financeira do parceiro.
- Participação da AutoSinistros.
- Histórico de produção.
- Evolução mensal.
### 6.6 Financeiro do White Label

Criar uma área exclusiva chamada Financeiro e Repasses.

Apresentar:

- Total gerado.
- Total liberado.
- Saldo disponível.
- Saldo pendente.
- Total já pago.
- Solicitações em andamento.
Extrato financeiro

Tabela:

- Data.
- Consulta.
- Produto.
- Valor cobrado.
- Participação do parceiro.
- Status financeiro.
Dados bancários

Exibir os dados cadastrados pelo parceiro:

- Titular.
- CPF/CNPJ.
- Banco.
- Agência.
- Conta.
- Tipo de conta.
- Chave Pix.
Solicitações de repasse

O White Label poderá solicitar o recebimento dos valores disponíveis.

O Super Administrador visualizará:

- Beneficiário.
- Valor solicitado.
- Data.
- Conta de destino.
- Histórico.
- Status.
Ações:

- Aprovar.
- Recusar.
- Marcar pagamento realizado.
- Anexar comprovante.
O pagamento inicialmente será manual, realizado pelo Super Administrador por transferência ou Pix, com registro posterior no sistema.

## 7. PROGRAMA DE INDICAÇÃO

Módulo para administrar o programa de parceiros que divulgam a AutoSinistros utilizando links ou cupons de desconto.

Existirão duas modalidades de indicação:

Modalidade A — Link de indicação

O influenciador divulga um endereço exclusivo. Quando o cliente acessa o site por esse link, o sistema identifica automaticamente o indicador e preenche o código correspondente.

Modalidade B — Cupom de desconto

O influenciador divulga um código. O cliente entra diretamente no site e informa o código no campo de desconto durante a consulta.

### 7.1 Configurações do programa

O Super Administrador poderá configurar:

- Percentual de desconto para o cliente.
- Comissão do indicador.
- Produtos participantes.
- Prazo de validade.
- Limite de utilização.
- Condições de remuneração.
- Ativação e desativação.
As regras poderão ser diferentes para cada parceiro.

### 7.2 Indicadores cadastrados

Tabela:

- Código do indicador.
- Nome.
- CPF/CNPJ.
- Instagram.
- YouTube.
- Link de indicação.
- Cupom.
- Clientes indicados.
- Consultas realizadas.
- Comissão gerada.
- Saldo disponível.
- Status.
## 8. INFLUENCIADORES E PARCEIROS

Este módulo será responsável pelo cadastro e gerenciamento de todos os parceiros de divulgação.

O sistema deverá permitir cadastrar pessoas que divulgam a AutoSinistros em redes sociais, canais de vídeo, blogs e outras plataformas.

### 8.1 Cadastro de influenciador

Dados pessoais:

- Nome completo.
- CPF ou CNPJ.
- Data de nascimento, quando aplicável.
- E-mail.
- Telefone.
- Cidade.
- Estado.
Dados comerciais:

- Nome artístico.
- Nome do canal.
- Nome da empresa ou agência, se houver.
- Categoria de atuação.
- Segmento de conteúdo.
- Descrição do perfil.
Redes sociais:

O cadastro deverá permitir adicionar várias redes sociais para o mesmo parceiro.

Para cada rede, disponibilizar:

- Tipo de rede: Instagram, YouTube, TikTok, Facebook, site, blog ou outra.
- Nome do perfil ou canal.
- URL completa.
- Nome de usuário.
- Quantidade de seguidores ou inscritos.
- Média de visualizações, quando informada.
- Observações.
Exemplo:


| Rede | Canal ou perfil | Endereço |
| --- | --- | --- |
| YouTube | Carros Bons | Link do canal |
| Instagram | @ carrosbons | Link do perfil |
| TikTok | Carros Bons | Link do perfil |

Permitir cadastrar vários canais e perfis.

Esses dados poderão ser atualizados posteriormente pelo administrador.

Dados bancários:

- Nome do titular.
- CPF/CNPJ.
- Banco.
- Agência.
- Conta.
- Tipo de conta.
- Chave Pix.
### 8.2 Dados comerciais do influenciador

O Super Administrador poderá configurar:

- Modalidade de parceria.
- Link exclusivo.
- Código de desconto.
- Percentual de desconto oferecido ao cliente.
- Comissão por consulta.
- Comissão percentual.
- Produtos participantes.
- Vigência da parceria.
- Status do contrato.
### 8.3 Acompanhamento do influenciador

Exibir:

- Total de clientes indicados.
- Total de clientes cadastrados.
- Total de consultas realizadas.
- Quantidade de consultas por produto.
- Faturamento originado.
- Descontos concedidos.
- Comissão gerada.
- Comissão liberada.
- Comissão paga.
- Saldo disponível.
### 8.4 Aprovação de novos parceiros

Criar uma fila de solicitações recebidas pelo site.

O administrador poderá:

- Aprovar.
- Recusar.
- Solicitar informações adicionais.
- Editar cadastro.
- Configurar remuneração.
- Gerar link.
- Gerar cupom.
## 9. PRODUTOS E CONSULTAS

Cadastro e administração dos produtos comercializados.

Os quatro produtos oficiais:

- Crédito Pessoa Física.
- Crédito Pessoa Jurídica.
- Relatório Essencial (Veículo).
- Relatório Completo (Veículo).
Para cada produto, permitir:

- Código.
- Nome.
- Descrição.
- Categoria.
- Custo interno.
- Preço de venda padrão.
- Preço por cliente.
- Preço por White Label.
- Status.
- Fonte de dados/API.
- Configuração de cobrança.
O custo interno será confidencial.

O administrador poderá bloquear ou liberar produtos individualmente para cada cliente e parceiro.

## 10. TABELA DE PREÇOS

Módulo para controlar preços de venda e margens.

Permitir configurar:

- Preço padrão de cada produto.
- Preço por cliente.
- Preço por White Label.
- Preço para campanhas.
- Desconto por cupom.
- Desconto por quantidade de consultas.
- Comissão por indicação.
O sistema deverá calcular automaticamente:

- Valor cobrado.
- Desconto concedido.
- Receita do parceiro.
- Receita da AutoSinistros.
- Custo da consulta.
- Resultado financeiro da operação.
O cálculo deverá respeitar a modalidade comercial e as regras específicas de cada parceiro.

## 11. FINANCEIRO

Centralização de toda a movimentação financeira.

Submenus:

- Visão Financeira.
- Recebimentos.
- Faturamento.
- Contas a Receber.
- Custos e Fornecedores.
- Comissões.
- Repasses.
- Solicitações de Saque.
- Histórico Financeiro.
### 11.1 Visão financeira

Apresentar:

- Faturamento bruto.
- Receita da plataforma.
- Custos de consultas.
- Comissões de parceiros.
- Valores pagos.
- Valores pendentes.
- Resultado operacional.
### 11.2 Recebimentos

Controlar pagamentos realizados pelos clientes:

- Pix.
- Cartão de crédito.
- Recargas pré-pagas.
- Faturas pós-pagas.
Registrar valor, data, cliente, meio de pagamento e status.

### 11.3 Contas a receber

Controlar faturas de clientes PJ pós-pagos.

Apresentar:

- Cliente.
- CNPJ.
- Valor.
- Data de emissão.
- Vencimento.
- Pagamento.
- Situação.
### 11.4 Custos e fornecedores

Cadastro das fontes de dados e fornecedores de APIs.

Exibir:

- Nome do fornecedor.
- Produto relacionado.
- Custo por consulta.
- Volume utilizado.
- Custo acumulado.
- Histórico de alterações.
### 11.5 Comissões

Consolidar as comissões geradas por:

- White Labels.
- Influenciadores.
- Parceiros de indicação.
### 11.6 Repasses e solicitações de saque

Área central para administrar os pagamentos aos parceiros.

Exibir uma fila de solicitações com:

- Nome do beneficiário.
- Tipo de parceiro.
- Valor solicitado.
- Data da solicitação.
- Dados bancários.
- Status.
Ações:

- Aprovar.
- Recusar.
- Registrar pagamento.
- Anexar comprovante.
Todo pagamento deverá gerar protocolo e histórico.

## 12. PRODUÇÃO

Módulo para acompanhar o volume operacional.

Exibir:

- Consultas por dia.
- Consultas por mês.
- Consultas por produto.
- Consultas por cliente.
- Consultas por White Label.
- Consultas por indicador.
- Consultas concluídas.
- Consultas com erro.
- Consultas canceladas.
Permitir filtros e exportação.

## 13. INTELIGÊNCIA VEICULAR

Módulo estratégico para transformar os dados das consultas em estatísticas de mercado.

### 13.1 Estatísticas por ocorrência

Categorias:

- Leilão.
- Perda Total.
- Roubo e Furto.
- Acidente/Colisão.
- Alagamento.
- Recuperado.
- Outras ocorrências.
Apresentar:

- Quantidade de veículos distintos.
- Percentual.
- Evolução histórica.
- Distribuição por estado.
- Distribuição por cidade.
Um veículo poderá possuir múltiplos apontamentos.

A contagem deverá considerar veículos distintos dentro de cada categoria.

### 13.2 Estatísticas por marca e modelo

Apresentar:

- Marcas mais consultadas.
- Modelos mais consultados.
- Anos mais consultados.
- Quantidade de veículos.
- Distribuição de ocorrências por modelo.
### 13.3 Distribuição geográfica

Utilizar os dados de cidade e estado disponibilizados nos relatórios.

Apresentar mapa nacional, ranking de estados e ranking de cidades.

### 13.4 Cruzamento de informações

Permitir selecionar uma marca ou modelo e descobrir quantos veículos apresentam:

- Leilão.
- Perda total.
- Roubo e furto.
- Acidente.
- Alagamento.
A plataforma deverá trabalhar com dados efetivamente disponíveis e respeitar as regras de privacidade e utilização das informações.

## 14. RELATÓRIOS E EXTRATOS

Área para gerar relatórios gerenciais e financeiros.

Relatórios disponíveis:

- Produção geral.
- Produção por cliente.
- Produção por White Label.
- Produção por indicador.
- Faturamento.
- Recebimentos.
- Custos.
- Comissões.
- Repasses.
- Inadimplência.
- Inteligência veicular.
Permitir exportar em PDF e Excel.

### 14.1 Extrato detalhado de consultas

Campos:

- Data.
- Hora.
- Placa.
- Produto.
- Cliente.
- Origem.
- Cidade.
- Estado.
- Valor.
- Status.
- Apontamentos identificados.
O administrador poderá selecionar quais informações deseja visualizar no relatório.

Permitir filtros por tipo de ocorrência e exportação.

## 15. FATURAS E COBRANÇAS

Gerenciar o faturamento dos clientes pós-pagos.

Funcionalidades:

- Gerar faturas.
- Consultar faturas.
- Recalcular faturas abertas.
- Registrar pagamentos.
- Identificar atrasos.
- Controlar vencimentos.
- Consultar histórico.
Permitir configurar datas de vencimento individuais.

Exemplo: dia 10 de cada mês.

## 16. PAGAMENTOS E REPASSES

Módulo para controlar o dinheiro que sai da AutoSinistros.

Beneficiários:

- White Labels.
- Influenciadores.
- Parceiros de indicação.
### 16.1 Solicitações pendentes

Tabela:

- Beneficiário.
- Categoria.
- Valor.
- Data.
- Conta de destino.
- Protocolo.
- Status.
### 16.2 Detalhamento do pagamento

Ao abrir uma solicitação:

- Visualizar saldo.
- Visualizar histórico.
- Conferir dados bancários.
- Aprovar ou recusar.
- Registrar transferência.
- Anexar comprovante.
O sistema deverá reservar o valor solicitado até a conclusão ou cancelamento da solicitação.

## 17. CUPONS E LINKS

Central de gerenciamento de campanhas e códigos de indicação.

Permitir:

- Criar cupom.
- Gerar link.
- Vincular cupom a indicador.
- Definir desconto.
- Definir validade.
- Definir limite de utilização.
- Definir produtos participantes.
- Suspender ou reativar.
Cada link deverá identificar automaticamente o parceiro responsável pela indicação.

O sistema deverá manter a origem da indicação durante o fluxo de cadastro e compra, conforme regras de atribuição configuradas.

## 18. AUDITORIA

Registrar todas as operações administrativas importantes.

Exibir:

- Usuário responsável.
- Data e hora.
- Operação realizada.
- Informação anterior.
- Informação alterada.
- Identificação do registro.
- Origem do acesso.
Exemplos:

- Alteração de preço.
- Alteração de comissão.
- Alteração de conta bancária.
- Liberação de cliente.
- Bloqueio de produto.
- Aprovação de saque.
- Pagamento realizado.
- Alteração de percentual de White Label.
Os registros de auditoria deverão ser protegidos contra alterações indevidas.

## 19. CONFIGURAÇÕES

Área de configurações gerais da plataforma.

Submenus:

- Dados da empresa.
- Identidade visual.
- Logotipo.
- Cores.
- Gateway de pagamento.
- InfinitePay.
- Integrações de APIs.
- Fornecedores.
- Configurações de e-mail.
- Notificações.
- Segurança.
- Perfis de acesso.
- Termos e políticas.
- Parâmetros comerciais.
## 20. MATRIZ DE PERMISSÕES E CONFIDENCIALIDADE

A plataforma deverá separar rigorosamente os níveis de acesso.


| Informação | Super Admin | White Label | Indicador |
| --- | --- | --- | --- |
| Custos das consultas | Sim | Não | Não |
| Margem da plataforma | Sim | Não | Não |
| Faturamento geral | Sim | Não | Não |
| Produção própria | Sim | Sim | Sim |
| Clientes próprios | Sim | Sim | Conforme atribuição |
| Comissão própria | Sim | Sim | Sim |
| Saldo a receber | Sim | Sim | Sim |
| Solicitar repasse | Sim | Sim | Sim |
| Dados bancários próprios | Sim | Sim | Sim |
| Dados de outros parceiros | Sim | Não | Não |
| Configurar preços | Sim | Conforme permissão | Não |
| Configurar comissões | Sim | Não | Não |

A restrição deverá ser aplicada tanto na interface quanto no servidor, banco de dados e APIs.

## 21. REQUISITOS GERAIS PARA DESENVOLVIMENTO

- Todas as telas deverão ser em português.
- Todos os módulos deverão utilizar a mesma identidade visual.
- Todos os valores financeiros deverão ser calculados de forma consistente.
- As regras comerciais deverão ser configuráveis.
- O sistema deverá manter histórico das alterações.
- O sistema deverá identificar corretamente a origem de cada consulta.
- Cada parceiro deverá possuir identificação individual.
- Os saldos deverão ser controlados por lançamentos financeiros, evitando ajustes sem histórico.
- Pagamentos deverão possuir protocolos e comprovantes.
- As consultas deverão ser vinculadas ao cliente e à origem comercial.
- As estatísticas deverão evitar duplicidade de veículos dentro de cada categoria.
- Os relatórios deverão permitir exportação.
- A plataforma deverá possuir controle de permissões por perfil.
- O sistema deverá ser preparado para futuras integrações bancárias e automatização dos repasses.
## 22. RESULTADO FINAL ESPERADO

O Super Administrador deverá ter uma visão completa da empresa e conseguir administrar toda a operação sem depender de intervenções técnicas.

A partir desse painel, deverá ser possível:

- Cadastrar clientes PF e PJ.
- Configurar clientes pré-pagos e pós-pagos.
- Criar e administrar White Labels.
- Cadastrar influenciadores e seus canais de divulgação.
- Criar links e cupons de indicação.
- Definir preços e comissões.
- Controlar produção e faturamento.
- Conhecer custos e margens.
- Acompanhar estatísticas veiculares.
- Administrar contas bancárias dos parceiros.
- Aprovar solicitações de repasse.
- Registrar pagamentos.
- Consultar relatórios completos.
A AutoSinistros deverá funcionar como uma plataforma tecnológica centralizada, na qual todos os canais comerciais operam de maneira independente, mas toda a inteligência, infraestrutura, controle financeiro e gestão permanecem sob o comando do Super Administrador.

