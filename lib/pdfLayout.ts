// Desenho comum dos PDFs: faixa do topo, tira de resumo, estilo das tabelas e rodapé.
export const NAVY = [30, 38, 60];
export const LIGHT = [234, 239, 245];
export const GRAY = [107, 114, 128];
export const ACCENT = [248, 196, 0];
const LINE = [231, 235, 242];
const BORDER = [216, 222, 233];

export const MARGIN = 11;
export const RIGHT = 210 - MARGIN;
export const WIDTH = RIGHT - MARGIN;

export const createDoc = (): any => {
    // @ts-ignore - jsPDF e autoTable vêm do index.html
    if (!window.jspdf?.jsPDF) throw new Error('Biblioteca jsPDF não carregada.');
    // @ts-ignore
    return new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
};

/** Faixa em degradê no topo da primeira página. O jsPDF não desenha degradê, então são faixas finas. */
export const drawHeader = (doc: any, title: string, subtitle: string, rightTitle: string, rightSubtitle?: string) => {
    const height = 15.3;
    const steps = 40;
    const to = [58, 76, 118]; // #3A4C76
    for (let i = 0; i < steps; i++) {
        const t = Math.pow(i / (steps - 1), 1.5);
        const [r, g, b] = NAVY.map((from, channel) => Math.round(from + (to[channel] - from) * t));
        doc.setFillColor(r, g, b);
        doc.rect(0, (i * height) / steps, 210, height / steps + 0.1, 'F');
    }
    doc.setFillColor(...ACCENT);
    doc.rect(0, height, 210, 0.8, 'F');

    const soft = [197, 205, 222];
    doc.setFont('helvetica', 'bold').setFontSize(12).setTextColor(255, 255, 255);
    doc.text(title, MARGIN, 7.2);
    if (rightSubtitle) doc.text(rightTitle, RIGHT, 7.2, { align: 'right' });
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(...soft);
    doc.text(subtitle, MARGIN, 11.8);
    // Sem segunda linha à direita, o texto fica pequeno e centrado na faixa.
    if (rightSubtitle) doc.text(rightSubtitle, RIGHT, 11.8, { align: 'right' });
    else doc.setFont('helvetica', 'italic').text(rightTitle, RIGHT, 8.8, { align: 'right' });
};

/** Quadros lado a lado, com rótulo em cima e valor em negrito. Devolve onde termina. */
export const drawStrip = (doc: any, y: number, items: [string, string][]): number => {
    const height = 11;
    const width = WIDTH / items.length;
    doc.setDrawColor(...BORDER).setLineWidth(0.25);
    doc.roundedRect(MARGIN, y, WIDTH, height, 1.5, 1.5, 'S');
    items.forEach(([label, value], i) => {
        const x = MARGIN + i * width;
        if (i) doc.line(x, y, x, y + height);
        doc.setFont('helvetica', 'normal').setFontSize(6.8).setTextColor(...GRAY);
        doc.text(label, x + 3, y + 4);
        doc.setFont('helvetica', 'bold').setFontSize(10).setTextColor(...NAVY);
        doc.text(value, x + 3, y + 8.7);
    });
    return y + height;
};

/** Opções do autoTable: linhas alternadas e só um fio entre elas, sem grade. */
export const tableStyle = (doc: any) => ({
    theme: 'plain',
    margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: 16 },
    styles: { font: 'helvetica', textColor: NAVY, fontSize: 7.5, cellPadding: { top: 1.2, bottom: 1.2, left: 1.6, right: 1.6 } },
    headStyles: { fillColor: LIGHT, textColor: NAVY, fontStyle: 'bold' },
    bodyStyles: { fillColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [247, 249, 252] },
    didDrawCell: ({ cell, section }: any) => {
        if (section !== 'body') return;
        doc.setDrawColor(...LINE).setLineWidth(0.2);
        doc.line(cell.x, cell.y + cell.height, cell.x + cell.width, cell.y + cell.height);
    },
});

/** Rodapé em todas as páginas. Chamar por último. */
export const drawFooter = (doc: any) => {
    const pages = doc.internal.getNumberOfPages();
    for (let page = 1; page <= pages; page++) {
        doc.setPage(page);
        doc.setDrawColor(...LINE).setLineWidth(0.2);
        doc.line(MARGIN, 286, RIGHT, 286);
        doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(...GRAY);
        doc.text('Jornada360', MARGIN, 290.5);
        doc.text(`Página ${page} de ${pages}`, RIGHT, 290.5, { align: 'right' });
    }
};
