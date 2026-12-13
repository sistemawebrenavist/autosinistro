import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calculator,
  Database,
  Edit3,
  Lock,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { formatCurrencyBrl, formatPercentage } from '@/utils/masks';

type ProductCategory = 'CREDIT_PF' | 'CREDIT_PJ' | 'VEHICLE_ESSENTIAL' | 'VEHICLE_COMPLETE';

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  CREDIT_PF: 'Crédito Pessoa Física',
  CREDIT_PJ: 'Crédito Pessoa Jurídica',
  VEHICLE_ESSENTIAL: 'Relatório Essencial (Veículo)',
  VEHICLE_COMPLETE: 'Relatório Completo (Veículo)',
};

interface ProviderItem {
  id: string;
  name: string;
  baseUrl: string;
  authType: string;
  credentialsRef?: string | null;
  isActive: boolean;
  _count?: { products: number };
}

interface ProductItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  category: ProductCategory;
  internalCost: string;
  standardPrice: string;
  apiProviderId?: string | null;
  isActive: boolean;
  apiProvider?: { id: string; name: string } | null;
}

export function ProdutosPrecos() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'products' | 'providers' | 'simulator'>('products');

  // Form Produto
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [prodForm, setProdForm] = useState({
    code: '',
    name: '',
    description: '',
    category: 'VEHICLE_COMPLETE' as ProductCategory,
    internalCost: '',
    standardPrice: '',
    apiProviderId: '',
    isActive: true,
  });

  // Form Fornecedor
  const [editingProvider, setEditingProvider] = useState<ProviderItem | null>(null);
  const [showProviderForm, setShowProviderForm] = useState(false);
  const [provForm, setProvForm] = useState({
    name: '',
    baseUrl: '',
    authType: 'API_KEY',
    credentialsRef: '',
    isActive: true,
  });

  // Simulador de margem
  const [simProductId, setSimProductId] = useState('');
  const [simSalePrice, setSimSalePrice] = useState('');
  const [simDiscountPct, setSimDiscountPct] = useState('0');
  const [simPartnerPct, setSimPartnerPct] = useState('0');

  // ConfirmModal
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  const productsQuery = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: async () => {
      const { data } = await api.get<{ products: ProductItem[] }>('/api/admin/products');
      return data.products;
    },
  });

  const providersQuery = useQuery({
    queryKey: ['admin', 'providers'],
    queryFn: async () => {
      const { data } = await api.get<{ providers: ProviderItem[] }>('/api/admin/providers');
      return data.providers;
    },
  });

  const saveProductMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        code: prodForm.code,
        name: prodForm.name,
        description: prodForm.description || null,
        category: prodForm.category,
        internalCost: Number(prodForm.internalCost),
        standardPrice: Number(prodForm.standardPrice),
        apiProviderId: prodForm.apiProviderId || null,
        isActive: prodForm.isActive,
      };
      if (editingProduct) {
        await api.put(`/api/admin/products/${editingProduct.id}`, payload);
      } else {
        await api.post('/api/admin/products', payload);
      }
    },
    onSuccess: () => {
      toast.success(editingProduct ? 'Produto atualizado com sucesso.' : 'Produto cadastrado com sucesso.');
      setShowProductForm(false);
      setEditingProduct(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const saveProviderMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        name: provForm.name,
        baseUrl: provForm.baseUrl,
        authType: provForm.authType,
        credentialsRef: provForm.credentialsRef || null,
        isActive: provForm.isActive,
      };
      if (editingProvider) {
        await api.put(`/api/admin/providers/${editingProvider.id}`, payload);
      } else {
        await api.post('/api/admin/providers', payload);
      }
    },
    onSuccess: () => {
      toast.success(editingProvider ? 'Fornecedor atualizado.' : 'Fornecedor cadastrado.');
      setShowProviderForm(false);
      setEditingProvider(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const openNewProduct = () => {
    setEditingProduct(null);
    setProdForm({
      code: '',
      name: '',
      description: '',
      category: 'VEHICLE_COMPLETE',
      internalCost: '',
      standardPrice: '',
      apiProviderId: '',
      isActive: true,
    });
    setShowProductForm(true);
  };

  const openEditProduct = (p: ProductItem) => {
    setEditingProduct(p);
    setProdForm({
      code: p.code,
      name: p.name,
      description: p.description || '',
      category: p.category,
      internalCost: String(p.internalCost),
      standardPrice: String(p.standardPrice),
      apiProviderId: p.apiProviderId || '',
      isActive: p.isActive,
    });
    setShowProductForm(true);
  };

  const requestDeleteProduct = (p: ProductItem) => {
    setConfirmState({
      open: true,
      title: `Excluir ou desativar "${p.name}"?`,
      description:
        'Se este produto já possuir consultas registradas, ele será desativado para preservar o histórico financeiro e a auditoria.',
      confirmLabel: 'Confirmar exclusão',
      variant: 'danger',
      action: async () => {
        const { data } = await api.delete<{ message: string }>(`/api/admin/products/${p.id}`);
        toast.success(data.message);
        void queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      },
    });
  };

  const requestDeleteProvider = (prov: ProviderItem) => {
    setConfirmState({
      open: true,
      title: `Excluir fornecedor "${prov.name}"?`,
      description:
        'Se houver produtos vinculados a este fornecedor, ele será desativado para manter o histórico de custos.',
      confirmLabel: 'Confirmar exclusão',
      variant: 'danger',
      action: async () => {
        const { data } = await api.delete<{ message: string }>(`/api/admin/providers/${prov.id}`);
        toast.success(data.message);
        void queryClient.invalidateQueries({ queryKey: ['admin', 'providers'] });
      },
    });
  };

  const simulation = useMemo(() => {
    const prod = productsQuery.data?.find((p) => p.id === simProductId);
    if (!prod) return null;
    const basePrice = simSalePrice ? Number(simSalePrice) : Number(prod.standardPrice);
    const discountPct = Number(simDiscountPct) || 0;
    const partnerPct = Number(simPartnerPct) || 0;
    const internalCost = Number(prod.internalCost);

    const discountAmount = (basePrice * discountPct) / 100;
    const chargedAmount = Math.max(0, basePrice - discountAmount);
    const partnerRevenue = (chargedAmount * partnerPct) / 100;
    const platformRevenue = chargedAmount - partnerRevenue;
    const netResult = platformRevenue - internalCost;
    const netMarginPct = chargedAmount > 0 ? (netResult / chargedAmount) * 100 : 0;

    return {
      basePrice,
      discountAmount,
      chargedAmount,
      partnerRevenue,
      platformRevenue,
      internalCost,
      netResult,
      netMarginPct,
    };
  }, [productsQuery.data, simProductId, simSalePrice, simDiscountPct, simPartnerPct]);

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Produtos e Preços</h1>
          <p className="mt-1 text-sm text-slate-600">
            Administre os produtos oficiais, custos confidenciais de fornecedores e regras de margem.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
          <Lock className="h-3.5 w-3.5" />
          <span>Custos internos visíveis apenas ao Super Administrador</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'products', label: 'Produtos e Consultas', icon: Package },
          { id: 'providers', label: 'Fornecedores de Dados', icon: Database },
          { id: 'simulator', label: 'Simulador de Margem', icon: Calculator },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-brand-navy text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Novo produto</span>
            </button>
          </div>

          {showProductForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (editingProduct) {
                  setConfirmState({
                    open: true,
                    title: 'Confirmar alteração de produto e preço?',
                    description: `As novas configurações de "${prodForm.name}" serão gravadas e registradas na auditoria.`,
                    confirmLabel: 'Salvar alterações',
                    variant: 'warning',
                    action: async () => {
                      await saveProductMutation.mutateAsync();
                    },
                  });
                } else {
                  saveProductMutation.mutate();
                }
              }}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-semibold text-slate-900">
                {editingProduct ? `Editar produto: ${editingProduct.name}` : 'Cadastrar novo produto'}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Código *</label>
                  <input
                    required
                    value={prodForm.code}
                    onChange={(e) => setProdForm({ ...prodForm, code: e.target.value.toUpperCase() })}
                    placeholder="Ex.: VEIC_COMPLETO"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Nome do produto *</label>
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    placeholder="Ex.: Relatório Completo (Veículo)"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Categoria *</label>
                  <select
                    value={prodForm.category}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, category: e.target.value as ProductCategory })
                    }
                    className={inputClass}
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Custo interno (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={prodForm.internalCost}
                    onChange={(e) => setProdForm({ ...prodForm, internalCost: e.target.value })}
                    placeholder="0.00"
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Preço de venda padrão (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={prodForm.standardPrice}
                    onChange={(e) => setProdForm({ ...prodForm, standardPrice: e.target.value })}
                    placeholder="0.00"
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Fornecedor de dados</label>
                  <select
                    value={prodForm.apiProviderId}
                    onChange={(e) => setProdForm({ ...prodForm, apiProviderId: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Sem fornecedor vinculado</option>
                    {providersQuery.data?.map((prov) => (
                      <option key={prov.id} value={prov.id}>
                        {prov.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-slate-700">Descrição</label>
                  <input
                    value={prodForm.description}
                    onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                    placeholder="Resumo do que a consulta entrega ao cliente"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProductForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saveProductMutation.isPending}
                  className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover disabled:opacity-60"
                >
                  {saveProductMutation.isPending ? 'Salvando...' : 'Salvar produto'}
                </button>
              </div>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {productsQuery.isLoading ? (
              <div className="p-8 text-center text-sm text-slate-500">Carregando produtos...</div>
            ) : !productsQuery.data?.length ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-900">Nenhum produto cadastrado</p>
                <p className="mt-1 text-xs text-slate-500">
                  Cadastre os 4 produtos oficiais (Crédito PF, Crédito PJ, Relatório Essencial e Relatório Completo).
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Código / Produto</th>
                      <th className="px-4 py-3">Categoria</th>
                      <th className="px-4 py-3">Fornecedor</th>
                      <th className="px-4 py-3 text-right">Custo Interno</th>
                      <th className="px-4 py-3 text-right">Preço Padrão</th>
                      <th className="px-4 py-3 text-right">Margem Bruta</th>
                      <th className="px-4 py-3">Situação</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {productsQuery.data.map((p) => {
                      const cost = Number(p.internalCost);
                      const price = Number(p.standardPrice);
                      const margin = price > 0 ? ((price - cost) / price) * 100 : 0;
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{p.name}</p>
                            <p className="text-xs text-slate-500">{p.code}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">{CATEGORY_LABELS[p.category]}</td>
                          <td className="px-4 py-3 text-slate-600">{p.apiProvider?.name || '—'}</td>
                          <td className="px-4 py-3 text-right font-medium text-slate-700 tabular-nums">
                            {formatCurrencyBrl(cost)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                            {formatCurrencyBrl(price)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-status-positive tabular-nums">
                            {formatPercentage(margin)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                p.isActive
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {p.isActive ? 'Ativo' : 'Inativo'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditProduct(p)}
                                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
                                aria-label={`Editar ${p.name}`}
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDeleteProduct(p)}
                                className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-brand-red"
                                aria-label={`Excluir ${p.name}`}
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
        </div>
      )}

      {activeTab === 'providers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingProvider(null);
                setProvForm({
                  name: '',
                  baseUrl: '',
                  authType: 'API_KEY',
                  credentialsRef: '',
                  isActive: true,
                });
                setShowProviderForm(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Novo fornecedor</span>
            </button>
          </div>

          {showProviderForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveProviderMutation.mutate();
              }}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-semibold text-slate-900">
                {editingProvider ? `Editar fornecedor: ${editingProvider.name}` : 'Cadastrar fornecedor'}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Nome *</label>
                  <input
                    required
                    value={provForm.name}
                    onChange={(e) => setProvForm({ ...provForm, name: e.target.value })}
                    placeholder="Nome do fornecedor de consultas"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">URL base *</label>
                  <input
                    type="url"
                    required
                    value={provForm.baseUrl}
                    onChange={(e) => setProvForm({ ...provForm, baseUrl: e.target.value })}
                    placeholder="https://api.fornecedor.com.br"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Autenticação *</label>
                  <input
                    required
                    value={provForm.authType}
                    onChange={(e) => setProvForm({ ...provForm, authType: e.target.value })}
                    placeholder="Bearer Token, API Key, Basic..."
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Referência da credencial no servidor
                  </label>
                  <input
                    value={provForm.credentialsRef}
                    onChange={(e) => setProvForm({ ...provForm, credentialsRef: e.target.value })}
                    placeholder="Ex.: FORNECEDOR_VEICULAR_TOKEN"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProviderForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover"
                >
                  Salvar fornecedor
                </button>
              </div>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {!providersQuery.data?.length ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Nenhum fornecedor de dados cadastrado ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Fornecedor</th>
                      <th className="px-4 py-3">Endereço</th>
                      <th className="px-4 py-3">Autenticação</th>
                      <th className="px-4 py-3">Produtos</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {providersQuery.data.map((prov) => (
                      <tr key={prov.id}>
                        <td className="px-4 py-3 font-semibold text-slate-900">{prov.name}</td>
                        <td className="px-4 py-3 text-slate-600">{prov.baseUrl}</td>
                        <td className="px-4 py-3 text-slate-600">{prov.authType}</td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">
                          {prov._count?.products ?? 0}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProvider(prov);
                                setProvForm({
                                  name: prov.name,
                                  baseUrl: prov.baseUrl,
                                  authType: prov.authType,
                                  credentialsRef: prov.credentialsRef || '',
                                  isActive: prov.isActive,
                                });
                                setShowProviderForm(true);
                              }}
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => requestDeleteProvider(prov)}
                              className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-brand-red"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'simulator' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">Parâmetros da simulação</h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Produto</label>
              <select
                value={simProductId}
                onChange={(e) => setSimProductId(e.target.value)}
                className={inputClass}
              >
                <option value="">Selecione um produto cadastrado</option>
                {productsQuery.data?.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {formatCurrencyBrl(p.standardPrice)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Preço de venda (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={simSalePrice}
                  onChange={(e) => setSimSalePrice(e.target.value)}
                  placeholder="Usa o padrão"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Desconto cupom (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={simDiscountPct}
                  onChange={(e) => setSimDiscountPct(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Participação parceiro (%)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={simPartnerPct}
                  onChange={(e) => setSimPartnerPct(e.target.value)}
                  className={`${inputClass} tabular-nums`}
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">Resultado financeiro da operação</h2>
            {!simulation ? (
              <p className="mt-4 text-sm text-slate-500">
                Selecione um produto ao lado para calcular automaticamente margem, comissão e custo.
              </p>
            ) : (
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Valor cobrado do cliente</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">
                    {formatCurrencyBrl(simulation.chargedAmount)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Desconto concedido</dt>
                  <dd className="text-amber-700 tabular-nums">
                    - {formatCurrencyBrl(simulation.discountAmount)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Receita do parceiro</dt>
                  <dd className="text-slate-800 tabular-nums">
                    {formatCurrencyBrl(simulation.partnerRevenue)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Receita da AutoSinistros</dt>
                  <dd className="font-medium text-brand-navy tabular-nums">
                    {formatCurrencyBrl(simulation.platformRevenue)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Custo interno da consulta</dt>
                  <dd className="text-slate-700 tabular-nums">
                    - {formatCurrencyBrl(simulation.internalCost)}
                  </dd>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2.5 text-base font-semibold">
                  <dt className="text-slate-900">Resultado líquido</dt>
                  <dd
                    className={`tabular-nums ${
                      simulation.netResult >= 0 ? 'text-status-positive' : 'text-status-negative'
                    }`}
                  >
                    {formatCurrencyBrl(simulation.netResult)} ({formatPercentage(simulation.netMarginPct)})
                  </dd>
                </div>
              </dl>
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
