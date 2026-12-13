import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CheckCircle2,
  Edit3,
  KeyRound,
  Loader2,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { AddressCepField, AddressValue } from '@/components/common/AddressCepField';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  formatCurrencyBrl,
  formatDateBr,
  formatDateTimeBr,
  isValidCnpj,
  maskCep,
  maskCnpj,
  maskCpf,
  maskCpfCnpj,
  maskPhone,
  onlyDigits,
} from '@/utils/masks';

type PersonType = 'PF' | 'PJ';
type BillingMode = 'PRE_PAID' | 'POST_PAID';
type ClientStatus = 'ACTIVE' | 'SUSPENDED' | 'DELINQUENT' | 'ARCHIVED';

const STATUS_LABELS: Record<ClientStatus, { label: string; cls: string }> = {
  ACTIVE: { label: 'Ativo', cls: 'bg-emerald-50 text-emerald-700' },
  SUSPENDED: { label: 'Suspenso', cls: 'bg-amber-50 text-amber-800' },
  DELINQUENT: { label: 'Inadimplente', cls: 'bg-red-50 text-red-700' },
  ARCHIVED: { label: 'Arquivado', cls: 'bg-slate-100 text-slate-600' },
};

interface ClientSummary {
  id: string;
  personType: PersonType;
  document: string;
  name: string;
  tradeName?: string | null;
  email: string;
  phone?: string | null;
  responsibleName?: string | null;
  zipCode?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  billingMode: BillingMode;
  creditLimit?: string | null;
  billingDueDay?: number | null;
  status: ClientStatus;
  createdAt: string;
  currentBalance: number;
  productAccess: Array<{
    id: string;
    productId: string;
    isEnabled: boolean;
    customPrice?: string | null;
    product: { id: string; code: string; name: string; standardPrice: string };
  }>;
}

interface ClientDetail extends ClientSummary {
  users: Array<{ id: string; name: string; email: string; role: string; isActive: boolean }>;
  apiKeys: Array<{
    id: string;
    name: string;
    keyPrefix: string;
    rateLimitPerMin: number;
    totalCalls: number;
    isActive: boolean;
    createdAt: string;
  }>;
  ledgerEntries: Array<{
    id: string;
    entryType: string;
    amount: string;
    balanceAfter: string;
    description: string;
    createdAt: string;
  }>;
  queries: Array<{
    id: string;
    targetIdentifier: string;
    status: string;
    chargedAmount: string;
    createdAt: string;
    product: { name: string; code: string };
  }>;
}

const EMPTY_ADDRESS: AddressValue = {
  zipCode: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
};

