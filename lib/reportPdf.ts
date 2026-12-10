// Relatórios de ponto/horas e de KM em PDF.
import { Journey, MonthSummary } from '../types';
import { calculateJourney, formatMinutesToHours, getTripLabel, SettingsAt } from './utils';
import { createDoc, drawFooter, drawHeader, drawStrip, tableStyle, GRAY, MARGIN, NAVY, RIGHT } from './pdfLayout';

export interface ReportPdfData {
    type: 'hours' | 'km';
    journeys: Journey[];   // as do período escolhido
    settingsAt: SettingsAt;
    summary: MonthSummary;
    userName: string;
    startDate: string;
    endDate: string;
}

const RED = [185, 28, 28];
const AMBER = [254, 243, 199];

// O banco devolve os horários com segundos (08:00:00); o relatório mostra só HH:mm.
const hhmm = (time?: string) => (time || '00:00').slice(0, 5);
const brDate = (date: string, opts?: Intl.DateTimeFormatOptions) => new Date(date + 'T00:00:00').toLocaleDateString('pt-BR', opts);
const dayOff = (colSpan: number) => ({ content: 'F O L G A', colSpan, styles: { halign: 'center', fontStyle: 'bold' } });

/** Devolve o PDF como data URI, para o visualizador. */
export const buildReportPdf = ({ type, journeys, settingsAt, summary, userName, startDate, endDate }: ReportPdfData): string => {
    const doc = createDoc();
    const hours = type === 'hours';
    const sorted = [...journeys].sort((a, b) => a.date.localeCompare(b.date));

    drawHeader(doc, 'Jornada360 - Relatório de Atividades', hours ? 'Ponto e Horas Extras' : 'Controle de KM e Entregas', 'by luizdovaletech');

    // Empresa e nome do registro vigentes nas datas do relatório; se o período
    // atravessa uma troca de empresa, mostra os dois.
    const distinct = (values: string[]) => Array.from(new Set(values));
    const periodSettings = sorted.map(j => settingsAt(j.date));
    const companyName = distinct(periodSettings.map(st => st.company_name?.trim() || '').filter(Boolean)).join(' / ');
    const tripLabel = distinct(periodSettings.map(getTripLabel)).join(' / ');

    const field = (label: string, value: string, y: number) => {
        doc.setFontSize(8.5).setFont('helvetica', 'normal').setTextColor(...GRAY);
        doc.text(label, MARGIN, y);
        const offset = doc.getTextWidth(`${label} `);
        doc.setTextColor(...NAVY);
        doc.text(value, MARGIN + offset, y);
    };
    field('Colaborador:', userName, 22.5);
    field('Período:', `${brDate(startDate)} até ${brDate(endDate)}`, 26.8);

    if (companyName) {
        // À direita; nomes longos quebram em até 2 linhas para não encostar no texto da esquerda.
        doc.setFontSize(8.5).setFont('helvetica', 'bold').setTextColor(...NAVY);
        const lines: string[] = doc.splitTextToSize(`Empresa: ${companyName}`, 85);
        if (lines.length > 2) lines[1] = doc.splitTextToSize(lines.slice(1).join(' '), 80)[0].trimEnd() + '...';
        lines.slice(0, 2).forEach((line, i) => doc.text(line, RIGHT, 22.5 + i * 4.3, { align: 'right' }));
    }

    let y = drawStrip(doc, 30, hours
        ? [
            ['Dias trabalhados', String(summary.totalDiasTrabalhados)],
            ['HE 50%', formatMinutesToHours(summary.horasExtras50)],
            ['HE 100%', formatMinutesToHours(summary.horasExtras100)],
            ['Adic. Noturno', formatMinutesToHours(summary.adicionalNoturno)],
        ]
        : [
            ['Distância total', `${summary.kmRodados.toFixed(1)} km`],
            ['Total de entregas', String(summary.totalDeliveries)],
            ['Dias trabalhados', String(summary.totalDiasTrabalhados)],
        ]) + 3;

    const isWorkedDayOff = (j?: Journey) => !!j?.is_folga_trabalhada && !j.is_day_off;
    const workedDaysOff = sorted.filter(isWorkedDayOff).length;
    if (hours && workedDaysOff) {
        doc.setFontSize(7).setFont('helvetica', 'normal').setTextColor(...GRAY);
        doc.text(`Folgas trabalhadas: ${workedDaysOff} (destacadas na tabela, horas a 100%)`, MARGIN, y + 2);
        y += 5;
    }

    const head = hours
        ? ['Data', tripLabel, 'Início', 'Fim', 'Refeição', 'HE 50%', 'HE 100%', 'Noturno', 'Obs']
        : ['Data', tripLabel, 'Entregas', 'KM Inicial', 'KM Final', 'Total KM'];

    const body = sorted.map(j => {
        const c = calculateJourney(j, settingsAt(j.date));
        if (hours) {
            const date = brDate(j.date, { day: '2-digit', month: '2-digit' });
            if (j.is_day_off) return [date, j.rv_number || '-', dayOff(6), j.notes || ''];
            const meal = j.is_plantao ? 'PLANTÃO' : `${hhmm(j.meal_start)} - ${hhmm(j.meal_end)}`;
            return [date, j.rv_number || '-', hhmm(j.start_at), hhmm(j.end_at), meal,
                formatMinutesToHours(c.horasExtras50), formatMinutesToHours(c.horasExtras100), formatMinutesToHours(c.adicionalNoturno),
                [j.is_folga_trabalhada ? 'FOLGA TRABALHADA' : '', j.notes || ''].filter(Boolean).join(' - ')];
        }
        if (j.is_day_off) return [brDate(j.date), dayOff(4), c.kmRodados > 0 ? c.kmRodados.toFixed(1) : ''];
        return [brDate(j.date), j.rv_number || '-', j.deliveries || '0', j.km_start || '0', j.km_end || '0', c.kmRodados.toFixed(1)];
    });

    const style = tableStyle(doc);
    doc.autoTable({
        ...style,
        head: [head],
        body,
        startY: y,
        styles: { ...style.styles, halign: 'center' },
        columnStyles: hours
            ? {
                0: { cellWidth: 15 }, 1: { cellWidth: 14 }, 2: { cellWidth: 16 }, 3: { cellWidth: 16 }, 4: { cellWidth: 28 },
                5: { cellWidth: 19 }, 6: { cellWidth: 19 }, 7: { cellWidth: 18 }, 8: { halign: 'left' },
            }
            : { 5: { fontStyle: 'bold' } },
        didParseCell: (cell: any) => {
            if (cell.section === 'head') {
                if (hours && cell.column.index === 8) cell.cell.styles.halign = 'left';
                return;
            }
            const journey = sorted[cell.row.index];
            if (journey.is_day_off) cell.cell.styles.textColor = RED;
            if (hours && isWorkedDayOff(journey)) {
                cell.cell.styles.fillColor = AMBER;
                if (cell.column.index === 8) {
                    cell.cell.styles.textColor = RED;
                    cell.cell.styles.fontStyle = 'bold';
                }
            }
        },
    });

    drawFooter(doc);
    return doc.output('datauristring');
};
