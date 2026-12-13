import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  Receipt,
  Wallet,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import {
  formatCurrencyBrl,
  formatDateBr,
  formatDateTimeBr,
  maskCpfCnpj,
} from '@/utils/masks';

interface FinanceSummary {
  totalQueries: number;
  grossRevenue: number;
  platformRevenue: number;
  partnerCommissions: number;
  queryInternalCosts: number;
  avgQueryCost: number;
  operationalResult: number;
  payoutsPaidAmount: number;
  payoutsPendingAmount: number;
  payoutsPendingCount: number;
  receivablesAmount: number;
  receivablesCount: number;
}

interface PayoutItem {
  id: string;
  protocol: string;
  amount: string;
  status: 'REQUESTED' | 'IN_ANALYSIS' | 'APPROVED' | 'PAID' | 'REJECTED' | 'CANCELLED';
  receiptUrl?: string | null;
  rejectionReason?: string | null;
  bankSnapshotJson?: {
    holderName?: string;
    bankName?: string;
    bankAgency?: string;
    bankAccount?: string;
    pixKey?: string;
  };
  createdAt: string;
  paidAt?: string | null;
  partner: {
    id: string;
    type: string;
    siteName?: string | null;
    artisticName?: string | null;
    responsibleName: string;
  };
}

interface InvoiceItem {
  id: string;
  cycleStart: string;
  cycleEnd: string;
  dueDate: string;
  totalQueries: number;
  totalAmount: string;
  status: 'OPEN' | 'CLOSED' | 'PAID' | 'OVERDUE' | 'CANCELLED';
  client: { id: string; name: string; document: string };
}

const PAYOUT_STATUS_MAP: Record<PayoutItem['status'], { label: string; cls: string }> = {
  REQUESTED: { label: 'Solicitado', cls: 'bg-blue-50 text-blue-700' },
  IN_ANALYSIS: { label: 'Em análise', cls: 'bg-amber-50 text-amber-800' },
  APPROVED: { label: 'Aprovado', cls: 'bg-indigo-50 text-indigo-700' },
  PAID: { label: 'Pago', cls: 'bg-emerald-50 text-emerald-700' },
  REJECTED: { label: 'Recusado', cls: 'bg-red-50 text-red-700' },
  CANCELLED: { label: 'Cancelado', cls: 'bg-slate-100 text-slate-600' },
};

const INVOICE_STATUS_MAP: Record<InvoiceItem['status'], { label: string; cls: string }> = {
  OPEN: { label: 'Em aberto', cls: 'bg-blue-50 text-blue-700' },
  CLOSED: { label: 'Fechada', cls: 'bg-amber-50 text-amber-800' },
  PAID: { label: 'Paga', cls: 'bg-emerald-50 text-emerald-700' },
  OVERDUE: { label: 'Em atraso', cls: 'bg-red-50 text-red-700' },
  CANCELLED: { label: 'Cancelada', cls: 'bg-slate-100 text-slate-600' },
};

