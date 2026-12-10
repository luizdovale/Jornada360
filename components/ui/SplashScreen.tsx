import React from 'react';

interface SplashScreenProps {
  status?: string;
}

// A estrada que sai do ícone é o próprio sinal de carregamento. A perspectiva é desenhada
// (sem transformações 3D, que o Safari do iPhone nem sempre mostra): cada faixa desce,
// cresce e acelera. Anima só `transform` e `opacity`, para continuar lisa no carregamento.
const roadStyles = `
.splash-fade { -webkit-mask-image: linear-gradient(#000 65%, transparent); mask-image: linear-gradient(#000 65%, transparent); }
.splash-clock { -webkit-clip-path: polygon(0 0, 100% 0, 100% 96.5%, 87.4% 96.5%, 59.6% 59%, 39.6% 59%, 12.2% 96.5%, 0 96.5%); clip-path: polygon(0 0, 100% 0, 100% 96.5%, 87.4% 96.5%, 59.6% 59%, 39.6% 59%, 12.2% 96.5%, 0 96.5%); }
.splash-dash { position: absolute; top: 0; left: 50%; width: 10px; height: 20px; margin-left: -5px; transform-origin: top; background: #F8C400; -webkit-clip-path: polygon(20% 0, 80% 0, 100% 100%, 0 100%); clip-path: polygon(20% 0, 80% 0, 100% 100%, 0 100%); }
@media (prefers-reduced-motion: no-preference) {
  .splash-dash { animation: splash-drive 1.5s cubic-bezier(.45,0,.9,.6) infinite; }
}
@keyframes splash-drive {
  0% { transform: translateY(0) scale(.45); opacity: 0; }
  12% { opacity: 1; }
  100% { transform: translateY(215px) scale(2.6); opacity: 1; }
}
`;

// Posição de cada faixa quando parada (animações desligadas no aparelho) e o atraso no movimento.
const dashes = [
  { y: 6, scale: 0.6, delay: '0s' },
  { y: 38, scale: 1, delay: '-0.5s' },
  { y: 108, scale: 1.7, delay: '-1s' },
];

// O ícone fica no centro exato da tela, como na abertura nativa do Android, para não
// haver salto entre as duas. Só o relógio dele aparece: a estrada animada entra no lugar
// da estrada do desenho, com a mesma largura no alto e a mesma inclinação.
const SplashScreen: React.FC<SplashScreenProps> = ({ status = 'Carregando' }) => {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#1E263C] bg-[linear-gradient(180deg,#1E263C_0%,#1E263C_45%,#3A4C76_100%)] text-white">
      <style>{roadStyles}</style>

      <div aria-hidden="true" className="splash-fade absolute inset-x-0 top-[calc(50%+14px)] h-[230px] origin-top overflow-hidden md:top-[calc(50%+19px)] md:scale-[1.3]">
        <svg viewBox="0 0 384 230" width="384" height="230" className="absolute left-1/2 top-0 -ml-[192px]">
          <path d="M177 0 H207 L384 230 H0 Z" fill="#111B33" />
          <path d="M177 0 L0 230 M207 0 L384 230" stroke="rgba(255,255,255,0.22)" strokeWidth="2" fill="none" />
        </svg>
        {dashes.map(({ y, scale, delay }) => (
          <div key={delay} className="splash-dash" style={{ transform: `translateY(${y}px) scale(${scale})`, animationDelay: delay }} />
        ))}
      </div>

      <img src="/assets/icon_splash.png" alt="" className="splash-clock relative h-40 w-40 object-contain md:h-52 md:w-52" />

      <h1 className="absolute inset-x-0 bottom-12 text-center text-2xl font-bold tracking-tight">
        Jornada<span className="text-accent">360</span>
      </h1>
      <p role="status" className="sr-only">{status}</p>
    </div>
  );
};

export default SplashScreen;
