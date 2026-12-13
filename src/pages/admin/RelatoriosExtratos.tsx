import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { useBrand } from '@/contexts/BrandContext';
import { exportInstitutionalPdf, exportSpreadsheetXlsx } from '@/utils/exporters';
import { formatCurrencyBrl, formatDateTimeBr, maskPlate } from '@/utils/masks';
import { UF_OPTIONS } from '@/components/common/AddressCepField';

interface QueryReportRow {
  id: string;
  createdAt: string;
  plate: string;
  productName: string;
  clientName: string;
  origin: string;
  partnerName: string;
  city: string;
  state: string;
  chargedAmount: number;
  partnerShareAmount: number;
  status: string;
  occurrences: string[];
}

const OCCURRENCE_LABELS: Record<string, string> = {
  LEILAO: 'Leilão',
  PERDA_TOTAL: 'Perda Total',
  ROUBO_FURTO: 'Roubo e Furto',
  ACIDENTE_COLISAO: 'Acidente/Colisão',
  ALAGAMENTO: 'Alagamento',
  RECUPERADO: 'Veículo Recuperado',
  OUTRAS: 'Outras Ocorrências',
};

export function RelatoriosExtratos() {
  const { brand } = useBrand();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [state, setState] = useState('');
  const [occurrence, setOccurrence] = useState('');

  const reportQuery = useQuery({
    queryKey: ['admin', 'reports', 'queries', from, to, state, occurrence],
    queryFn: async () => {
      const { data } = await api.get<{ rows: QueryReportRow[] }>('/api/admin/reports/queries', {
        params: {
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
          ...(state ? { state } : {}),
          ...(occurrence ? { occurrence } : {}),
        },
      });
      return data.rows;
    },
  });

  const rows = reportQuery.data || [];

  const handleExportPdf = () => {
    if (!rows.length) {
      toast.warning('Não há registros para exportar neste filtro.');
      return;
    }
    const totalAmount = rows.reduce((acc, r) => acc + r.chargedAmount, 0);
    exportInstitutionalPdf({
      brandName: brand.siteName,
      reportTitle: 'Extrato Detalhado de Consultas',
      periodLabel: from && to ? `${from} a ${to}` : 'Todo o período',
      scopeLabel: state ? `Estado: ${state}` : 'Operação Geral (Brasil)',
      summaryHighlight: `${rows.length} consultas • ${formatCurrencyBrl(totalAmount)}`,
      headers: ['Data/Hora', 'Placa/Doc', 'Produto', 'Cliente', 'Origem', 'Cidade/UF', 'Valor', 'Apontamentos'],
      rows: rows.map((r) => [
        formatDateTimeBr(r.createdAt),
        maskPlate(r.plate),
        r.productName,
        r.clientName,
        r.partnerName,
        r.city && r.state ? `${r.city}/${r.state}` : r.state || '—',
        formatCurrencyBrl(r.chargedAmount),
        r.occurrences.length ? r.occurrences.map((o) => OCCURRENCE_LABELS[o] || o).join(', ') : 'Sem apontamentos',
      ]),
      filename: `extrato-consultas-${new Date().toISOString().slice(0, 10)}.pdf`,
    });
  };

  const handleExportExcel = () => {
    if (!rows.length) {
      toast.warning('Não há registros para exportar neste filtro.');
      return;
    }
    exportSpreadsheetXlsx({
      sheetName: 'Extrato Consultas',
      headers: ['Data/Hora', 'Placa/Doc', 'Produto', 'Cliente', 'Parceiro', 'Cidade', 'UF', 'Valor (R$)', 'Situação', 'Apontamentos'],
      rows: rows.map((r) => [
        formatDateTimeBr(r.createdAt),
        maskPlate(r.plate),
        r.productName,
        r.clientName,
        r.partnerName,
        r.city,
        r.state,
        r.chargedAmount,
        r.status,
        r.occurrences.map((o) => OCCURRENCE_LABELS[o] || o).join(', '),
      ]),
      filename: `extrato-consultas-${new Date().toISOString().slice(0, 10)}.xlsx`,
    });
  };

  const inputClass =
    'rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-brand-navy focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Relatórios e Extratos</h1>
          <p className="mt-1 text-sm text-slate-600">
            Consulte o extrato detalhado das operações e exporte relatórios gerenciais em PDF e Excel.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-red px-4 py-2 text-xs font-semibold text-white hover:bg-brand-red-hover"
          >
            <FileText className="h-4 w-4" />
            <span>Exportar PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-navy px-4 py-2 text-xs font-semibold text-white hover:bg-brand-navy-hover"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Exportar Excel</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4">
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={inputClass} />
        <select value={state} onChange={(e) => setState(e.target.value)} className={inputClass}>
          <option value="">Todos os estados</option>
          {UF_OPTIONS.map((uf) => (
            <option key={uf} value={uf}>
              {uf}
            </option>
          ))}
        </select>
        <select value={occurrence} onChange={(e) => setOccurrence(e.target.value)} className={inputClass}>
          <option value="">Todas as ocorrências</option>
          {Object.entries(OCCURRENCE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {reportQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Carregando extrato...</div>
        ) : !rows.length ? (
          <div className="p-10 text-center">
            <Download className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">Nenhuma consulta encontrada</p>
            <p className="mt-1 text-xs text-slate-500">
              Ajuste os filtros ou aguarde a realização de consultas reais na plataforma.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Data/Hora</th>
                  <th className="px-4 py-3">Placa / Doc</th>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Origem</th>
                  <th className="px-4 py-3">Cidade/UF</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3">Apontamentos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                      {formatDateTimeBr(r.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {maskPlate(r.plate)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.productName}</td>
                    <td className="px-4 py-3 text-slate-700">{r.clientName}</td>
                    <td className="px-4 py-3 text-slate-600">{r.partnerName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {r.city && r.state ? `${r.city}/${r.state}` : r.state || '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatCurrencyBrl(r.chargedAmount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {r.occurrences.length
                        ? r.occurrences.map((o) => OCCURRENCE_LABELS[o] || o).join(', ')
                        : 'Sem apontamentos'}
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
