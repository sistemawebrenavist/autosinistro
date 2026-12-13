import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Headphones, HelpCircle, Megaphone, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { formatDateTimeBr } from '@/utils/masks';

const MARKETING_CATEGORIES = [
  'Carros seminovos',
  'Compra de veículos usados',
  'Cuidados antes de comprar',
  'Leilão e sinistros',
  'Segurança na compra',
  'Consulte antes de comprar',
];

export function MarketingSuporte() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'marketing' | 'tickets' | 'faq'>('marketing');

  const [assetForm, setAssetForm] = useState({
    title: '',
    category: MARKETING_CATEGORIES[0],
    imageUrl: '',
    suggestedCopy: '',
  });

  const [faqForm, setFaqForm] = useState({ question: '', answer: '', category: '' });
  const [replyByTicket, setReplyByTicket] = useState<Record<string, string>>({});

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    action: () => Promise<void>;
  } | null>(null);

  const assetsQuery = useQuery({
    queryKey: ['admin', 'marketing-assets'],
    queryFn: async () => {
      const { data } = await api.get<{
        assets: Array<{ id: string; title: string; category: string; imageUrl: string; suggestedCopy: string }>;
      }>('/api/admin/marketing-assets');
      return data.assets;
    },
  });

  const ticketsQuery = useQuery({
    queryKey: ['admin', 'support-tickets'],
    queryFn: async () => {
      const { data } = await api.get<{
        tickets: Array<{
          id: string;
          protocol: string;
          subject: string;
          status: string;
          updatedAt: string;
          partner: { siteName?: string | null; responsibleName: string };
          messages: Array<{ id: string; content: string; createdAt: string; sender: { name: string } }>;
        }>;
      }>('/api/admin/support/tickets');
      return data.tickets;
    },
  });

  const faqQuery = useQuery({
    queryKey: ['admin', 'faq'],
    queryFn: async () => {
      const { data } = await api.get<{
        items: Array<{ id: string; question: string; answer: string; category?: string | null }>;
      }>('/api/admin/faq');
      return data.items;
    },
  });

  const createAssetMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/admin/marketing-assets', assetForm);
    },
    onSuccess: () => {
      toast.success('Material de marketing publicado para os parceiros.');
      setAssetForm({ title: '', category: MARKETING_CATEGORIES[0], imageUrl: '', suggestedCopy: '' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'marketing-assets'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const createFaqMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/admin/faq', faqForm);
    },
    onSuccess: () => {
      toast.success('Pergunta frequente adicionada.');
      setFaqForm({ question: '', answer: '', category: '' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'faq'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Marketing e Suporte</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie a galeria de divulgação dos parceiros, responda chamados e mantenha as dúvidas frequentes.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'marketing', label: 'Materiais de Marketing', icon: Megaphone },
          { id: 'tickets', label: `Chamados (${ticketsQuery.data?.length ?? 0})`, icon: Headphones },
          { id: 'faq', label: 'Dúvidas Frequentes', icon: HelpCircle },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium ${
                tab === t.id ? 'bg-brand-navy text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'marketing' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createAssetMutation.mutate();
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-semibold text-slate-900">Publicar novo material</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                required
                value={assetForm.title}
                onChange={(e) => setAssetForm({ ...assetForm, title: e.target.value })}
                placeholder="Título da peça *"
                className={inputClass}
              />
              <select
                value={assetForm.category}
                onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
                className={inputClass}
              >
                {MARKETING_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="url"
                required
                value={assetForm.imageUrl}
                onChange={(e) => setAssetForm({ ...assetForm, imageUrl: e.target.value })}
                placeholder="URL da imagem *"
                className={inputClass}
              />
              <textarea
                required
                rows={2}
                value={assetForm.suggestedCopy}
                onChange={(e) => setAssetForm({ ...assetForm, suggestedCopy: e.target.value })}
                placeholder="Texto sugerido (o link exclusivo do parceiro será incluído automaticamente) *"
                className={`${inputClass} sm:col-span-3`}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
              >
                <Plus className="h-4 w-4" />
                <span>Publicar material</span>
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assetsQuery.data?.map((a) => (
              <div key={a.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <img src={a.imageUrl} alt={a.title} className="h-40 w-full object-cover" />
                <div className="p-4">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {a.category}
                  </span>
                  <h3 className="mt-1.5 font-semibold text-slate-900">{a.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{a.suggestedCopy}</p>
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          open: true,
                          title: `Excluir material "${a.title}"?`,
                          description: 'Esta peça deixará de aparecer na galeria de marketing dos parceiros.',
                          confirmLabel: 'Excluir material',
                          variant: 'danger',
                          action: async () => {
                            await api.delete(`/api/admin/marketing-assets/${a.id}`);
                            toast.success('Material excluído.');
                            void queryClient.invalidateQueries({
                              queryKey: ['admin', 'marketing-assets'],
                            });
                          },
                        })
                      }
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-brand-red"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'tickets' && (
        <div className="space-y-4">
          {!ticketsQuery.data?.length ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Nenhum chamado aberto pelos parceiros.
            </div>
          ) : (
            ticketsQuery.data.map((ticket) => (
              <div key={ticket.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      [{ticket.protocol}] {ticket.subject}
                    </p>
                    <p className="text-xs text-slate-500">
                      Parceiro: {ticket.partner.siteName || ticket.partner.responsibleName} •{' '}
                      {formatDateTimeBr(ticket.updatedAt)}
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {ticket.status}
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {ticket.messages.map((m) => (
                    <div key={m.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                      <p className="text-xs font-semibold text-brand-navy">
                        {m.sender.name} • {formatDateTimeBr(m.createdAt)}
                      </p>
                      <p className="mt-1 text-slate-700">{m.content}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    value={replyByTicket[ticket.id] || ''}
                    onChange={(e) =>
                      setReplyByTicket({ ...replyByTicket, [ticket.id]: e.target.value })
                    }
                    placeholder="Escreva uma resposta para o parceiro..."
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const content = (replyByTicket[ticket.id] || '').trim();
                      if (!content) return;
                      await api.post(`/api/admin/support/tickets/${ticket.id}/reply`, {
                        content,
                        status: 'ANSWERED',
                      });
                      setReplyByTicket({ ...replyByTicket, [ticket.id]: '' });
                      toast.success('Resposta enviada.');
                      void queryClient.invalidateQueries({ queryKey: ['admin', 'support-tickets'] });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-4 py-2 text-xs font-semibold text-white hover:bg-brand-navy-hover"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Responder</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'faq' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createFaqMutation.mutate();
            }}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
          >
            <h2 className="text-base font-semibold text-slate-900">Nova dúvida frequente</h2>
            <input
              required
              value={faqForm.question}
              onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
              placeholder="Pergunta *"
              className={inputClass}
            />
            <textarea
              required
              rows={2}
              value={faqForm.answer}
              onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
              placeholder="Resposta clara em português *"
              className={inputClass}
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-brand-navy px-4 py-2 text-sm font-semibold text-white"
              >
                Salvar pergunta
              </button>
            </div>
          </form>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {faqQuery.data?.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold text-slate-900">{item.question}</p>
                  <p className="mt-1 text-sm text-slate-600">{item.answer}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setConfirmState({
                      open: true,
                      title: 'Excluir esta dúvida frequente?',
                      description: 'A pergunta será removida da central de ajuda dos parceiros.',
                      confirmLabel: 'Excluir',
                      variant: 'danger',
                      action: async () => {
                        await api.delete(`/api/admin/faq/${item.id}`);
                        toast.success('Pergunta removida.');
                        void queryClient.invalidateQueries({ queryKey: ['admin', 'faq'] });
                      },
                    })
                  }
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-brand-red"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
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
