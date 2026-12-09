// Estimativa em reais do ciclo, antes dos descontos. Não altera as horas mostradas no resto do app.
import { calculateJourney, SettingsAt } from './utils';
import { Journey } from '../types';

export interface PaySettings {
    salary: number;
    hazard_pay: boolean;      // periculosidade (30%)
    night_premium: boolean;   // adicional noturno (20%)
    overtime_rate: number;    // % da hora extra comum
    holiday_rate: number;     // % em feriado e folga trabalhada
}

// Padrão CLT. A periculosidade depende da atividade, por isso começa desligada.
export const DEFAULT_PAY_SETTINGS: PaySettings = {
    salary: 0,
    hazard_pay: false,
    night_premium: true,
    overtime_rate: 50,
    holiday_rate: 100,
};

const MONTHLY_HOURS = 220;
const HAZARD_RATE = 0.3;
const NIGHT_RATE = 0.2;

export interface PayEstimate {
    overtimeMinutes: number;
    holidayMinutes: number;
    nightMinutes: number;
    salary: number;
    hazard: number;
    overtime: number;
    holiday: number;
    night: number;
    dsr: number;
    hazardOnExtras: number;
    extrasTotal: number; // tudo o que vem das horas: extras, noturno, DSR e periculosidade sobre eles
    total: number;
}

// Domingo de Páscoa (algoritmo de Meeus), para achar a Sexta-feira Santa.
const easterSunday = (year: number): Date => {
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    return new Date(year, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1);
};

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Dias úteis e de descanso do mês, para o DSR. Descanso = domingos + feriados nacionais
 * + feriados marcados nas jornadas (municipais e estaduais).
 */
export const restAndWorkingDays = (year: number, month: number, markedHolidays: string[]) => {
    const goodFriday = easterSunday(year);
    goodFriday.setDate(goodFriday.getDate() - 2);
    const national = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25',
        `${pad(goodFriday.getMonth() + 1)}-${pad(goodFriday.getDate())}`];

    const days = new Date(year, month + 1, 0).getDate();
    let rest = 0;
    for (let day = 1; day <= days; day++) {
        const monthDay = `${pad(month + 1)}-${pad(day)}`;
        if (new Date(year, month, day).getDay() === 0 || national.includes(monthDay) || markedHolidays.includes(`${year}-${monthDay}`)) rest++;
    }
    return { rest, working: days - rest };
};

/** `journeys` são as do ciclo; `periodEnd` define o mês usado no DSR. */
export const estimatePay = (
    journeys: Journey[],
    allJourneys: Journey[],
    settingsAt: SettingsAt,
    periodEnd: string,
    pay: PaySettings,
): PayEstimate => {
    let overtimeMinutes = 0;
    let holidayMinutes = 0;
    let nightMinutes = 0;

    for (const journey of journeys) {
        const settings = settingsAt(journey.date);
        const calc = calculateJourney(journey, settings);
        if (journey.is_day_off) continue;
        nightMinutes += calc.adicionalNoturno;
        // adicionalNoturno já vem com a hora reduzida (relógio x 8/7): 1/8 dele é o tempo
        // que a redução acrescenta ao dia.
        const worked = calc.totalTrabalhado + calc.adicionalNoturno / 8;
        if (journey.is_feriado || journey.is_folga_trabalhada) holidayMinutes += worked;
        else if (!journey.is_plantao) overtimeMinutes += Math.max(0, worked - (Number(settings.jornada_base) || 480));
    }

    const salary = pay.salary;
    const hourly = salary / MONTHLY_HOURS;
    const hazardRate = pay.hazard_pay ? HAZARD_RATE : 0;
    const overtime = (overtimeMinutes / 60) * hourly * (1 + pay.overtime_rate / 100);
    const holiday = (holidayMinutes / 60) * hourly * (1 + pay.holiday_rate / 100);
    const night = pay.night_premium ? (nightMinutes / 60) * hourly * NIGHT_RATE : 0;

    const [year, month] = periodEnd.split('-').map(Number);
    const marked = allJourneys.filter(j => j.is_feriado).map(j => j.date);
    const { rest, working } = restAndWorkingDays(year, month - 1, marked);
    const dsr = working > 0 ? (overtime + holiday + night) * (rest / working) : 0;

    const hazard = salary * hazardRate;
    const hazardOnExtras = (overtime + holiday + night + dsr) * hazardRate;
    const extrasTotal = overtime + holiday + night + dsr + hazardOnExtras;

    return {
        overtimeMinutes: Math.round(overtimeMinutes),
        holidayMinutes: Math.round(holidayMinutes),
        nightMinutes,
        salary, hazard, overtime, holiday, night, dsr, hazardOnExtras, extrasTotal,
        total: salary + hazard + extrasTotal,
    };
};
