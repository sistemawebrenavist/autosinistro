import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import { api } from '@/services/api';
import { formatDateTimeBr } from '@/utils/masks';

interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress?: string | null;
  createdAt: string;
  user?: { name: string; email: string } | null;
}

const ENTITY_LABELS: Record<string, string> = {
  Client: 'Cliente',
  Partner: 'Parceiro / White Label',
  Product: 'Produto',
  ApiProvider: 'Fornecedor de Dados',
  PartnerProductRule: 'Participação Financeira',
  ClientProductAccess: 'Acesso de Produto',
  LedgerEntry: 'Lançamento Financeiro',
  ApiKey: 'Chave de API',
  Coupon: 'Cupom',
  ReferralLink: 'Link de Indicação',
  User: 'Usuário',
  PlatformSetting: 'Configuração',
};

export function Auditoria() {
  const [entityType, setEntityType] = useState('');

  const auditQuery = useQuery({
    queryKey: ['admin', 'audit-logs', entityType],
    queryFn: async () => {
      const { data } = await api.get<{ logs: AuditRow[] }>('/api/admin/audit-logs', {
        params: { ...(entityType ? { entityType } : {}) },
      });
      return data.logs;
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Auditoria</h1>
          <p className="mt-1 text-sm text-slate-600">
            Registro protegido e imutável das operações administrativas, comerciais e financeiras.
          </p>
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-navy focus:outline-none"
        >
          <option value="">Todas as áreas</option>
          {Object.entries(ENTITY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {auditQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Carregando registros...</div>
        ) : !auditQuery.data?.length ? (
          <div className="p-10 text-center">
            <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">Nenhum evento registrado ainda</p>
            <p className="mt-1 text-xs text-slate-500">
              Alterações de preços, cadastros, bloqueios e aprovações aparecerão automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Data e hora</th>
                  <th className="px-4 py-3">Responsável</th>
                  <th className="px-4 py-3">Área</th>
                  <th className="px-4 py-3">Operação</th>
                  <th className="px-4 py-3">Origem (IP)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditQuery.data.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 tabular-nums text-slate-600">
                      {formatDateTimeBr(log.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{log.user?.name || 'Sistema'}</p>
                      <p className="text-xs text-slate-500">{log.user?.email || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {ENTITY_LABELS[log.entityType] || log.entityType}
                    </td>
                    <td className="px-4 py-3 font-medium text-brand-navy">{log.action}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                      {log.ipAddress || '—'}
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