export function Financeiro() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'overview' | 'payouts' | 'invoices' | 'payments' | 'ledger'>('overview');

  // Form gerar fatura pós-pago
  const [showInvoiceForm, setShowInvoiceForm] = useState(false);
  const [invForm, setInvForm] = useState({
    clientId: '',
    cycleStart: '',
    cycleEnd: '',
    dueDate: '',
    notes: '',
  });

  // Comprovante de pagamento de repasse
  const [payingPayout, setPayingPayout] = useState<PayoutItem | null>(null);
  const [receiptUrl, setReceiptUrl] = useState('');

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    requireReason?: boolean;
    action: (reason?: string) => Promise<void>;
  } | null>(null);

  const summaryQuery = useQuery({
    queryKey: ['admin', 'finance', 'summary'],
    queryFn: async () => {
      const { data } = await api.get<{ summary: FinanceSummary }>('/api/admin/finance/summary');
      return data.summary;
    },
  });

  const payoutsQuery = useQuery({
    queryKey: ['admin', 'finance', 'payouts'],
    queryFn: async () => {
      const { data } = await api.get<{ payouts: PayoutItem[] }>('/api/admin/finance/payouts');
      return data.payouts;
    },
  });

  const invoicesQuery = useQuery({
    queryKey: ['admin', 'finance', 'invoices'],
    queryFn: async () => {
      const { data } = await api.get<{ invoices: InvoiceItem[] }>('/api/admin/finance/invoices');
      return data.invoices;
    },
  });

  const postPaidClientsQuery = useQuery({
    queryKey: ['admin', 'clients', 'post-paid'],
    queryFn: async () => {
      const { data } = await api.get<{ clients: Array<{ id: string; name: string }> }>(
        '/api/admin/clients',
        { params: { billingMode: 'POST_PAID' } }
      );
      return data.clients;
    },
  });

  const paymentsQuery = useQuery({
    queryKey: ['admin', 'finance', 'payments'],
    enabled: tab === 'payments',
    queryFn: async () => {
      const { data } = await api.get<{
        payments: Array<{
          id: string;
          orderNsu: string;
          method: string;
          amount: string;
          status: string;
          createdAt: string;
          client: { name: string };
        }>;
      }>('/api/admin/finance/payments');
      return data.payments;
    },
  });

  const ledgerQuery = useQuery({
    queryKey: ['admin', 'finance', 'ledger'],
    enabled: tab === 'ledger',
    queryFn: async () => {
      const { data } = await api.get<{
        entries: Array<{
          id: string;
          ownerType: string;
          entryType: string;
          amount: string;
          balanceAfter: string;
          description: string;
          createdAt: string;
          client?: { name: string } | null;
          partner?: { siteName?: string | null; responsibleName: string } | null;
        }>;
      }>('/api/admin/finance/ledger');
      return data.entries;
    },
  });

  const createInvoiceMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/admin/finance/invoices', {
        clientId: invForm.clientId,
        cycleStart: invForm.cycleStart,
        cycleEnd: invForm.cycleEnd,
        dueDate: invForm.dueDate,
        notes: invForm.notes || null,
      });
    },
    onSuccess: () => {
      toast.success('Fatura gerada com sucesso.');
      setShowInvoiceForm(false);
      setInvForm({ clientId: '', cycleStart: '', cycleEnd: '', dueDate: '', notes: '' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'finance', 'invoices'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'finance', 'summary'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none focus:ring-2 focus:ring-brand-navy/20';

  const s = summaryQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Financeiro</h1>
        <p className="mt-1 text-sm text-slate-600">
          Centralize faturamento, recebimentos, faturas pós-pagas, custos de fornecedores e repasses aos parceiros.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'overview', label: 'Visão Financeira', icon: Wallet },
          {
            id: 'payouts',
            label: `Pagamentos e Repasses (${s?.payoutsPendingCount ?? 0})`,
            icon: ArrowUpRight,
          },
          { id: 'invoices', label: 'Faturas e Cobranças', icon: FileText },
          { id: 'payments', label: 'Recebimentos', icon: ArrowDownLeft },
          { id: 'ledger', label: 'Extrato de Lançamentos', icon: Receipt },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${
                tab === item.id
                  ? 'bg-brand-navy text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Faturamento bruto</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrencyBrl(s?.grossRevenue ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">{s?.totalQueries ?? 0} consultas concluídas</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Receita da plataforma</p>
              <p className="mt-2 text-2xl font-bold text-brand-navy tabular-nums">
                {formatCurrencyBrl(s?.platformRevenue ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">Líquida da participação de parceiros</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Repasses aos parceiros</p>
              <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
                {formatCurrencyBrl(s?.payoutsPendingAmount ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pendentes • Já pagos: {formatCurrencyBrl(s?.payoutsPaidAmount ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-amber-900">Custo das consultas</p>
                <Lock className="h-3.5 w-3.5 text-amber-700" />
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrencyBrl(s?.queryInternalCosts ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Custo médio: {formatCurrencyBrl(s?.avgQueryCost ?? 0)} / consulta
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Resultado operacional líquido</p>
              <p
                className={`mt-2 text-2xl font-bold tabular-nums ${
                  (s?.operationalResult ?? 0) >= 0 ? 'text-status-positive' : 'text-status-negative'
                }`}
              >
                {formatCurrencyBrl(s?.operationalResult ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Contas a receber (Faturas pós-pagas)</p>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCurrencyBrl(s?.receivablesAmount ?? 0)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {s?.receivablesCount ?? 0} fatura(s) em aberto ou atraso
              </p>
            </div>
          </div>
        </div>
      )}

      {tab === 'payouts' && (
        <div className="space-y-4">
          {payingPayout && (
            <div className="space-y-3 rounded-xl border border-brand-navy/20 bg-slate-50 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Registrar pagamento realizado — Protocolo {payingPayout.protocol} (
                {formatCurrencyBrl(payingPayout.amount)})
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="url"
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                  placeholder="URL do comprovante de transferência/Pix (opcional)"
                  className={`${inputClass} sm:col-span-2`}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPayingPayout(null);
                      setReceiptUrl('');
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        open: true,
                        title: `Confirmar pagamento do protocolo ${payingPayout.protocol}?`,
                        description: `O valor de ${formatCurrencyBrl(payingPayout.amount)} será liquidado definitivamente e registrado na auditoria.`,
                        confirmLabel: 'Confirmar pagamento',
                        variant: 'primary',
                        action: async () => {
                          await api.patch(`/api/admin/finance/payouts/${payingPayout.id}/mark-paid`, {
                            receiptUrl: receiptUrl.trim() || null,
                          });
                          toast.success('Pagamento registrado com sucesso.');
                          setPayingPayout(null);
                          setReceiptUrl('');
                          void queryClient.invalidateQueries({ queryKey: ['admin', 'finance'] });
                        },
                      })
                    }
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Confirmar pagamento
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {!payoutsQuery.data?.length ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Nenhuma solicitação de repasse registrada ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Protocolo / Data</th>
                      <th className="px-4 py-3">Beneficiário</th>
                      <th className="px-4 py-3">Conta / Pix</th>
                      <th className="px-4 py-3 text-right">Valor</th>
                      <th className="px-4 py-3">Situação</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {payoutsQuery.data.map((p) => {
                      const st = PAYOUT_STATUS_MAP[p.status];
                      const canAct = ['REQUESTED', 'IN_ANALYSIS', 'APPROVED'].includes(p.status);
                      return (
                        <tr key={p.id}>
                          <td className="px-4 py-3">
                            <p className="font-mono text-xs font-semibold text-brand-navy">
                              {p.protocol}
                            </p>
                            <p className="text-xs text-slate-500">{formatDateTimeBr(p.createdAt)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {p.partner.siteName || p.partner.artisticName || p.partner.responsibleName}
                            </p>
                            <p className="text-xs text-slate-500">{p.partner.type}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {p.bankSnapshotJson?.pixKey
                              ? `Pix: ${p.bankSnapshotJson.pixKey}`
                              : p.bankSnapshotJson?.bankName
                                ? `${p.bankSnapshotJson.bankName} Ag ${p.bankSnapshotJson.bankAgency} Cc ${p.bankSnapshotJson.bankAccount}`
                                : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                            {formatCurrencyBrl(p.amount)}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {canAct ? (
                              <div className="inline-flex items-center gap-1">
                                {p.status !== 'APPROVED' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmState({
                                        open: true,
                                        title: `Aprovar repasse ${p.protocol}?`,
                                        description: `A solicitação de ${formatCurrencyBrl(p.amount)} será marcada como aprovada para transferência.`,
                                        confirmLabel: 'Aprovar',
                                        variant: 'primary',
                                        action: async () => {
                                          await api.patch(
                                            `/api/admin/finance/payouts/${p.id}/approve`
                                          );
                                          toast.success('Solicitação aprovada.');
                                          void queryClient.invalidateQueries({
                                            queryKey: ['admin', 'finance'],
                                          });
                                        },
                                      })
                                    }
                                    className="rounded-lg p-1.5 text-indigo-700 hover:bg-indigo-50"
                                    title="Aprovar"
                                  >
                                    <CheckCircle2 className="h-4 w-4" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setPayingPayout(p)}
                                  className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  Marcar pago
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmState({
                                      open: true,
                                      title: `Recusar repasse ${p.protocol}?`,
                                      description:
                                        'O valor reservado será estornado automaticamente para o saldo disponível do parceiro.',
                                      confirmLabel: 'Recusar e estornar',
                                      variant: 'danger',
                                      requireReason: true,
                                      action: async (reason) => {
                                        await api.patch(`/api/admin/finance/payouts/${p.id}/reject`, {
                                          reason,
                                        });
                                        toast.success('Solicitação recusada e saldo estornado.');
                                        void queryClient.invalidateQueries({
                                          queryKey: ['admin', 'finance'],
                                        });
                                      },
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-brand-red hover:bg-red-50"
                                  title="Recusar"
                                >
                                  <XCircle className="h-4 w-4" />
                                </button>
                              </div>
                            ) : p.receiptUrl ? (
                              <a
                                href={p.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs font-medium text-brand-navy hover:underline"
                              >
                                Ver comprovante
                              </a>
                            ) : (
                              '—'
                            )}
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

      {tab === 'invoices' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowInvoiceForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
            >
              <Plus className="h-4 w-4" />
              <span>Gerar fatura pós-pago</span>
            </button>
          </div>

          {showInvoiceForm && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createInvoiceMutation.mutate();
              }}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <h2 className="text-base font-semibold text-slate-900">Nova fatura pós-paga</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <select
                  required
                  value={invForm.clientId}
                  onChange={(e) => setInvForm({ ...invForm, clientId: e.target.value })}
                  className={inputClass}
                >
                  <option value="">Selecione o cliente pós-pago *</option>
                  {postPaidClientsQuery.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  required
                  value={invForm.cycleStart}
                  onChange={(e) => setInvForm({ ...invForm, cycleStart: e.target.value })}
                  className={inputClass}
                />
                <input
                  type="date"
                  required
                  value={invForm.cycleEnd}
                  onChange={(e) => setInvForm({ ...invForm, cycleEnd: e.target.value })}
                  className={inputClass}
                />
                <input
                  type="date"
                  required
                  value={invForm.dueDate}
                  onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })}
                  className={inputClass}
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowInvoiceForm(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white"
                >
                  Gerar fatura
                </button>
              </div>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {!invoicesQuery.data?.length ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Nenhuma fatura pós-paga gerada ainda.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Cliente</th>
                      <th className="px-4 py-3">Período</th>
                      <th className="px-4 py-3">Vencimento</th>
                      <th className="px-4 py-3 text-right">Consultas</th>
                      <th className="px-4 py-3 text-right">Valor</th>
                      <th className="px-4 py-3">Situação</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invoicesQuery.data.map((inv) => {
                      const st = INVOICE_STATUS_MAP[inv.status];
                      return (
                        <tr key={inv.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{inv.client.name}</p>
                            <p className="text-xs text-slate-500">
                              {maskCpfCnpj(inv.client.document)}
                            </p>
                          </td>
                          <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                            {formatDateBr(inv.cycleStart)} a {formatDateBr(inv.cycleEnd)}
                          </td>
                          <td className="px-4 py-3 tabular-nums text-slate-700">
                            {formatDateBr(inv.dueDate)}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">{inv.totalQueries}</td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                            {formatCurrencyBrl(inv.totalAmount)}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${st.cls}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {inv.status === 'OPEN' && (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmState({
                                      open: true,
                                      title: 'Recalcular fatura em aberto?',
                                      description:
                                        'O total de consultas e o valor serão recalculados com base no consumo real do ciclo.',
                                      confirmLabel: 'Recalcular',
                                      variant: 'warning',
                                      action: async () => {
                                        await api.post(
                                          `/api/admin/finance/invoices/${inv.id}/recalculate`
                                        );
                                        toast.success('Fatura recalculada.');
                                        void queryClient.invalidateQueries({
                                          queryKey: ['admin', 'finance'],
                                        });
                                      },
                                    })
                                  }
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
                                  title="Recalcular"
                                >
                                  <RefreshCw className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmState({
                                      open: true,
                                      title: 'Confirmar recebimento desta fatura?',
                                      description: `A fatura de ${formatCurrencyBrl(inv.totalAmount)} será marcada como paga.`,
                                      confirmLabel: 'Registrar pagamento',
                                      variant: 'primary',
                                      action: async () => {
                                        await api.post(
                                          `/api/admin/finance/invoices/${inv.id}/mark-paid`
                                        );
                                        toast.success('Pagamento da fatura registrado.');
                                        void queryClient.invalidateQueries({
                                          queryKey: ['admin', 'finance'],
                                        });
                                      },
                                    })
                                  }
                                  className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                                >
                                  Baixar paga
                                </button>
                              </div>
                            )}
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

      {tab === 'payments' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {!paymentsQuery.data?.length ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhum recebimento registrado ainda.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Meio</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paymentsQuery.data.map((pay) => (
                  <tr key={pay.id}>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {formatDateTimeBr(pay.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{pay.client.name}</td>
                    <td className="px-4 py-3 text-slate-700">{pay.method}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrencyBrl(pay.amount)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{pay.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'ledger' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {!ledgerQuery.data?.length ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Nenhum lançamento financeiro registrado ainda.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Conta</th>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3 text-right">Saldo após</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ledgerQuery.data.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                      {formatDateTimeBr(entry.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {entry.client?.name ||
                        entry.partner?.siteName ||
                        entry.partner?.responsibleName ||
                        'Plataforma'}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{entry.description}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {formatCurrencyBrl(entry.amount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">
                      {formatCurrencyBrl(entry.balanceAfter)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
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
          requireReason={confirmState.requireReason}
          onConfirm={async (reason) => {
            await confirmState.action(reason);
            setConfirmState(null);
          }}
        />
      )}
    </div>
  );
}
