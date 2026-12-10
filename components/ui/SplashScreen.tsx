import React from 'react';

interface SplashScreenProps {
  status?: string;
}

// A estrada que sai do ícone é o próprio sinal de carregamento. A perspectiva é desenhada
// (sem transformações 3D, que o Safari do iPhone nem sempre mostra): cada faixa desce,
// cresce e acelera. Anima só `transform` e `opacity`, para continuar lisa no carregamento.
const roadStyles = `
.splash-fade { -webkit-mask-image: linear-gradient(transparent, #000 30%, #000 65%, transparent); mask-image: linear-gradient(transparent, #000 30%, #000 65%, transparent); }
.splash-dash { position: absolute; top: 0; left: 50%; width: 12px; height: 30px; margin-left: -6px; background: #F8C400; -webkit-clip-path: polygon(22% 0, 78% 0, 100% 100%, 0 100%); clip-path: polygon(22% 0, 78% 0, 100% 100%, 0 100%); }
@media (prefers-reduced-motion: no-preference) {
  .splash-dash { animation: splash-drive 1.2s cubic-bezier(.45,0,.9,.6) infinite; }
}
@keyframes splash-drive {
  0% { transform: translateY(0) scale(.25); opacity: 0; }
  20% { opacity: 1; }
  100% { transform: translateY(150px) scale(1.5); opacity: 1; }
}
`;

// Posição de cada faixa quando parada (animações desligadas no aparelho) e o atraso no movimento.
const dashes = [
  { y: 10, scale: 0.4, delay: '0s' },
  { y: 40, scale: 0.7, delay: '-0.4s' },
  { y: 90, scale: 1.1, delay: '-0.8s' },
];

// O ícone fica no centro exato da tela, como na abertura nativa do Android, para não
// haver salto entre as duas.
const SplashScreen: React.FC<SplashScreenProps> = ({ status = 'Carregando' }) => {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#1E263C] bg-[linear-gradient(180deg,#1E263C_0%,#1E263C_45%,#3A4C76_100%)] text-white">
      <style>{roadStyles}</style>

      <div aria-hidden="true" className="splash-fade absolute inset-x-0 top-[calc(50%+4.25rem)] h-44 overflow-hidden md:top-[calc(50%+5.5rem)]">
        <svg viewBox="0 0 400 176" width="400" height="176" className="absolute left-1/2 top-0 -ml-[200px]">
          <path d="M184 0 H216 L400 176 H0 Z" fill="#10182B" />
          <path d="M184 0 L0 176 M216 0 L400 176" stroke="rgba(255,255,255,0.25)" strokeWidth="2" fill="none" />
        </svg>
        {dashes.map(({ y, scale, delay }) => (
          <div key={delay} className="splash-dash" style={{ transform: `translateY(${y}px) scale(${scale})`, animationDelay: delay }} />
        ))}
      </div>

      <img src="/assets/icon_splash.png" alt="" className="relative h-40 w-40 object-contain md:h-52 md:w-52" />

      <h1 className="absolute inset-x-0 bottom-12 text-center text-2xl font-bold tracking-tight">
        Jornada<span className="text-accent">360</span>
      </h1>
      <p role="status" className="sr-only">{status}</p>
    </div>
  );
};

export default SplashScreen;
