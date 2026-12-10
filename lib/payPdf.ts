// Folha com os detalhes da estimativa, no formato de um holerite. É de propósito que
// não leva nome nem CNPJ de empresa: não é um comprovante de renda.
import { createDoc, drawFooter, drawHeader, drawStrip, tableStyle, ACCENT, GRAY, MARGIN, NAVY, RIGHT, WIDTH } from './pdfLayout';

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

const amount = (value?: number) =>
    value ? value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';

const money = (value: number) => `R$ ${amount(value) || '0,00'}`;

/** Devolve o PDF como data URI, para o mesmo visualizador dos relatórios. */
export const buildPayPdf = (data: PayPdfData): string => {
    const doc = createDoc();
    drawHeader(doc, 'Estimativa de pagamento', 'Jornada360 · não é um holerite', data.month, `Horas extras de ${data.hoursPeriod}`);

    const style = tableStyle(doc);
    doc.autoTable({
        ...style,
        startY: 21,
        head: [['Descrição', 'Ref.', 'Ganhos (R$)', 'Descontos (R$)']],
        body: [
            ...data.lines.map(line => [line.label, line.ref || '', amount(line.earning), amount(line.deduction)]),
            ['Totais', '', amount(data.gross) || '0,00', amount(data.deductions) || '0,00'],
        ],
        styles: { ...style.styles, fontSize: 8.5, cellPadding: { top: 1.7, bottom: 1.7, left: 2, right: 2 } },
        columnStyles: { 0: { cellWidth: 82 }, 1: { cellWidth: 30, halign: 'right' }, 2: { cellWidth: 38, halign: 'right' }, 3: { halign: 'right' } },
        didParseCell: (cell: any) => {
            if (cell.section === 'head' && cell.column.index > 0) cell.cell.styles.halign = 'right';
            if (cell.section === 'body' && cell.row.index === data.lines.length) cell.cell.styles.fontStyle = 'bold';
        },
    });

    let y: number = doc.lastAutoTable.finalY + 3;
    doc.setFillColor(...NAVY);
    doc.roundedRect(MARGIN, y, WIDTH, 11, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(255, 255, 255);
    doc.text('Líquido estimado', MARGIN + 4, y + 7);
    doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(...ACCENT);
    doc.text((data.gross - data.deductions).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), RIGHT - 4, y + 7.4, { align: 'right' });

    y = drawStrip(doc, y + 14, [
        ['Salário base', money(data.salary)],
        ['Base de INSS e FGTS', money(data.salaryBase)],
        ['FGTS do mês (depositado pela empresa)', money(data.fgts)],
    ]);

    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...GRAY);
    doc.text(
        'Valores estimados a partir das jornadas lançadas e do que você informou, sem dependentes nem pensão alimentícia. Confira com o holerite da empresa.',
        MARGIN, y + 6, { maxWidth: WIDTH },
    );

    drawFooter(doc);
    return doc.output('datauristring');
};
