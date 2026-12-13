import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { formatCurrencyBrl, formatDateTimeBr } from '@/utils/masks';

interface PartnerFinanceResponse {
  balances: {
    totalGenerated: number;
    pendingBalance: number;
    availableBalance: number;
    totalPaid: number;
  };
  ledger: Array<{
    id: string;
    description: string;
    amount: string;
    entryType: string;
    createdAt: string;
  }>;
  payouts: Array<{
    id: string;
    protocol: string;
    amount: string;
    status: string;
    receiptUrl?: string | null;
    rejectionReason?: string | null;
    createdAt: string;
  }>;
  bank: {
    bankHolderName?: string | null;
    bankName?: string | null;
    bankAgency?: string | null;
    bankAccount?: string | null;
    pixKey?: string | null;
  } | null;
}

const PAYOUT_LABELS: Record<string, string> = {
  REQUESTED: 'Solicitação realizada',
  IN_ANALYSIS: 'Em análise',
  APPROVED: 'Aprovada',
  PAID: 'Pagamento realizado',
  REJECTED: 'Recusada',
  CANCELLED: 'Cancelada',
};

export function FinanceiroParceiro() {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('');
  const [showRequestBox, setShowRequestBox] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  const query = useQuery({
    queryKey: ['partner', 'finance'],
    queryFn: async () => {
      const { data } = await api.get<PartnerFinanceResponse>('/api/partner/finance');
      return data;
    },
  });

  const b = query.data?.balances;
  const bank = query.data?.bank;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Financeiro</h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe seus ganhos, extrato financeiro e solicite o recebimento do seu saldo disponível.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowRequestBox((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-brand-red-hover"
        >
          <ArrowUpRight className="h-4 w-4" />
          <span>SOLICITAR MEU REPASSE</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total gerado</p>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyBrl(b?.totalGenerated ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saldo pendente</p>
          <p className="mt-2 text-2xl font-bold text-amber-700 tabular-nums">
            {formatCurrencyBrl(b?.pendingBalance ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5">
          <p className="text-xs font-medium text-emerald-900">Saldo disponível</p>
          <p className="mt-2 text-2xl font-bold text-status-positive tabular-nums">
            {formatCurrencyBrl(b?.availableBalance ?? 0)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total recebido</p>
          <p className="mt-2 text-2xl font-bold text-brand-navy tabular-nums">
            {formatCurrencyBrl(b?.totalPaid ?? 0)}
          </p>
        </div>
      </div>

      {showRequestBox && (
        <div className="space-y-4 rounded-xl border border-brand-navy/20 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Solicitar recebimento</h2>
          <p className="text-xs text-slate-600">
            Saldo disponível: <strong className="tabular-nums">{formatCurrencyBrl(b?.availableBalance ?? 0)}</strong> • Conta de destino:{' '}
            <strong>
              {bank?.pixKey
                ? `Pix (${bank.pixKey})`
                : bank?.bankName
                  ? `${bank.bankName} Ag ${bank.bankAgency} Cc ${bank.bankAccount}`
                  : 'Cadastre seus dados bancários em Minha Conta'}
            </strong>
          </p>
          <div className="flex flex-wrap gap-3">
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Valor que deseja receber (R$)"
              className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
            />
            <button
              type="button"
              disabled={!amount || Number(amount) <= 0}
              onClick={() =>
                setConfirmState({
                  open: true,
                  title: 'Confirmar solicitação de repasse?',
                  description: `O valor de ${formatCurrencyBrl(Number(amount))} será reservado do seu saldo disponível e encaminhado para análise financeira com número de protocolo.`,
                  confirmLabel: 'Confirmar solicitação',
                  variant: 'primary',
                  action: async () => {
                    try {
                      const { data } = await api.post<{ payout: { protocol: string } }>(
                        '/api/partner/finance/payouts',
                        { amount: Number(amount) }
                      );
                      toast.success(`Solicitação enviada! Protocolo: ${data.payout.protocol}`);
                      setAmount('');
                      setShowRequestBox(false);
                      void queryClient.invalidateQueries({ queryKey: ['partner', 'finance'] });
                    } catch (err) {
                      toast.error(getFriendlyErrorMessage(err));
                    }
                  },
                })
              }
              className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white hover:bg-brand-navy-hover disabled:opacity-50"
            >
              Confirmar envio
            </button>
          </div>
        </div>
      )}

      {/* Histórico de Solicitações de Repasse */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">Minhas solicitações de repasse</h2>
        </div>
        {!query.data?.payouts.length ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Você ainda não realizou solicitações de repasse.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Protocolo</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3 text-right">Valor</th>
                <th className="px-4 py-3">Situação</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {query.data.payouts.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-navy">
                    {p.protocol}
                  </td>
                  <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                    {formatDateTimeBr(p.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatCurrencyBrl(p.amount)}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-700">
                    {PAYOUT_LABELS[p.status] || p.status}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {p.status === 'REQUESTED' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: `Cancelar solicitação ${p.protocol}?`,
                            description: 'O valor reservado voltará imediatamente para seu saldo disponível.',
                            confirmLabel: 'Cancelar solicitação',
                            variant: 'warning',
                            action: async () => {
                              await api.post(`/api/partner/finance/payouts/${p.id}/cancel`);
                              toast.success('Solicitação cancelada e saldo devolvido.');
                              void queryClient.invalidateQueries({ queryKey: ['partner', 'finance'] });
                            },
                          })
                        }
                        className="text-xs font-medium text-brand-red hover:underline"
                      >
                        Cancelar
                      </button>
                    ) : p.receiptUrl ? (
                      <a
                        href={p.receiptUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-medium text-brand-navy hover:underline"
                      >
                        Comprovante
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Extrato Financeiro */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">Extrato financeiro</h2>
        </div>
        {!query.data?.ledger.length ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Nenhum lançamento registrado ainda.
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Descrição</th>
                <th className="px-4 py-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {query.data.ledger.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                    {formatDateTimeBr(l.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-slate-800">{l.description}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                    {formatCurrencyBrl(l.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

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
