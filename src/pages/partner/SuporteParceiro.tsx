import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HelpCircle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { api, getFriendlyErrorMessage } from '@/services/api';
import { formatDateTimeBr } from '@/utils/masks';

export function SuporteParceiro() {
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');

  const query = useQuery({
    queryKey: ['partner', 'support'],
    queryFn: async () => {
      const { data } = await api.get<{
        tickets: Array<{
          id: string;
          protocol: string;
          subject: string;
          status: string;
          updatedAt: string;
          messages: Array<{ id: string; content: string; createdAt: string; sender: { name: string } }>;
        }>;
        faq: Array<{ id: string; question: string; answer: string }>;
      }>('/api/partner/support');
      return data;
    },
  });

  const createTicketMutation = useMutation({
    mutationFn: async () => {
      await api.post('/api/partner/support/tickets', { subject, content });
    },
    onSuccess: () => {
      toast.success('Chamado aberto com sucesso!');
      setSubject('');
      setContent('');
      void queryClient.invalidateQueries({ queryKey: ['partner', 'support'] });
    },
    onError: (err) => toast.error(getFriendlyErrorMessage(err)),
  });

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Suporte e Atendimento</h1>
        <p className="mt-1 text-sm text-slate-600">
          Abra chamados com a equipe AutoSinistros, acompanhe o andamento e consulte dúvidas frequentes.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createTicketMutation.mutate();
        }}
        className="space-y-3 rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 className="text-base font-semibold text-slate-900">Abrir novo chamado</h2>
        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Assunto do atendimento *"
          className={inputClass}
        />
        <textarea
          required
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Descreva sua dúvida ou solicitação com detalhes *"
          className={inputClass}
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={createTicketMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-red px-4 py-2 text-sm font-semibold text-white hover:bg-brand-red-hover"
          >
            <Plus className="h-4 w-4" />
            <span>Enviar chamado</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Meus chamados</h2>
          {!query.data?.tickets.length ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Você ainda não possui chamados abertos.
            </div>
          ) : (
            query.data.tickets.map((t) => (
              <div key={t.id} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-slate-900">
                    [{t.protocol}] {t.subject}
                  </p>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {t.status}
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {t.messages.map((m) => (
                    <div key={m.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                      <p className="font-semibold text-brand-navy">
                        {m.sender.name} • {formatDateTimeBr(m.createdAt)}
                      </p>
                      <p className="mt-1 text-slate-700">{m.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <HelpCircle className="h-4 w-4 text-brand-navy" />
            <span>Dúvidas frequentes</span>
          </h2>
          {!query.data?.faq.length ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Nenhuma dúvida frequente cadastrada ainda.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {query.data.faq.map((f) => (
                <div key={f.id} className="p-4">
                  <p className="text-sm font-semibold text-slate-900">{f.question}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{f.answer}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
