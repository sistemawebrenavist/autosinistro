import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { useBrand } from '@/contexts/BrandContext';
import { exportInstitutionalPdf, exportSpreadsheetXlsx } from '@/utils/exporters';
import { formatCurrencyBrl, formatDateTimeBr, maskPlate } from '@/utils/masks';
import { UF_OPTIONS } from '@/components/common/AddressCepField';

interface PartnerQueryRow {
  id: string;
  createdAt: string;
  clientName: string;
  plate: string;
  productName: string;
  city: string;
  state: string;
  chargedAmount: number;
  partnerShareAmount: number;
  status: string;
}

export function ProducaoParceiro() {
  const { brand } = useBrand();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [state, setState] = useState('');

  const query = useQuery({
    queryKey: ['partner', 'queries', from, to, state],
    queryFn: async () => {
      const { data } = await api.get<{ rows: PartnerQueryRow[] }>('/api/partner/queries', {
        params: { ...(from ? { from } : {}), ...(to ? { to } : {}), ...(state ? { state } : {}) },
      });
      return data.rows;
    },
  });

  const rows = query.data || [];

  const handlePdf = () => {
    if (!rows.length) {
      toast.warning('Não há consultas para exportar.');
      return;
    }
    const shareTotal = rows.reduce((a, r) => a + r.partnerShareAmount, 0);
    exportInstitutionalPdf({
      brandName: brand.siteName,
      reportTitle: 'Relatório de Produção e Participação',
      periodLabel: from && to ? `${from} a ${to}` : 'Todo o período',
      scopeLabel: state ? `Estado: ${state}` : 'Minha Operação',
      summaryHighlight: `${rows.length} consultas • Sua participação: ${formatCurrencyBrl(shareTotal)}`,
      headers: ['Data/Hora', 'Cliente', 'Placa/Doc', 'Produto', 'Cidade/UF', 'Valor', 'Sua Participação'],
      rows: rows.map((r) => [
        formatDateTimeBr(r.createdAt),
        r.clientName,
        maskPlate(r.plate),
        r.productName,
        r.city && r.state ? `${r.city}/${r.state}` : r.state || '—',
        formatCurrencyBrl(r.chargedAmount),
        formatCurrencyBrl(r.partnerShareAmount),
      ]),
      filename: `producao-parceiro-${new Date().toISOString().slice(0, 10)}.pdf`,
    });
  };

  const handleExcel = () => {
    if (!rows.length) {
      toast.warning('Não há consultas para exportar.');
      return;
    }
    exportSpreadsheetXlsx({
      sheetName: 'Producao',
      headers: ['Data/Hora', 'Cliente', 'Placa/Doc', 'Produto', 'Cidade', 'UF', 'Valor (R$)', 'Participação (R$)'],
      rows: rows.map((r) => [
        formatDateTimeBr(r.createdAt),
        r.clientName,
        maskPlate(r.plate),
        r.productName,
        r.city,
        r.state,
        r.chargedAmount,
        r.partnerShareAmount,
      ]),
      filename: `producao-parceiro-${new Date().toISOString().slice(0, 10)}.xlsx`,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Produção e Consultas</h1>
          <p className="mt-1 text-sm text-slate-600">
            Acompanhe cada consulta realizada pela sua operação e exporte em PDF ou Excel.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handlePdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-red px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-red-hover"
          >
            <FileText className="h-4 w-4" />
            <span>Exportar PDF</span>
          </button>
          <button
            type="button"
            onClick={handleExcel}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-navy px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-navy-hover"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Exportar Excel</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        />
        <select
          value={state}
          onChange={(e) => setState(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
        >
          <option value="">Todos os estados</option>
          {UF_OPTIONS.map((uf) => (
            <option key={uf} value={uf}>
              {uf}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {!rows.length ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhuma consulta encontrada neste filtro.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Data/Hora</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Placa/Doc</th>
                  <th className="px-4 py-3">Produto</th>
                  <th className="px-4 py-3">Cidade/UF</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3 text-right">Sua participação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 tabular-nums text-xs text-slate-600">
                      {formatDateTimeBr(r.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{r.clientName}</td>
                    <td className="px-4 py-3 font-mono text-xs">{maskPlate(r.plate)}</td>
                    <td className="px-4 py-3 text-slate-700">{r.productName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {r.city && r.state ? `${r.city}/${r.state}` : r.state || '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatCurrencyBrl(r.chargedAmount)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-status-positive">
                      {formatCurrencyBrl(r.partnerShareAmount)}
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
