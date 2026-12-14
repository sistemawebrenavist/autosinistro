import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Check, Copy, Edit3, Globe, KeyRound, Loader2, Percent, Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { AddressCepField, AddressValue } from '@/components/common/AddressCepField';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  formatCurrencyBrl,
  formatDateBr,
  isValidCnpj,
  maskBankAccount,
  maskBankAgency,
  maskCep,
  maskCnpj,
  maskCpf,
  maskPhone,
  maskPixKey,
  onlyDigits,
  PixKeyType,
} from '@/utils/masks';

interface BankItem {
  code: number | null;
  ispb: string;
  name: string;
}

interface PartnerItem {
  id: string;
  type: 'WHITE_LABEL' | 'INFLUENCER' | 'REFERRAL';
  operationalStatus: 'ACTIVE' | 'SUSPENDED' | 'ONBOARDING' | 'ARCHIVED';
  responsibleName: string;
  responsibleCpf: string;
  responsibleEmail: string;
  responsiblePhone: string;
  companyLegalName?: string | null;
  companyTradeName?: string | null;
  companyCnpj?: string | null;
  siteName?: string | null;
  logoUrl?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  customDomain?: string | null;
  supportEmail?: string | null;
  supportPhone?: string | null;
  bankHolderName?: string | null;
  bankCode?: string | null;
  bankName?: string | null;
  bankAgency?: string | null;
  bankAccount?: string | null;
  pixKeyType?: PixKeyType | null;
  pixKey?: string | null;
  createdAt: string;
  users?: Array<{
    id: string;
    email: string;
    role: string;
    isActive: boolean;
    lastLoginAt?: string | null;
  }>;
  productRules: Array<{
    id: string;
    productId: string;
    isEnabled: boolean;
    salePrice: string;
    partnerShareType: 'PERCENTAGE' | 'FIXED';
    partnerShareValue: string;
    product: { id: string; code: string; name: string; internalCost: string; standardPrice: string };
  }>;
  _count: { clients: number; queries: number };
}

const OP_STATUS: Record<PartnerItem['operationalStatus'], { label: string; cls: string }> = {
  ACTIVE: { label: 'Ativo', cls: 'bg-emerald-50 text-emerald-700' },
  ONBOARDING: { label: 'Em implantação', cls: 'bg-blue-50 text-blue-700' },
  SUSPENDED: { label: 'Suspenso', cls: 'bg-amber-50 text-amber-800' },
  ARCHIVED: { label: 'Arquivado', cls: 'bg-slate-100 text-slate-600' },
};

const EMPTY_ADDR: AddressValue = {
  zipCode: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
};

