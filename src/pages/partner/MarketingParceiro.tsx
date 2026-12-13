import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Download, Megaphone, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';

interface MarketingResponse {
  assets: Array<{
    id: string;
    title: string;
    category: string;
    imageUrl: string;
    suggestedCopy: string;
  }>;
  exclusiveUrl: string | null;
}

export function MarketingParceiro() {
  const [category, setCategory] = useState('');

  const query = useQuery({
    queryKey: ['partner', 'marketing'],
    queryFn: async () => {
      const { data } = await api.get<MarketingResponse>('/api/partner/marketing');
      return data;
    },
  });

  const assets = query.data?.assets || [];
  const categories = Array.from(new Set(assets.map((a) => a.category)));
  const filtered = category ? assets.filter((a) => a.category === category) : assets;
  const exclusiveUrl = query.data?.exclusiveUrl || '';

  const buildMessage = (copy: string) =>
    exclusiveUrl ? `${copy}\n\nFaça sua consulta aqui: ${exclusiveUrl}` : copy;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Marketing — Divulgue e conquiste novos clientes!
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Compartilhe nossos materiais e utilize seu link exclusivo para atrair novos clientes.
          </p>
        </div>
        {categories.length > 0 && (
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          >
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </div>

      {!filtered.length ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <Megaphone className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          <p className="text-sm font-medium text-slate-900">Nenhum material publicado ainda</p>
          <p className="mt-1 text-xs text-slate-500">
            Assim que novos materiais de divulgação forem cadastrados, eles aparecerão prontos para compartilhar aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const fullText = buildMessage(item.suggestedCopy);
            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
              >
                <img src={item.imageUrl} alt={item.title} className="h-44 w-full object-cover" />
                <div className="flex flex-1 flex-col p-4">
                  <span className="w-fit rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {item.category}
                  </span>
                  <h2 className="mt-2 text-base font-semibold text-slate-900">{item.title}</h2>
                  <p className="mt-1.5 flex-1 whitespace-pre-line text-xs leading-relaxed text-slate-600">
                    {fullText}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(fullText)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(fullText);
                        toast.success('Texto com seu link copiado!');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar</span>
                    </button>
                    <a
                      href={item.imageUrl}
                      download
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Baixar</span>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
