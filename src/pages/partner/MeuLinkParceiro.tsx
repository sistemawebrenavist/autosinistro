import { useQuery } from '@tanstack/react-query';
import { Copy, ExternalLink, Link2, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { formatCurrencyBrl } from '@/utils/masks';

interface ReferralResponse {
  partner: { type: string; siteName?: string | null; customDomain?: string | null };
  links: Array<{
    id: string;
    slug: string;
    coupon?: { code: string; isActive: boolean } | null;
    _count: { visits: number };
  }>;
  stats: {
    visits: number;
    signups: number;
    queriesCount: number;
    totalGenerated: number;
    partnerShare: number;
  };
}

export function MeuLinkParceiro() {
  const query = useQuery({
    queryKey: ['partner', 'referral-link'],
    queryFn: async () => {
      const { data } = await api.get<ReferralResponse>('/api/partner/referral-link');
      return data;
    },
  });

  const data = query.data;
  const firstLink = data?.links[0];
  const referralUrl = firstLink
    ? `https://autosinistros.com.br/?ref=${firstLink.slug}`
    : data?.partner.customDomain
      ? `https://${data.partner.customDomain}`
      : '';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Meu Link de Indicação</h1>
        <p className="mt-1 text-sm text-slate-600">
          Compartilhe seu endereço exclusivo e acompanhe acessos, cadastros e resultados financeiros.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Link2 className="h-4 w-4 text-brand-red" />
          <span>Seu endereço exclusivo</span>
        </div>

        {!referralUrl ? (
          <p className="mt-3 text-sm text-slate-500">
            Seu link exclusivo ou domínio próprio ainda está sendo configurado pela equipe AutoSinistros.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                readOnly
                value={referralUrl}
                className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2.5 font-mono text-sm text-slate-900"
              />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(referralUrl);
                  toast.success('Link copiado!');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-brand-navy-hover"
              >
                <Copy className="h-4 w-4" />
                <span>Copiar link</span>
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Consulte o histórico veicular antes de fechar negócio: ${referralUrl}`)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp</span>
              </a>
              <a
                href={referralUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-4 w-4" />
                <span>Visualizar site</span>
              </a>
            </div>

            {firstLink?.coupon && (
              <p className="text-xs text-slate-600">
                Código de desconto vinculado:{' '}
                <strong className="rounded bg-slate-100 px-2 py-0.5 font-mono text-brand-navy">
                  {firstLink.coupon.code}
                </strong>
              </p>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Acessos</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {data?.stats.visits ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Cadastros originados</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {data?.stats.signups ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Consultas realizadas</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {data?.stats.queriesCount ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Sua participação</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-status-positive">
            {formatCurrencyBrl(data?.stats.partnerShare ?? 0)}
          </p>
        </div>
      </div>
    </div>
  );
}
