import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { api } from '@/services/api';
import { formatCurrencyBrl, formatDateBr, formatDateTimeBr } from '@/utils/masks';

interface PartnerClientRow {
  id: string;
  name: string;
  maskedDocument: string;
  personType: 'PF' | 'PJ';
  billingMode: 'PRE_PAID' | 'POST_PAID';
  status: string;
  createdAt: string;
  totalQueries: number;
  totalConsumed: number;
  lastActivityAt?: string | null;
}

export function MeusClientesParceiro() {
  const [filterType, setFilterType] = useState('');
  const query = useQuery({
    queryKey: ['partner', 'clients'],
    queryFn: async () => {
      const { data } = await api.get<{ clients: PartnerClientRow[] }>('/api/partner/clients');
      return data.clients;
    },
  });

  const rows = (query.data || []).filter((c) => (!filterType ? true : c.personType === filterType));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Meus Clientes</h1>
          <p className="mt-1 text-sm text-slate-600">
            Clientes vinculados à sua operação (com documentos parcialmente protegidos por privacidade).
          </p>
        </div>
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        >
          <option value="">Todos (PF e PJ)</option>
          <option value="PF">Pessoa Física</option>
          <option value="PJ">Pessoa Jurídica</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {!rows.length ? (
          <div className="p-10 text-center">
            <Users className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">Nenhum cliente vinculado ainda</p>
            <p className="mt-1 text-xs text-slate-500">
              Compartilhe seu link exclusivo ou divulgue seu site para começar a receber clientes.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Documento</th>
                  <th className="px-4 py-3">Cadastro</th>
                  <th className="px-4 py-3 text-right">Consultas</th>
                  <th className="px-4 py-3 text-right">Total consumido</th>
                  <th className="px-4 py-3">Última atividade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {c.maskedDocument} ({c.personType})
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {formatDateBr(c.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.totalQueries}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrencyBrl(c.totalConsumed)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-xs text-slate-500">
                      {formatDateTimeBr(c.lastActivityAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
