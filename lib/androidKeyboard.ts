// No app Android a tela não encolhe quando o teclado abre (o app desenha de ponta a ponta),
// e o teclado tampa o campo. Enquanto se digita, a classe "keyboard-open" abre espaço
// rolável embaixo (ver index.css) e o campo focado sobe para a parte de cima da tela.
const TYPING_FIELDS = 'textarea, input:not([type]), input[type="text"], input[type="email"], input[type="password"], input[type="number"], input[type="tel"], input[type="search"], input[type="url"]';

const isTypingField = (el: EventTarget | Element | null): el is HTMLElement =>
    el instanceof HTMLElement && el.matches(TYPING_FIELDS);

export const keepFieldsAboveKeyboard = () => {
    const root = document.documentElement;

    document.addEventListener('focusin', ({ target }) => {
        if (!isTypingField(target)) return;
        root.classList.add('keyboard-open');
        // Espera o teclado terminar de subir.
        setTimeout(() => {
            if (document.activeElement === target) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }, 300);
    });

    document.addEventListener('focusout', () => {
        // Passar de um campo a outro não deve recolher o espaço.
        setTimeout(() => {
            if (!isTypingField(document.activeElement)) root.classList.remove('keyboard-open');
        }, 200);
    });
};
