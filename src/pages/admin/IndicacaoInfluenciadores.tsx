import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Link2,
  Megaphone,
  Plus,
  Share2,
  Tag,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { formatPercentage, maskCpf, maskPhone, onlyDigits } from '@/utils/masks';

interface InfluencerPartner {
  id: string;
  type: 'INFLUENCER' | 'REFERRAL';
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'INFO_REQUESTED';
  operationalStatus: 'ACTIVE' | 'SUSPENDED' | 'ONBOARDING' | 'ARCHIVED';
  responsibleName: string;
  responsibleCpf: string;
  responsibleEmail: string;
  responsiblePhone: string;
  artisticName?: string | null;
  channelName?: string | null;
  category?: string | null;
  contentSegment?: string | null;
  socialChannels: Array<{
    id: string;
    networkType: string;
    channelName: string;
    profileUrl: string;
    username?: string | null;
    followersCount?: number | null;
  }>;
  coupons: Array<{ id: string; code: string; isActive: boolean; currentUses: number }>;
  referralLinks: Array<{ id: string; slug: string; isActive: boolean }>;
  _count: { clients: number; queries: number };
}

interface CouponItem {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED';
  discountValue: string;
  commissionType?: 'PERCENTAGE' | 'FIXED' | null;
  commissionValue?: string | null;
  currentUses: number;
  maxUses?: number | null;
  isActive: boolean;
  partner?: { id: string; responsibleName: string; artisticName?: string | null } | null;
}

