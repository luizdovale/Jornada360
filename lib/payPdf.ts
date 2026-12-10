// Folha com os detalhes da estimativa, no formato de um holerite. É de propósito que
// não leva nome nem CNPJ de empresa: não é um comprovante de renda.
import { gradientHead } from './pdfGradient';

export interface PayPdfLine {
    label: string;
    ref?: string;
    earning?: number;
    deduction?: number;
}

export interface PayPdfData {
    month: string;       // "Dezembro/2026"
    hoursPeriod: string; // "21/11 a 20/12"
    lines: PayPdfLine[];
    gross: number;
    deductions: number;
    salary: number;
    salaryBase: number;  // base de INSS e FGTS
    fgts: number;
}

const NAVY = [30, 38, 60];
const LIGHT = [234, 239, 245];
const GRAY = [107, 114, 128];

const amount = (value?: number) =>
    value ? value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';

/** Devolve o PDF como data URI, para o mesmo visualizador dos relatórios. */
export const buildPayPdf = (data: PayPdfData): string => {
    // @ts-ignore - jsPDF e autoTable vêm do index.html
    if (!window.jspdf?.jsPDF) throw new Error('Biblioteca jsPDF não carregada.');
    // @ts-ignore
    const doc = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const margin = 14;
    const right = 210 - margin;

    doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(...NAVY);
    doc.text('Estimativa de pagamento', margin, 18);
    doc.text(data.month, right, 18, { align: 'right' });
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(...GRAY);
    doc.text('Jornada360 · não é um holerite', margin, 24);
    doc.text(`Horas extras de ${data.hoursPeriod}`, right, 24, { align: 'right' });

    const grid = { theme: 'grid', margin: { left: margin, right: margin } };
    const headStyles = { fillColor: NAVY, textColor: 255, fontSize: 9 };

    // @ts-ignore
    doc.autoTable({
        ...grid,
        startY: 30,
        head: [['Descrição', 'Ref.', 'Ganhos (R$)', 'Descontos (R$)']],
        body: data.lines.map(line => [line.label, line.ref || '', amount(line.earning), amount(line.deduction)]),
        headStyles,
        willDrawCell: gradientHead(doc),
        styles: { fontSize: 9 },
        columnStyles: { 0: { cellWidth: 82 }, 1: { cellWidth: 30, halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
        didParseCell: (cell: any) => {
            if (cell.section === 'head' && cell.column.index > 0) cell.cell.styles.halign = 'right';
        },
    });

    const summary = (head: string[], body: string[], highlight?: number) => {
        // @ts-ignore
        doc.autoTable({
            ...grid,
            // @ts-ignore
            startY: doc.lastAutoTable.finalY + 4,
            head: [head],
            body: [body],
            headStyles: { fillColor: LIGHT, textColor: NAVY, fontSize: 8 },
            styles: { fontSize: 11, halign: 'right' },
            didParseCell: (cell: any) => {
                if (cell.section === 'head') cell.cell.styles.halign = 'right';
                if (cell.column.index === highlight) cell.cell.styles.fontStyle = 'bold';
            },
        });
    };

    summary(['Total de ganhos', 'Total de descontos', 'Líquido estimado'],
        [`R$ ${amount(data.gross) || '0,00'}`, `R$ ${amount(data.deductions) || '0,00'}`, (data.gross - data.deductions).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })], 2);
    summary(['Salário base', 'Base de INSS e FGTS', 'FGTS do mês (depositado pela empresa)'],
        [`R$ ${amount(data.salary)}`, `R$ ${amount(data.salaryBase)}`, `R$ ${amount(data.fgts)}`]);

    doc.setFontSize(8).setTextColor(...GRAY);
    doc.text(
        'Valores estimados a partir das jornadas lançadas e do que você informou, sem dependentes nem pensão alimentícia. Confira com o holerite da empresa.',
        // @ts-ignore
        margin, doc.lastAutoTable.finalY + 8, { maxWidth: right - margin },
    );

    return doc.output('datauristring');
};
