// O jsPDF não desenha degradê: o cabeçalho azul das tabelas é pintado em faixas finas,
// nas mesmas cores do topo do app.
const FROM = [30, 38, 60];   // #1E263C
const TO = [58, 76, 118];    // #3A4C76
const STEPS = 24;

/** Para usar em `willDrawCell` do autoTable. Só altera o cabeçalho. */
export const gradientHead = (doc: any) => (data: any) => {
    if (data.section !== 'head') return;
    const { x, y, width, height } = data.cell;
    for (let i = 0; i < STEPS; i++) {
        // Começo suave, como na tela.
        const t = Math.pow(i / (STEPS - 1), 1.5);
        const [r, g, b] = FROM.map((value, channel) => Math.round(value + (TO[channel] - value) * t));
        doc.setFillColor(r, g, b);
        // A sobra evita frestas entre as faixas.
        doc.rect(x, y + (i * height) / STEPS, width, height / STEPS + (i < STEPS - 1 ? 0.1 : 0), 'F');
    }
    // Sem isso o autoTable pintaria a cor lisa por cima.
    data.cell.styles.fillColor = false;
};