export function IndicacaoInfluenciadores() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'influencers' | 'approvals' | 'coupons'>('influencers');

  // Form Influenciador
  const [showPartnerForm, setShowPartnerForm] = useState(false);
  const [partnerForm, setPartnerForm] = useState({
    responsibleName: '',
    responsibleCpf: '',
    responsibleEmail: '',
    responsiblePhone: '',
    artisticName: '',
    channelName: '',
    category: '',
    contentSegment: '',
  });

  // Form Rede Social
  const [channelPartnerId, setChannelPartnerId] = useState<string | null>(null);
  const [channelForm, setChannelForm] = useState({
    networkType: 'INSTAGRAM',
    channelName: '',
    profileUrl: '',
    username: '',
    followersCount: '',
  });

  // Form Cupom
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: '',
    partnerId: '',
    discountType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    discountValue: '',
    commissionType: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    commissionValue: '',
    maxUses: '',
  });

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  const influencersQuery = useQuery({
    queryKey: ['admin', 'influencers'],
    queryFn: async () => {
      const { data } = await api.get<{ partners: InfluencerPartner[] }>('/api/admin/partners', {
        params: { type: 'INFLUENCER' },
      });
      return data.partners;
    },
  });

  const couponsQuery = useQuery({
    queryKey: ['admin', 'coupons'],
    queryFn: async () => {
      const { data } = await api.get<{ coupons: CouponItem[] }>('/api/admin/coupons');
      return data.coupons;
    },
  });

  const createPartnerMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/admin/partners', {
        type: 'INFLUENCER',
        responsibleName: partnerForm.responsibleName,
        responsibleCpf: onlyDigits(partnerForm.responsibleCpf),
        responsibleEmail: partnerForm.responsibleEmail,
        responsiblePhone: onlyDigits(partnerForm.responsiblePhone),
        artisticName: partnerForm.artisticName || null,
        channelName: partnerForm.channelName || null,
        category: partnerForm.category || null,
        contentSegment: partnerForm.contentSegment || null,
      });
    },
    onSuccess: () => {
      toast.success('Influenciador cadastrado com sucesso.');
      setShowPartnerForm(false);
      setPartnerForm({
        responsibleName: '',
        responsibleCpf: '',
        responsibleEmail: '',
        responsiblePhone: '',
        artisticName: '',
        channelName: '',
        category: '',
        contentSegment: '',
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const addChannelMutation = useMutation({
    mutationFn: async () => {
      if (!channelPartnerId) return;
      await api.post(`/api/admin/partners/${channelPartnerId}/social-channels`, {
        networkType: channelForm.networkType,
        channelName: channelForm.channelName,
        profileUrl: channelForm.profileUrl,
        username: channelForm.username || null,
        followersCount: channelForm.followersCount ? Number(channelForm.followersCount) : null,
      });
    },
    onSuccess: () => {
      toast.success('Canal social adicionado.');
      setChannelPartnerId(null);
      setChannelForm({
        networkType: 'INSTAGRAM',
        channelName: '',
        profileUrl: '',
        username: '',
        followersCount: '',
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const createCouponMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/admin/coupons', {
        code: couponForm.code.toUpperCase(),
        partnerId: couponForm.partnerId || null,
        discountType: couponForm.discountType,
        discountValue: Number(couponForm.discountValue),
        commissionType: couponForm.commissionValue ? couponForm.commissionType : null,
        commissionValue: couponForm.commissionValue ? Number(couponForm.commissionValue) : null,
        maxUses: couponForm.maxUses ? Number(couponForm.maxUses) : null,
      });
    },
    onSuccess: () => {
      toast.success('Cupom cadastrado com sucesso.');
      setShowCouponForm(false);
      setCouponForm({
        code: '',
        partnerId: '',
        discountType: 'PERCENTAGE',
        discountValue: '',
        commissionType: 'PERCENTAGE',
        commissionValue: '',
        maxUses: '',
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const pendingApprovals =
    influencersQuery.data?.filter(
      (p) => p.approvalStatus === 'PENDING' || p.approvalStatus === 'INFO_REQUESTED'
    ) || [];

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Indicação e Influenciadores</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie influenciadores, canais de divulgação, fila de aprovação, cupons e links exclusivos.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'influencers', label: 'Influenciadores e Parceiros', icon: Megaphone },
          { id: 'approvals', label: `Fila de Aprovação (${pendingApprovals.length})`, icon: UserCheck },
          { id: 'coupons', label: 'Cupons e Links', icon: Tag },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${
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

      {activeTab === 'influencers' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowPartnerForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Novo influenciador</span>
            </button>
          </div>

          {showPartnerForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createPartnerMutation.mutate();
              }}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h2 className="text-base font-semibold text-slate-900">Cadastrar influenciador ou parceiro</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <input
                  required
                  value={partnerForm.responsibleName}
                  onChange={(e) => setPartnerForm({ ...partnerForm, responsibleName: e.target.value })}
                  placeholder="Nome completo *"
                  className={inputClass}
                />
                <input
                  required
                  value={partnerForm.responsibleCpf}
                  onChange={(e) =>
                    setPartnerForm({ ...partnerForm, responsibleCpf: maskCpf(e.target.value) })
                  }
                  placeholder="CPF *"
                  className={`${inputClass} tabular-nums`}
                />
                <input
                  type="email"
                  required
                  value={partnerForm.responsibleEmail}
                  onChange={(e) => setPartnerForm({ ...partnerForm, responsibleEmail: e.target.value })}
                  placeholder="E-mail *"
                  className={inputClass}
                />
                <input
                  required
                  value={partnerForm.responsiblePhone}
                  onChange={(e) =>
                    setPartnerForm({ ...partnerForm, responsiblePhone: maskPhone(e.target.value) })
                  }
                  placeholder="Telefone / WhatsApp *"
                  className={`${inputClass} tabular-nums`}
                />
                <input
                  value={partnerForm.artisticName}
                  onChange={(e) => setPartnerForm({ ...partnerForm, artisticName: e.target.value })}
                  placeholder="Nome artístico"
                  className={inputClass}
                />
                <input
                  value={partnerForm.channelName}
                  onChange={(e) => setPartnerForm({ ...partnerForm, channelName: e.target.value })}
                  placeholder="Nome do canal principal"
                  className={inputClass}
                />
                <input
                  value={partnerForm.category}
                  onChange={(e) => setPartnerForm({ ...partnerForm, category: e.target.value })}
                  placeholder="Categoria (ex.: Automotivo)"
                  className={inputClass}
                />
                <input
                  value={partnerForm.contentSegment}
                  onChange={(e) => setPartnerForm({ ...partnerForm, contentSegment: e.target.value })}
                  placeholder="Segmento (ex.: Seminovos)"
                  className={inputClass}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPartnerForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white"
                >
                  Salvar parceiro
                </button>
              </div>
            </form>
          )}

          {channelPartnerId && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addChannelMutation.mutate();
              }}
              className="space-y-3 rounded-xl border border-brand-navy/20 bg-slate-50 p-4"
            >
              <h3 className="text-sm font-semibold text-slate-900">Adicionar rede social / canal</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
                <select
                  value={channelForm.networkType}
                  onChange={(e) => setChannelForm({ ...channelForm, networkType: e.target.value })}
                  className={inputClass}
                >
                  <option value="INSTAGRAM">Instagram</option>
                  <option value="YOUTUBE">YouTube</option>
                  <option value="TIKTOK">TikTok</option>
                  <option value="FACEBOOK">Facebook</option>
                  <option value="SITE">Site</option>
                  <option value="BLOG">Blog</option>
                  <option value="OUTRA">Outra</option>
                </select>
                <input
                  required
                  value={channelForm.channelName}
                  onChange={(e) => setChannelForm({ ...channelForm, channelName: e.target.value })}
                  placeholder="Nome do canal *"
                  className={inputClass}
                />
                <input
                  type="url"
                  required
                  value={channelForm.profileUrl}
                  onChange={(e) => setChannelForm({ ...channelForm, profileUrl: e.target.value })}
                  placeholder="https://... *"
                  className={inputClass}
                />
                <input
                  value={channelForm.username}
                  onChange={(e) => setChannelForm({ ...channelForm, username: e.target.value })}
                  placeholder="@usuario"
                  className={inputClass}
                />
                <input
                  type="number"
                  min="0"
                  value={channelForm.followersCount}
                  onChange={(e) => setChannelForm({ ...channelForm, followersCount: e.target.value })}
                  placeholder="Seguidores"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setChannelPartnerId(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-navy px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Adicionar canal
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {!influencersQuery.data?.length ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                Nenhum influenciador ou parceiro de indicação cadastrado.
              </div>
            ) : (
              influencersQuery.data.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {p.artisticName || p.responsibleName}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {p.responsibleName} • {p.responsibleEmail} • {maskPhone(p.responsiblePhone)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChannelPartnerId(p.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>+ Rede social</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: `Excluir ou arquivar "${p.artisticName || p.responsibleName}"?`,
                            description:
                              'Se o parceiro já tiver indicações ou comissões, ele será arquivado para preservar o histórico.',
                            confirmLabel: 'Confirmar',
                            variant: 'danger',
                            action: async () => {
                              const { data } = await api.delete<{ message: string }>(
                                `/api/admin/partners/${p.id}`
                              );
                              toast.success(data.message);
                              void queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
                            },
                          })
                        }
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-brand-red"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {p.socialChannels.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {p.socialChannels.map((ch) => (
                        <div
                          key={ch.id}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs"
                        >
                          <span className="font-semibold text-brand-navy">{ch.networkType}</span>
                          <a
                            href={ch.profileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-700 hover:underline"
                          >
                            {ch.channelName} {ch.username ? `(${ch.username})` : ''}
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                open: true,
                                title: `Remover canal "${ch.channelName}"?`,
                                description: 'Esta rede social será removida do cadastro do influenciador.',
                                confirmLabel: 'Remover canal',
                                variant: 'danger',
                                action: async () => {
                                  await api.delete(
                                    `/api/admin/partners/${p.id}/social-channels/${ch.id}`
                                  );
                                  toast.success('Canal removido.');
                                  void queryClient.invalidateQueries({
                                    queryKey: ['admin', 'influencers'],
                                  });
                                },
                              })
                            }
                            className="text-slate-400 hover:text-brand-red"
                            aria-label="Remover canal"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'approvals' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          {!pendingApprovals.length ? (
            <p className="text-center text-sm text-slate-500">
              Nenhuma solicitação pendente na fila de aprovação.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {pendingApprovals.map((p) => (
                <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold text-slate-900">{p.artisticName || p.responsibleName}</p>
                    <p className="text-xs text-slate-500">{p.responsibleEmail}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `Aprovar parceiro "${p.responsibleName}"?`,
                          description: 'O parceiro será liberado para gerar links, cupons e acompanhar comissões.',
                          confirmLabel: 'Aprovar parceiro',
                          variant: 'primary',
                          action: async () => {
                            await api.put(`/api/admin/partners/${p.id}`, {
                              approvalStatus: 'APPROVED',
                              operationalStatus: 'ACTIVE',
                            });
                            toast.success('Parceiro aprovado.');
                            void queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Aprovar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `Recusar solicitação de "${p.responsibleName}"?`,
                          description: 'A solicitação será marcada como recusada e registrada na auditoria.',
                          confirmLabel: 'Recusar',
                          variant: 'danger',
                          action: async () => {
                            await api.put(`/api/admin/partners/${p.id}`, {
                              approvalStatus: 'REJECTED',
                              operationalStatus: 'SUSPENDED',
                            });
                            toast.success('Solicitação recusada.');
                            void queryClient.invalidateQueries({ queryKey: ['admin', 'influencers'] });
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-red px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-red-hover"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Recusar</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'coupons' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowCouponForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Novo cupom</span>
            </button>
          </div>

          {showCouponForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createCouponMutation.mutate();
              }}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-base font-semibold text-slate-900">Criar cupom de desconto / indicação</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <input
                  required
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                  placeholder="Código do cupom *"
                  className={inputClass}
                />
                <select
                  value={couponForm.partnerId}
                  onChange={(e) => setCouponForm({ ...couponForm, partnerId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Sem vínculo de parceiro</option>
                  {influencersQuery.data?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.artisticName || p.responsibleName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.1"
                  required
                  value={couponForm.discountValue}
                  onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                  placeholder="Desconto cliente (%) *"
                  className={`${inputClass} tabular-nums`}
                />
                <input
                  type="number"
                  step="0.1"
                  value={couponForm.commissionValue}
                  onChange={(e) => setCouponForm({ ...couponForm, commissionValue: e.target.value })}
                  placeholder="Comissão indicador (%)"
                  className={`${inputClass} tabular-nums`}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCouponForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white"
                >
                  Salvar cupom
                </button>
              </div>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {!couponsQuery.data?.length ? (
              <div className="p-10 text-center text-sm text-slate-500">
                <Link2 className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                Nenhum cupom ou link de indicação cadastrado.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Código</th>
                    <th className="px-4 py-3">Parceiro</th>
                    <th className="px-4 py-3 text-right">Desconto</th>
                    <th className="px-4 py-3 text-right">Comissão</th>
                    <th className="px-4 py-3 text-right">Usos</th>
                    <th className="px-4 py-3">Situação</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {couponsQuery.data.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono font-semibold text-brand-navy">{c.code}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {c.partner?.artisticName || c.partner?.responsibleName || 'Campanha direta'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatPercentage(c.discountValue)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {c.commissionValue ? formatPercentage(c.commissionValue) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {c.currentUses}
                        {c.maxUses ? ` / ${c.maxUses}` : ''}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            c.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {c.isActive ? 'Ativo' : 'Suspenso'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              open: true,
                              title: `Excluir cupom "${c.code}"?`,
                              description: 'O código deixará de funcionar imediatamente em novas consultas.',
                              confirmLabel: 'Excluir cupom',
                              variant: 'danger',
                              action: async () => {
                                await api.delete(`/api/admin/coupons/${c.id}`);
                                toast.success('Cupom excluído.');
                                void queryClient.invalidateQueries({ queryKey: ['admin', 'coupons'] });
                              },
                            })
                          }
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-brand-red"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