export function Clientes() {
  const queryClient = useQueryClient();

  // Filtros
  const [search, setSearch] = useState('');
  const [filterPerson, setFilterPerson] = useState('');
  const [filterBilling, setFilterBilling] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Modal de Cadastro/Edição
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientSummary | null>(null);
  const [loadingCnpj, setLoadingCnpj] = useState(false);
  const [form, setForm] = useState({
    personType: 'PJ' as PersonType,
    document: '',
    name: '',
    tradeName: '',
    email: '',
    phone: '',
    responsibleName: '',
    billingMode: 'POST_PAID' as BillingMode,
    creditLimit: '',
    billingDueDay: '',
    status: 'ACTIVE' as ClientStatus,
  });
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS);

  // Detalhe em 6 abas
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<
    'dados' | 'produtos' | 'faturamento' | 'usuarios' | 'chaves' | 'historico'
  >('dados');

  // Sub-ações do detalhe
  const [adjustAmount, setAdjustAmount] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyRate, setNewKeyRate] = useState('60');
  const [createdPlainKey, setCreatedPlainKey] = useState<string | null>(null);

  // ConfirmModal
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  const clientsQuery = useQuery({
    queryKey: ['admin', 'clients', search, filterPerson, filterBilling, filterStatus],
    queryFn: async () => {
      const { data } = await api.get<{ clients: ClientSummary[] }>('/api/admin/clients', {
        params: {
          ...(search ? { search } : {}),
          ...(filterPerson ? { personType: filterPerson } : {}),
          ...(filterBilling ? { billingMode: filterBilling } : {}),
          ...(filterStatus ? { status: filterStatus } : {}),
        },
      });
      return data.clients;
    },
  });

  const detailQuery = useQuery({
    queryKey: ['admin', 'client', selectedClientId],
    enabled: Boolean(selectedClientId),
    queryFn: async () => {
      const { data } = await api.get<{ client: ClientDetail }>(`/api/admin/clients/${selectedClientId}`);
      return data.client;
    },
  });

  const productsQuery = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: async () => {
      const { data } = await api.get<{
        products: Array<{ id: string; code: string; name: string; standardPrice: string }>;
      }>('/api/admin/products');
      return data.products;
    },
  });

  const handleLookupCnpj = async () => {
    const digits = onlyDigits(form.document);
    if (!isValidCnpj(digits)) {
      toast.warning('Informe um CNPJ válido antes de consultar.');
      return;
    }
    setLoadingCnpj(true);
    try {
      const { data } = await api.get<{
        legalName: string;
        tradeName: string;
        email: string;
        phone: string;
        address: AddressValue;
      }>(`/api/utils/cnpj/${digits}`);

      setForm((prev) => ({
        ...prev,
        name: data.legalName || prev.name,
        tradeName: data.tradeName || prev.tradeName,
        email: data.email || prev.email,
        phone: data.phone ? maskPhone(data.phone) : prev.phone,
      }));
      setAddress({
        zipCode: maskCep(data.address.zipCode || ''),
        street: data.address.street || '',
        number: data.address.number || '',
        complement: data.address.complement || '',
        neighborhood: data.address.neighborhood || '',
        city: data.address.city || '',
        state: data.address.state || '',
      });
      toast.success('Dados da empresa preenchidos pela base pública.');
    } catch (err) {
      toast.warning(getFriendlyErrorMessage(err));
    } finally {
      setLoadingCnpj(false);
    }
  };

  const saveClientMutation = useMutation({
    mutationFn: async () => {
      const hasAddress = Boolean(onlyDigits(address.zipCode));
      const payload = {
        personType: form.personType,
        document: onlyDigits(form.document),
        name: form.name,
        tradeName: form.tradeName || null,
        email: form.email,
        phone: onlyDigits(form.phone) || null,
        responsibleName: form.responsibleName || null,
        address: hasAddress ? address : null,
        billingMode: form.billingMode,
        creditLimit: form.creditLimit ? Number(form.creditLimit) : null,
        billingDueDay: form.billingDueDay ? Number(form.billingDueDay) : null,
        status: form.status,
      };
      if (editingClient) {
        await api.put(`/api/admin/clients/${editingClient.id}`, payload);
      } else {
        await api.post('/api/admin/clients', payload);
      }
    },
    onSuccess: () => {
      toast.success(editingClient ? 'Cadastro do cliente atualizado.' : 'Cliente cadastrado com sucesso.');
      setShowForm(false);
      setEditingClient(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'clients'] });
      if (selectedClientId) {
        void queryClient.invalidateQueries({ queryKey: ['admin', 'client', selectedClientId] });
      }
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const openNewClient = () => {
    setEditingClient(null);
    setForm({
      personType: 'PJ',
      document: '',
      name: '',
      tradeName: '',
      email: '',
      phone: '',
      responsibleName: '',
      billingMode: 'POST_PAID',
      creditLimit: '',
      billingDueDay: '',
      status: 'ACTIVE',
    });
    setAddress(EMPTY_ADDRESS);
    setShowForm(true);
  };

  const openEditClient = (c: ClientSummary) => {
    setEditingClient(c);
    setForm({
      personType: c.personType,
      document: maskCpfCnpj(c.document),
      name: c.name,
      tradeName: c.tradeName || '',
      email: c.email,
      phone: c.phone ? maskPhone(c.phone) : '',
      responsibleName: c.responsibleName || '',
      billingMode: c.billingMode,
      creditLimit: c.creditLimit ? String(c.creditLimit) : '',
      billingDueDay: c.billingDueDay ? String(c.billingDueDay) : '',
      status: c.status,
    });
    setAddress({
      zipCode: c.zipCode ? maskCep(c.zipCode) : '',
      street: c.street || '',
      number: c.number || '',
      complement: c.complement || '',
      neighborhood: c.neighborhood || '',
      city: c.city || '',
      state: c.state || '',
    });
    setShowForm(true);
  };

  const handleToggleProductAccess = async (
    clientId: string,
    productId: string,
    isEnabled: boolean,
    customPrice?: number | null
  ) => {
    try {
      await api.put(`/api/admin/clients/${clientId}/products`, {
        productId,
        isEnabled,
        customPrice: customPrice ?? null,
      });
      toast.success('Configuração de produto atualizada.');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'client', clientId] });
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err));
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Clientes</h1>
          <p className="mt-1 text-sm text-slate-600">
            Administre clientes Pessoa Física e Jurídica nas modalidades pré-pago e pós-pago.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewClient}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Novo cliente</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, razão social, CPF/CNPJ ou e-mail..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select value={filterPerson} onChange={(e) => setFilterPerson(e.target.value)} className={inputClass}>
          <option value="">Todos os tipos (PF/PJ)</option>
          <option value="PF">Pessoa Física</option>
          <option value="PJ">Pessoa Jurídica</option>
        </select>
        <select value={filterBilling} onChange={(e) => setFilterBilling(e.target.value)} className={inputClass}>
          <option value="">Todas modalidades</option>
          <option value="PRE_PAID">Pré-pago</option>
          <option value="POST_PAID">Pós-pago</option>
        </select>
        <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className={inputClass}>
          <option value="">Todas situações</option>
          <option value="ACTIVE">Ativos</option>
          <option value="SUSPENDED">Suspensos</option>
          <option value="DELINQUENT">Inadimplentes</option>
          <option value="ARCHIVED">Arquivados</option>
        </select>
      </div>

      {/* Formulário de Cadastro / Edição */}
      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveClientMutation.mutate();
          }}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {editingClient ? `Editar cliente: ${editingClient.name}` : 'Cadastrar novo cliente'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Tipo de pessoa *</label>
              <select
                disabled={Boolean(editingClient)}
                value={form.personType}
                onChange={(e) =>
                  setForm({ ...form, personType: e.target.value as PersonType, document: '' })
                }
                className={inputClass}
              >
                <option value="PJ">Pessoa Jurídica (CNPJ)</option>
                <option value="PF">Pessoa Física (CPF)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {form.personType === 'PJ' ? 'CNPJ *' : 'CPF *'}
              </label>
              <div className="flex gap-1.5">
                <input
                  required
                  disabled={Boolean(editingClient)}
                  value={form.document}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      document:
                        form.personType === 'PJ'
                          ? maskCnpj(e.target.value)
                          : maskCpf(e.target.value),
                    })
                  }
                  placeholder={form.personType === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
                  className={`${inputClass} tabular-nums`}
                />
                {form.personType === 'PJ' && !editingClient && (
                  <button
                    type="button"
                    onClick={() => void handleLookupCnpj()}
                    disabled={loadingCnpj}
                    className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    {loadingCnpj ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar CNPJ'}
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {form.personType === 'PJ' ? 'Razão social *' : 'Nome completo *'}
              </label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClass}
              />
            </div>

            {form.personType === 'PJ' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Nome fantasia</label>
                <input
                  value={form.tradeName}
                  onChange={(e) => setForm({ ...form, tradeName: e.target.value })}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">E-mail *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Telefone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })}
                placeholder="(00) 00000-0000"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Responsável</label>
              <input
                value={form.responsibleName}
                onChange={(e) => setForm({ ...form, responsibleName: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Modalidade comercial *</label>
              <select
                value={form.billingMode}
                onChange={(e) => setForm({ ...form, billingMode: e.target.value as BillingMode })}
                className={inputClass}
              >
                <option value="PRE_PAID">Pré-pago (recarga de créditos)</option>
                <option value="POST_PAID">Pós-pago (fatura mensal)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Limite de consumo (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.creditLimit}
                onChange={(e) => setForm({ ...form, creditLimit: e.target.value })}
                placeholder="Opcional"
                className={`${inputClass} tabular-nums`}
              />
            </div>

            {form.billingMode === 'POST_PAID' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Dia de vencimento da fatura (1 a 31) *
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  required
                  value={form.billingDueDay}
                  onChange={(e) => setForm({ ...form, billingDueDay: e.target.value })}
                  placeholder="Ex.: 10"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            )}
          </div>

          <AddressCepField value={address} onChange={setAddress} required={false} />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saveClientMutation.isPending}
              className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover disabled:opacity-60"
            >
              {saveClientMutation.isPending ? 'Salvando...' : 'Salvar cliente'}
            </button>
          </div>
        </form>
      )}

      {/* Tabela de Clientes */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {clientsQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Carregando clientes...</div>
        ) : !clientsQuery.data?.length ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">Nenhum cliente encontrado</p>
            <p className="mt-1 text-xs text-slate-500">
              Cadastre clientes Pessoa Física ou Jurídica para iniciar a operação.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">CPF / CNPJ</th>
                  <th className="px-4 py-3">Modalidade</th>
                  <th className="px-4 py-3">Cadastro</th>
                  <th className="px-4 py-3 text-right">Saldo / Limite</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {clientsQuery.data.map((c) => {
                  const st = STATUS_LABELS[c.status];
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedClientId(c.id);
                            setDetailTab('dados');
                          }}
                          className="text-left font-semibold text-brand-navy hover:underline"
                        >
                          {c.name}
                        </button>
                        <p className="text-xs text-slate-500">{c.email}</p>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-700">
                        {maskCpfCnpj(c.document)}
                        <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {c.personType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.billingMode === 'PRE_PAID'
                          ? 'Pré-pago'
                          : `Pós-pago (dia ${c.billingDueDay ?? '—'})`}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">
                        {formatDateBr(c.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                        {formatCurrencyBrl(c.currentBalance)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditClient(c)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
                            title="Editar cadastro"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title:
                                  c.status === 'ACTIVE'
                                    ? `Suspender acesso de "${c.name}"?`
                                    : `Reativar acesso de "${c.name}"?`,
                                description:
                                  c.status === 'ACTIVE'
                                    ? 'O cliente ficará impedido de realizar novas consultas até ser reativado.'
                                    : 'O cliente voltará a ter acesso normal às consultas liberadas.',
                                confirmLabel: c.status === 'ACTIVE' ? 'Suspender acesso' : 'Reativar cliente',
                                variant: c.status === 'ACTIVE' ? 'warning' : 'primary',
                                action: async () => {
                                  await api.put(`/api/admin/clients/${c.id}`, {
                                    status: c.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                                  });
                                  toast.success('Situação do cliente atualizada.');
                                  void queryClient.invalidateQueries({ queryKey: ['admin', 'clients'] });
                                },
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                            title={c.status === 'ACTIVE' ? 'Suspender acesso' : 'Reativar cliente'}
                          >
                            {c.status === 'ACTIVE' ? (
                              <Ban className="h-4 w-4" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Excluir ou arquivar "${c.name}"?`,
                                description:
                                  'Se este cliente já tiver consultas, faturas ou lançamentos, ele será arquivado para manter a integridade financeira.',
                                confirmLabel: 'Confirmar exclusão',
                                variant: 'danger',
                                action: async () => {
                                  const { data } = await api.delete<{ message: string }>(
                                    `/api/admin/clients/${c.id}`
                                  );
                                  toast.success(data.message);
                                  void queryClient.invalidateQueries({ queryKey: ['admin', 'clients'] });
                                },
                              })
                            }
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-brand-red"
                            title="Excluir ou arquivar"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Painel de Detalhes em 6 Abas */}
      {selectedClientId && detailQuery.data && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{detailQuery.data.name}</h2>
              <p className="text-xs text-slate-500">
                {maskCpfCnpj(detailQuery.data.document)} • {detailQuery.data.email} • Saldo atual:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatCurrencyBrl(detailQuery.data.currentBalance)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedClientId(null);
                setCreatedPlainKey(null);
              }}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
            {[
              { id: 'dados', label: 'Dados Cadastrais' },
              { id: 'produtos', label: 'Produtos e Preços' },
              { id: 'faturamento', label: 'Faturamento e Limites' },
              { id: 'usuarios', label: 'Usuários e Acessos' },
              { id: 'chaves', label: 'Chaves de API' },
              { id: 'historico', label: 'Histórico de Consumo' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDetailTab(t.id as typeof detailTab)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  detailTab === t.id
                    ? 'bg-brand-navy text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="mt-4">
            {detailTab === 'dados' && (
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">Telefone</dt>
                  <dd className="font-medium text-slate-900">
                    {detailQuery.data.phone ? maskPhone(detailQuery.data.phone) : '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Responsável</dt>
                  <dd className="font-medium text-slate-900">
                    {detailQuery.data.responsibleName || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Endereço</dt>
                  <dd className="font-medium text-slate-900">
                    {detailQuery.data.street
                      ? `${detailQuery.data.street}, ${detailQuery.data.number || 'S/N'} — ${detailQuery.data.city || ''}/${detailQuery.data.state || ''}`
                      : '—'}
                  </dd>
                </div>
              </dl>
            )}

            {detailTab === 'produtos' && (
              <div className="space-y-2">
                {!productsQuery.data?.length ? (
                  <p className="text-sm text-slate-500">
                    Cadastre os produtos oficiais primeiro em Produtos e Preços.
                  </p>
                ) : (
                  productsQuery.data.map((prod) => {
                    const current = detailQuery.data.productAccess.find(
                      (a) => a.productId === prod.id
                    );
                    const enabled = current?.isEnabled ?? false;
                    return (
                      <div
                        key={prod.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{prod.name}</p>
                          <p className="text-xs text-slate-500">
                            Preço padrão: {formatCurrencyBrl(prod.standardPrice)}
                            {current?.customPrice
                              ? ` • Preço individual: ${formatCurrencyBrl(current.customPrice)}`
                              : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleProductAccess(
                              detailQuery.data.id,
                              prod.id,
                              !enabled,
                              current?.customPrice ? Number(current.customPrice) : null
                            )
                          }
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            enabled
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {enabled ? 'Liberado (clique para bloquear)' : 'Bloqueado (clique para liberar)'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {detailTab === 'faturamento' && (
              <div className="space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Wallet className="h-4 w-4 text-brand-navy" />
                    <span>Ajustar saldo por lançamento financeiro</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="number"
                      step="0.01"
                      value={adjustAmount}
                      onChange={(e) => setAdjustAmount(e.target.value)}
                      placeholder="Valor (+ crédito ou - débito)"
                      className={`${inputClass} tabular-nums`}
                    />
                    <input
                      value={adjustReason}
                      onChange={(e) => setAdjustReason(e.target.value)}
                      placeholder="Motivo do lançamento (obrigatório)"
                      className={`${inputClass} sm:col-span-2`}
                    />
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      disabled={!adjustAmount || adjustReason.trim().length < 5}
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: 'Confirmar lançamento manual de saldo?',
                          description: `Será registrado o lançamento de ${formatCurrencyBrl(Number(adjustAmount))} no extrato de "${detailQuery.data.name}".`,
                          confirmLabel: 'Registrar lançamento',
                          variant: 'warning',
                          action: async () => {
                            await api.post(
                              `/api/admin/clients/${detailQuery.data.id}/adjust-balance`,
                              { amount: Number(adjustAmount), description: adjustReason.trim() }
                            );
                            toast.success('Lançamento financeiro registrado.');
                            setAdjustAmount('');
                            setAdjustReason('');
                            void queryClient.invalidateQueries({ queryKey: ['admin', 'clients'] });
                            void queryClient.invalidateQueries({
                              queryKey: ['admin', 'client', detailQuery.data.id],
                            });
                          },
                        })
                      }
                      className="rounded-lg bg-brand-navy px-4 py-2 text-xs font-semibold text-white hover:bg-brand-navy-hover disabled:opacity-50"
                    >
                      Registrar lançamento
                    </button>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'usuarios' && (
              <div className="text-sm text-slate-600">
                {!detailQuery.data.users.length ? (
                  <p>Nenhum usuário vinculado a este cliente.</p>
                ) : (
                  <ul className="divide-y divide-slate-200">
                    {detailQuery.data.users.map((u) => (
                      <li key={u.id} className="flex items-center justify-between py-2">
                        <span>
                          <strong>{u.name}</strong> ({u.email})
                        </span>
                        <span className="text-xs text-slate-500">
                          {u.isActive ? 'Ativo' : 'Inativo'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {detailTab === 'chaves' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <input
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    placeholder="Nome da chave (ex.: Integração ERP)"
                    className={`${inputClass} max-w-xs`}
                  />
                  <input
                    type="number"
                    min="1"
                    value={newKeyRate}
                    onChange={(e) => setNewKeyRate(e.target.value)}
                    placeholder="Req/min"
                    className={`${inputClass} w-28 tabular-nums`}
                  />
                  <button
                    type="button"
                    disabled={!newKeyName.trim()}
                    onClick={async () => {
                      try {
                        const { data } = await api.post<{ plainKey: string }>(
                          `/api/admin/clients/${detailQuery.data.id}/api-keys`,
                          { name: newKeyName.trim(), rateLimitPerMin: Number(newKeyRate) || 60 }
                        );
                        setCreatedPlainKey(data.plainKey);
                        setNewKeyName('');
                        toast.success('Chave gerada. Copie agora — ela não será exibida novamente.');
                        void queryClient.invalidateQueries({
                          queryKey: ['admin', 'client', detailQuery.data.id],
                        });
                      } catch (err) {
                        toast.error(getFriendlyErrorMessage(err));
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-navy-hover disabled:opacity-50"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Gerar chave</span>
                  </button>
                </div>

                {createdPlainKey && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                    <p className="font-semibold">Copie sua nova chave agora (exibida apenas uma vez):</p>
                    <code className="mt-1 block break-all rounded bg-white px-2 py-1 font-mono text-slate-900">
                      {createdPlainKey}
                    </code>
                  </div>
                )}

                {!detailQuery.data.apiKeys.length ? (
                  <p className="text-sm text-slate-500">Nenhuma chave de API gerada para este cliente.</p>
                ) : (
                  <ul className="divide-y divide-slate-200 text-sm">
                    {detailQuery.data.apiKeys.map((k) => (
                      <li key={k.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <p className="font-medium text-slate-900">{k.name}</p>
                          <p className="text-xs text-slate-500">
                            Prefixo: <code>{k.keyPrefix}...</code> • Limite: {k.rateLimitPerMin}/min •
                            Chamadas: {k.totalCalls}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: `Revogar chave "${k.name}"?`,
                              description:
                                'Qualquer integração que utilize esta chave perderá acesso imediatamente.',
                              confirmLabel: 'Revogar chave',
                              variant: 'danger',
                              action: async () => {
                                await api.delete(
                                  `/api/admin/clients/${detailQuery.data.id}/api-keys/${k.id}`
                                );
                                toast.success('Chave revogada.');
                                void queryClient.invalidateQueries({
                                  queryKey: ['admin', 'client', detailQuery.data.id],
                                });
                              },
                            })
                          }
                          className="rounded-lg px-2.5 py-1 text-xs font-medium text-brand-red hover:bg-red-50"
                        >
                          Revogar
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {detailTab === 'historico' && (
              <div className="space-y-2 text-sm">
                {!detailQuery.data.ledgerEntries.length ? (
                  <p className="text-slate-500">Nenhum lançamento financeiro registrado ainda.</p>
                ) : (
                  <ul className="divide-y divide-slate-200">
                    {detailQuery.data.ledgerEntries.map((entry) => (
                      <li key={entry.id} className="flex items-center justify-between py-2">
                        <div>
                          <p className="font-medium text-slate-900">{entry.description}</p>
                          <p className="text-xs text-slate-500">{formatDateTimeBr(entry.createdAt)}</p>
                        </div>
                        <div className="text-right tabular-nums">
                          <p className="font-semibold text-slate-900">{formatCurrencyBrl(entry.amount)}</p>
                          <p className="text-xs text-slate-500">
                            Saldo após: {formatCurrencyBrl(entry.balanceAfter)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {confirmState && (
        <ConfirmModal
          open={confirmState.open}
          onOpenChange={(open) => setConfirmState(open ? confirmState : null)}
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel={confirmState.confirmLabel}
          variant={confirmState.variant}
          onConfirm={async () => {
            await confirmState.action();
            setConfirmState(null);
          }}
        />
      )}
    </div>
  );
}