export function WhiteLabels() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PartnerItem | null>(null);
  const [selectedWl, setSelectedWl] = useState<PartnerItem | null>(null);
  const [loadingCnpj, setLoadingCnpj] = useState(false);

  const [form, setForm] = useState({
    responsibleName: '',
    responsibleCpf: '',
    responsibleEmail: '',
    responsiblePhone: '',
    companyLegalName: '',
    companyTradeName: '',
    companyCnpj: '',
    siteName: '',
    logoUrl: '',
    primaryColor: '#0b2a4a',
    secondaryColor: '#c8102e',
    customDomain: '',
    supportEmail: '',
    supportPhone: '',
    bankHolderName: '',
    bankCode: '',
    bankName: '',
    bankAgency: '',
    bankAccount: '',
    pixKeyType: 'CNPJ' as PixKeyType,
    pixKey: '',
    operationalStatus: 'ACTIVE' as PartnerItem['operationalStatus'],
    initialPassword: '',
  });
  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDR);
  const [credentialsModal, setCredentialsModal] = useState<{
    partnerName: string;
    email: string;
    initialPassword: string;
    isReset?: boolean;
  } | null>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'password' | 'all' | null>(null);

  const [ruleDrafts, setRuleDrafts] = useState<
    Record<string, { salePrice: string; partnerShareType: 'PERCENTAGE' | 'FIXED'; partnerShareValue: string; isEnabled: boolean }>
  >({});

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  const partnersQuery = useQuery({
    queryKey: ['admin', 'white-labels'],
    queryFn: async () => {
      const { data } = await api.get<{ partners: PartnerItem[] }>('/api/admin/partners', {
        params: { type: 'WHITE_LABEL' },
      });
      return data.partners;
    },
  });

  const productsQuery = useQuery({
    queryKey: ['admin', 'products'],
    queryFn: async () => {
      const { data } = await api.get<{
        products: Array<{ id: string; code: string; name: string; internalCost: string; standardPrice: string }>;
      }>('/api/admin/products');
      return data.products;
    },
  });

  const banksQuery = useQuery({
    queryKey: ['utils', 'banks'],
    queryFn: async () => {
      const { data } = await api.get<{ banks: BankItem[] }>('/api/utils/banks');
      return data.banks;
    },
    staleTime: 1000 * 60 * 60,
  });

  const handleLookupCnpj = async () => {
    const digits = onlyDigits(form.companyCnpj);
    if (!isValidCnpj(digits)) {
      toast.warning('Informe um CNPJ válido antes de buscar.');
      return;
    }
    setLoadingCnpj(true);
    try {
      const { data } = await api.get<{
        legalName: string;
        tradeName: string;
        address: AddressValue;
      }>(`/api/utils/cnpj/${digits}`);
      setForm((prev) => ({
        ...prev,
        companyLegalName: data.legalName || prev.companyLegalName,
        companyTradeName: data.tradeName || prev.companyTradeName,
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

  const saveMutation = useMutation({
    mutationFn: async () => {
      const hasAddress = Boolean(onlyDigits(address.zipCode));
      const payload = {
        type: 'WHITE_LABEL',
        responsibleName: form.responsibleName,
        responsibleCpf: onlyDigits(form.responsibleCpf),
        responsibleEmail: form.responsibleEmail,
        responsiblePhone: onlyDigits(form.responsiblePhone),
        companyLegalName: form.companyLegalName || null,
        companyTradeName: form.companyTradeName || null,
        companyCnpj: onlyDigits(form.companyCnpj) || null,
        address: hasAddress ? address : null,
        siteName: form.siteName || null,
        logoUrl: form.logoUrl || null,
        primaryColor: form.primaryColor || null,
        secondaryColor: form.secondaryColor || null,
        customDomain: form.customDomain || null,
        supportEmail: form.supportEmail || null,
        supportPhone: onlyDigits(form.supportPhone) || null,
        bankHolderName: form.bankHolderName || null,
        bankCode: form.bankCode || null,
        bankName: form.bankName || null,
        bankAgency: form.bankAgency || null,
        bankAccount: form.bankAccount || null,
        pixKeyType: form.pixKey ? form.pixKeyType : null,
        pixKey: form.pixKey || null,
        operationalStatus: form.operationalStatus,
        ...(!editing && form.initialPassword.trim() ? { initialPassword: form.initialPassword.trim() } : {}),
      };
      if (editing) {
        await api.put(`/api/admin/partners/${editing.id}`, payload);
        return null;
      }
      const { data } = await api.post<{
        partner: PartnerItem;
        credentials?: { email: string; initialPassword: string; role: string };
      }>('/api/admin/partners', payload);
      return {
        partnerName: data.partner.siteName || data.partner.responsibleName,
        credentials: data.credentials,
      };
    },
    onSuccess: (result) => {
      toast.success(editing ? 'White Label atualizado.' : 'White Label e acesso cadastrados com sucesso.');
      setShowForm(false);
      setEditing(null);
      setForm((prev) => ({ ...prev, initialPassword: '' }));
      if (result?.credentials) {
        setCredentialsModal({
          partnerName: result.partnerName,
          email: result.credentials.email,
          initialPassword: result.credentials.initialPassword,
          isReset: false,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ['admin', 'white-labels'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const handleCopyCredentials = async (type: 'email' | 'password' | 'all') => {
    if (!credentialsModal) return;
    const loginUrl = `${window.location.origin}/login`;
    const value =
      type === 'email'
        ? credentialsModal.email
        : type === 'password'
          ? credentialsModal.initialPassword
          : `Acesso ao Painel do Parceiro — ${credentialsModal.partnerName}\nLink: ${loginUrl}\nE-mail: ${credentialsModal.email}\nSenha inicial: ${credentialsModal.initialPassword}`;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(type);
      toast.success(
        type === 'all'
          ? 'Mensagem completa copiada! Agora é só enviar para o parceiro.'
          : type === 'email'
            ? 'E-mail copiado.'
            : 'Senha inicial copiada.'
      );
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Não foi possível copiar automaticamente.');
    }
  };

  const openParticipation = (wl: PartnerItem) => {
    setSelectedWl(wl);
    const drafts: typeof ruleDrafts = {};
    for (const prod of productsQuery.data || []) {
      const existing = wl.productRules.find((r) => r.productId === prod.id);
      drafts[prod.id] = {
        salePrice: existing ? String(existing.salePrice) : String(prod.standardPrice),
        partnerShareType: existing?.partnerShareType || 'PERCENTAGE',
        partnerShareValue: existing ? String(existing.partnerShareValue) : '0',
        isEnabled: existing ? existing.isEnabled : true,
      };
    }
    setRuleDrafts(drafts);
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">White Labels</h1>
          <p className="mt-1 text-sm text-slate-600">
            Cadastre e administre operações parceiras com domínio próprio, identidade visual e participação financeira individual.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setAddress(EMPTY_ADDR);
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
        >
          <Plus className="h-4 w-4" />
          <span>Novo White Label</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {editing ? `Editar operação: ${editing.siteName || editing.responsibleName}` : 'Cadastrar novo White Label'}
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Responsável *</label>
              <input
                required
                value={form.responsibleName}
                onChange={(e) => setForm({ ...form, responsibleName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">CPF do responsável *</label>
              <input
                required
                value={form.responsibleCpf}
                onChange={(e) => setForm({ ...form, responsibleCpf: maskCpf(e.target.value) })}
                placeholder="000.000.000-00"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">E-mail *</label>
              <input
                type="email"
                required
                value={form.responsibleEmail}
                onChange={(e) => setForm({ ...form, responsibleEmail: e.target.value })}
                className={inputClass}
              />
            </div>
            {!editing && (
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Senha inicial (opcional)
                </label>
                <input
                  type="text"
                  value={form.initialPassword}
                  onChange={(e) => setForm({ ...form, initialPassword: e.target.value })}
                  placeholder="Deixe em branco para gerar automaticamente"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  O acesso ao Painel do Parceiro será criado com o e-mail acima.
                </p>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Telefone *</label>
              <input
                required
                value={form.responsiblePhone}
                onChange={(e) => setForm({ ...form, responsiblePhone: maskPhone(e.target.value) })}
                placeholder="(00) 00000-0000"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">CNPJ da empresa</label>
              <div className="flex gap-1.5">
                <input
                  value={form.companyCnpj}
                  onChange={(e) => setForm({ ...form, companyCnpj: maskCnpj(e.target.value) })}
                  placeholder="00.000.000/0000-00"
                  className={`${inputClass} tabular-nums`}
                />
                <button
                  type="button"
                  onClick={() => void handleLookupCnpj()}
                  disabled={loadingCnpj}
                  className="shrink-0 rounded-lg border border-slate-300 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {loadingCnpj ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Buscar'}
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Razão social</label>
              <input
                value={form.companyLegalName}
                onChange={(e) => setForm({ ...form, companyLegalName: e.target.value })}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Nome comercial / Site *</label>
              <input
                required
                value={form.siteName}
                onChange={(e) => setForm({ ...form, siteName: e.target.value })}
                placeholder="Ex.: Consulta Segura Veículos"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Domínio próprio</label>
              <input
                value={form.customDomain}
                onChange={(e) => setForm({ ...form, customDomain: e.target.value })}
                placeholder="ex.: consultas.parceiro.com.br"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Situação</label>
              <select
                value={form.operationalStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    operationalStatus: e.target.value as PartnerItem['operationalStatus'],
                  })
                }
                className={inputClass}
              >
                <option value="ACTIVE">Ativo</option>
                <option value="ONBOARDING">Em implantação</option>
                <option value="SUSPENDED">Suspenso</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">URL do logotipo</label>
              <input
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="https://..."
                className={inputClass}
              />
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-slate-700">Cor principal</label>
                <input
                  type="color"
                  value={form.primaryColor}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-300 p-1"
                />
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-slate-700">Cor de destaque</label>
                <input
                  type="color"
                  value={form.secondaryColor}
                  onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-300 p-1"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Banco (lista oficial)</label>
              <select
                value={form.bankCode}
                onChange={(e) => {
                  const found = banksQuery.data?.find((b) => String(b.code || b.ispb) === e.target.value);
                  setForm({
                    ...form,
                    bankCode: e.target.value,
                    bankName: found?.name || '',
                  });
                }}
                className={inputClass}
              >
                <option value="">Selecione o banco</option>
                {banksQuery.data?.map((b) => (
                  <option key={b.ispb} value={String(b.code || b.ispb)}>
                    {b.code ? `${String(b.code).padStart(3, '0')} — ${b.name}` : b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Agência</label>
              <input
                value={form.bankAgency}
                onChange={(e) => setForm({ ...form, bankAgency: maskBankAgency(e.target.value) })}
                placeholder="0000"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Conta</label>
              <input
                value={form.bankAccount}
                onChange={(e) => setForm({ ...form, bankAccount: maskBankAccount(e.target.value) })}
                placeholder="00000000-0"
                className={`${inputClass} tabular-nums`}
              />
            </div>
            <div className="flex gap-2">
              <div className="w-28">
                <label className="mb-1 block text-xs font-medium text-slate-700">Tipo Pix</label>
                <select
                  value={form.pixKeyType}
                  onChange={(e) =>
                    setForm({ ...form, pixKeyType: e.target.value as PixKeyType, pixKey: '' })
                  }
                  className={inputClass}
                >
                  <option value="CNPJ">CNPJ</option>
                  <option value="CPF">CPF</option>
                  <option value="PHONE">Telefone</option>
                  <option value="EMAIL">E-mail</option>
                  <option value="RANDOM">Aleatória</option>
                </select>
              </div>
              <div className="flex-1">
                <label className="mb-1 block text-xs font-medium text-slate-700">Chave Pix</label>
                <input
                  value={form.pixKey}
                  onChange={(e) =>
                    setForm({ ...form, pixKey: maskPixKey(e.target.value, form.pixKeyType) })
                  }
                  className={inputClass}
                />
              </div>
            </div>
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
              disabled={saveMutation.isPending}
              className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover disabled:opacity-60"
            >
              {saveMutation.isPending ? 'Salvando...' : 'Salvar White Label'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {partnersQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Carregando White Labels...</div>
        ) : !partnersQuery.data?.length ? (
          <div className="p-10 text-center">
            <Building2 className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">Nenhum White Label cadastrado</p>
            <p className="mt-1 text-xs text-slate-500">
              Cadastre parceiros franqueados para liberar domínios próprios e regras comerciais individuais.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Operação / Responsável</th>
                  <th className="px-4 py-3">Domínio</th>
                  <th className="px-4 py-3">Cadastro</th>
                  <th className="px-4 py-3 text-right">Clientes</th>
                  <th className="px-4 py-3 text-right">Consultas</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {partnersQuery.data.map((wl) => {
                  const st = OP_STATUS[wl.operationalStatus];
                  return (
                    <tr key={wl.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{wl.siteName || wl.companyTradeName || wl.responsibleName}</p>
                        <p className="text-xs text-slate-500">{wl.responsibleName} • {wl.responsibleEmail}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {wl.customDomain ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-navy">
                            <Globe className="h-3.5 w-3.5" />
                            {wl.customDomain}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">{formatDateBr(wl.createdAt)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-800">{wl._count.clients}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-slate-800">{wl._count.queries}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>
                            {st.label}
                          </span>
                          {wl.users && wl.users.length > 0 ? (
                            <span className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                              Acesso ativo
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              Sem acesso
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const hasUser = Boolean(wl.users && wl.users.length > 0);
                              setConfirmState({
                                open: true,
                                title: hasUser
                                  ? `Redefinir senha de acesso de "${wl.siteName || wl.responsibleName}"?`
                                  : `Gerar acesso inicial para "${wl.siteName || wl.responsibleName}"?`,
                                description: hasUser
                                  ? `Uma nova senha segura será gerada para o e-mail ${wl.responsibleEmail}. A senha anterior deixará de funcionar imediatamente.`
                                  : `Será criado o usuário de acesso ao Painel do Parceiro usando o e-mail ${wl.responsibleEmail} e uma senha inicial segura será exibida para você copiar.`,
                                confirmLabel: hasUser ? 'Gerar nova senha' : 'Criar acesso agora',
                                variant: hasUser ? 'warning' : 'primary',
                                action: async () => {
                                  const { data } = await api.post<{
                                    credentials: { email: string; initialPassword: string; created: boolean };
                                  }>(`/api/admin/partners/${wl.id}/reset-access`);
                                  setCredentialsModal({
                                    partnerName: wl.siteName || wl.responsibleName,
                                    email: data.credentials.email,
                                    initialPassword: data.credentials.initialPassword,
                                    isReset: !data.credentials.created,
                                  });
                                  toast.success(
                                    data.credentials.created
                                      ? 'Acesso do parceiro criado com sucesso.'
                                      : 'Nova senha de acesso gerada com sucesso.'
                                  );
                                  void queryClient.invalidateQueries({ queryKey: ['admin', 'white-labels'] });
                                },
                              });
                            }}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-700"
                            title={
                              wl.users && wl.users.length > 0
                                ? 'Redefinir senha de acesso do parceiro'
                                : 'Gerar usuário e senha inicial do parceiro'
                            }
                          >
                            <KeyRound className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openParticipation(wl)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
                            title="Participação financeira por produto"
                          >
                            <Percent className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditing(wl);
                              setForm({
                                responsibleName: wl.responsibleName,
                                responsibleCpf: maskCpf(wl.responsibleCpf),
                                responsibleEmail: wl.responsibleEmail,
                                responsiblePhone: maskPhone(wl.responsiblePhone),
                                companyLegalName: wl.companyLegalName || '',
                                companyTradeName: wl.companyTradeName || '',
                                companyCnpj: wl.companyCnpj ? maskCnpj(wl.companyCnpj) : '',
                                siteName: wl.siteName || '',
                                logoUrl: wl.logoUrl || '',
                                primaryColor: wl.primaryColor || '#0b2a4a',
                                secondaryColor: wl.secondaryColor || '#c8102e',
                                customDomain: wl.customDomain || '',
                                supportEmail: wl.supportEmail || '',
                                supportPhone: wl.supportPhone ? maskPhone(wl.supportPhone) : '',
                                bankHolderName: wl.bankHolderName || '',
                                bankCode: wl.bankCode || '',
                                bankName: wl.bankName || '',
                                bankAgency: wl.bankAgency || '',
                                bankAccount: wl.bankAccount || '',
                                pixKeyType: wl.pixKeyType || 'CNPJ',
                                pixKey: wl.pixKey || '',
                                operationalStatus: wl.operationalStatus,
                                initialPassword: '',
                              });
                              setShowForm(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-brand-navy"
                            title="Editar White Label"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Excluir ou arquivar "${wl.siteName || wl.responsibleName}"?`,
                                description:
                                  'Se esta operação parceira já possuir clientes, consultas ou repasses, ela será arquivada para manter a auditoria.',
                                confirmLabel: 'Confirmar exclusão',
                                variant: 'danger',
                                action: async () => {
                                  const { data } = await api.delete<{ message: string }>(
                                    `/api/admin/partners/${wl.id}`
                                  );
                                  toast.success(data.message);
                                  void queryClient.invalidateQueries({ queryKey: ['admin', 'white-labels'] });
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

      {/* Painel de Participação Financeira por Produto */}
      {selectedWl && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Participação Financeira — {selectedWl.siteName || selectedWl.responsibleName}
              </h2>
              <p className="text-xs text-slate-500">
                Configure preço de venda e participação do parceiro individualmente por produto.
              </p>
            </div>
            <button type="button" onClick={() => setSelectedWl(null)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
              <X className="h-5 w-5" />
            </button>
          </div>

          {!productsQuery.data?.length ? (
            <p className="text-sm text-slate-500">Cadastre produtos primeiro em Produtos e Preços.</p>
          ) : (
            <div className="space-y-3">
              {productsQuery.data.map((prod) => {
                const draft = ruleDrafts[prod.id];
                if (!draft) return null;
                const sale = Number(draft.salePrice) || 0;
                const shareVal = Number(draft.partnerShareValue) || 0;
                const partnerAmt =
                  draft.partnerShareType === 'PERCENTAGE' ? (sale * shareVal) / 100 : shareVal;
                const platformAmt = Math.max(0, sale - partnerAmt);

                return (
                  <div
                    key={prod.id}
                    className="grid grid-cols-1 items-end gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-6"
                  >
                    <div className="sm:col-span-2">
                      <p className="text-sm font-semibold text-slate-900">{prod.name}</p>
                      <p className="text-xs text-slate-500">
                        Custo interno (confidencial): {formatCurrencyBrl(prod.internalCost)}
                      </p>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-600">Preço de venda (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={draft.salePrice}
                        onChange={(e) =>
                          setRuleDrafts({
                            ...ruleDrafts,
                            [prod.id]: { ...draft, salePrice: e.target.value },
                          })
                        }
                        className={`${inputClass} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-600">Participação parceiro (%)</label>
                      <input
                        type="number"
                        step="0.1"
                        value={draft.partnerShareValue}
                        onChange={(e) =>
                          setRuleDrafts({
                            ...ruleDrafts,
                            [prod.id]: { ...draft, partnerShareValue: e.target.value },
                          })
                        }
                        className={`${inputClass} tabular-nums`}
                      />
                    </div>
                    <div className="text-xs">
                      <p className="text-slate-500">AutoSinistros</p>
                      <p className="font-semibold text-brand-navy tabular-nums">
                        {formatCurrencyBrl(platformAmt)}
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: `Salvar regra de "${prod.name}"?`,
                            description: `Preço de venda ${formatCurrencyBrl(sale)} e participação de ${draft.partnerShareValue}% serão gravados e registrados na auditoria.`,
                            confirmLabel: 'Salvar regra',
                            variant: 'warning',
                            action: async () => {
                              await api.put(`/api/admin/partners/${selectedWl.id}/product-rules`, {
                                productId: prod.id,
                                isEnabled: draft.isEnabled,
                                salePrice: sale,
                                partnerShareType: draft.partnerShareType,
                                partnerShareValue: shareVal,
                              });
                              toast.success('Participação financeira atualizada.');
                              void queryClient.invalidateQueries({ queryKey: ['admin', 'white-labels'] });
                            },
                          })
                        }
                        className="rounded-lg bg-brand-navy px-3 py-2 text-xs font-semibold text-white hover:bg-brand-navy-hover"
                      >
                        Salvar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {credentialsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {credentialsModal.isReset ? 'Nova senha gerada' : 'Acesso do parceiro criado'}
                  </h2>
                  <p className="text-xs text-slate-500">{credentialsModal.partnerName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCredentialsModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Link de acesso
                </p>
                <p className="mt-0.5 break-all text-xs font-medium text-brand-navy">
                  {window.location.origin}/login
                </p>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  E-mail de login
                </p>
                <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {credentialsModal.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCredentials('email')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-brand-navy hover:bg-slate-100"
                  >
                    {copiedField === 'email' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copiar
                  </button>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Senha inicial
                </p>
                <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <code className="font-mono text-sm font-bold tracking-wide text-slate-900">
                    {credentialsModal.initialPassword}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyCredentials('password')}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-brand-navy hover:bg-slate-100"
                  >
                    {copiedField === 'password' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    Copiar
                  </button>
                </div>
              </div>
            </div>

            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Por segurança, esta senha é exibida apenas agora. Copie e envie ao parceiro — caso precise depois, você pode gerar uma nova pelo ícone de chave na tabela.
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void handleCopyCredentials('all')}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-brand-red px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-red-hover"
              >
                {copiedField === 'all' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>Copiar link, e-mail e senha</span>
              </button>
              <button
                type="button"
                onClick={() => setCredentialsModal(null)}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Fechar
              </button>
            </div>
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
