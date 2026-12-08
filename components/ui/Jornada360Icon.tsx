
import React from 'react';

// variant="light": versão branca, para fundos escuros (azul-marinho).
const Jornada360Icon: React.FC<{ className?: string; variant?: 'default' | 'light' }> = ({ className, variant = 'default' }) => (
    <img
        src={variant === 'light' ? '/assets/icone_branco.png' : '/assets/icone_pdf.png'}
        alt="Jornada360"
        className={className}
    />
);

export default Jornada360Icon;
