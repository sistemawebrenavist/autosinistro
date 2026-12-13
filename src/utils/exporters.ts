import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatDateTimeBr } from '@/utils/masks';

export interface PdfExportOptions {
  brandName: string;
  reportTitle: string;
  periodLabel: string;
  scopeLabel: string;
  summaryHighlight: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  filename: string;
}

function createVerificationCode(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `AS-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

/**
 * Gera relatório PDF corporativo seguindo a skill pdf-report-designer (AutoSinistros).
 */
export function exportInstitutionalPdf(options: PdfExportOptions): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedAt = formatDateTimeBr(new Date());
  const hashCode = createVerificationCode(
    `${options.brandName}|${options.reportTitle}|${options.rows.length}|${generatedAt}`
  );

  // 1. Header Institucional (Azul-Marinho #0B2A4A + faixa Vermelho #C8102E)
  doc.setFillColor(11, 42, 74);
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(200, 16, 46);
  doc.rect(0, 24, pageWidth, 1.8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(options.brandName.toUpperCase(), 14, 11);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(options.reportTitle, 14, 18.5);

  doc.setFontSize(8.5);
  doc.text(`Período: ${options.periodLabel}`, pageWidth - 14, 11, { align: 'right' });
  doc.text(`Emissão: ${generatedAt}`, pageWidth - 14, 18, { align: 'right' });

  // 2. Grid de 3 Cards de Metadados Executivos
  const cardTop = 30;
  const cardHeight = 16;
  const gap = 4;
  const cardWidth = (pageWidth - 28 - gap * 2) / 3;

  const cards = [
    { label: 'ESCOPO DO RELATÓRIO', value: options.scopeLabel },
    { label: 'RESUMO CONSOLIDADO', value: options.summaryHighlight },
    { label: 'AUTENTICAÇÃO DIGITAL', value: `${hashCode} • ${generatedAt}` },
  ];

  cards.forEach((card, idx) => {
    const x = 14 + idx * (cardWidth + gap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cardTop, cardWidth, cardHeight, 2, 2, 'FD');

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(card.label, x + 3.5, cardTop + 5.5);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(card.value, x + 3.5, cardTop + 12, { maxWidth: cardWidth - 7 });
  });

  // 3. Tabela Estruturada
  autoTable(doc, {
    startY: cardTop + cardHeight + 6,
    head: [options.headers],
    body: options.rows,
    styles: {
      fontSize: 8,
      cellPadding: 2.8,
      textColor: [15, 23, 42],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [11, 42, 74],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 14, right: 14, bottom: 18 },
    didDrawPage: () => {
      // 4. Rodapé em todas as páginas
      doc.setDrawColor(203, 213, 225);
      doc.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
      doc.setFontSize(7.5);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text(
        `${options.brandName} • Documento gerado eletronicamente • Verificador ${hashCode}`,
        14,
        pageHeight - 8
      );
    },
  });

  // Paginação dinâmica "Página X de Y"
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }

  doc.save(options.filename.endsWith('.pdf') ? options.filename : `${options.filename}.pdf`);
}

/**
 * Exporta dados tabulares para Excel (.xlsx) com colunas ajustadas.
 */
export function exportSpreadsheetXlsx(params: {
  sheetName: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  filename: string;
}): void {
  const worksheet = XLSX.utils.aoa_to_sheet([params.headers, ...params.rows]);
  worksheet['!cols'] = params.headers.map((h, colIdx) => {
    const maxLen = Math.max(
      h.length,
      ...params.rows.map((r) => String(r[colIdx] ?? '').length)
    );
    return { wch: Math.min(Math.max(maxLen + 3, 12), 45) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, params.sheetName.slice(0, 31));
  const outName = params.filename.endsWith('.xlsx') ? params.filename : `${params.filename}.xlsx`;
  XLSX.writeFile(workbook, outName);
}
