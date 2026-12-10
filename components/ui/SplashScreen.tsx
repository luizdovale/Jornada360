import React from 'react';

interface SplashScreenProps {
  status?: string;
}

// A estrada que sai do ícone é o próprio sinal de carregamento. Anima só `transform`,
// para continuar lisa enquanto o app ainda está carregando.
const roadStyles = `
.splash-world { perspective: 150px; -webkit-mask-image: linear-gradient(transparent, #000 45%, #000 70%, transparent); mask-image: linear-gradient(transparent, #000 45%, #000 70%, transparent); }
.splash-road { transform-origin: top; transform: rotateX(58deg); }
.splash-stripes { background: repeating-linear-gradient(180deg, #F8C400 0 22px, transparent 22px 44px); }
@media (prefers-reduced-motion: no-preference) {
  .splash-stripes { animation: splash-drive .7s linear infinite; }
}
@keyframes splash-drive { from { transform: translateY(0); } to { transform: translateY(44px); } }
`;

// O ícone fica no centro exato da tela, como na abertura nativa do Android, para não
// haver salto entre as duas.
const SplashScreen: React.FC<SplashScreenProps> = ({ status = 'Carregando' }) => {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#1E263C] bg-[linear-gradient(180deg,#1E263C_0%,#1E263C_45%,#3A4C76_100%)] text-white">
      <style>{roadStyles}</style>

      <div aria-hidden="true" className="splash-world absolute inset-x-0 top-[calc(50%+4.25rem)] h-44 overflow-hidden md:top-[calc(50%+5.5rem)]">
        <div className="splash-road absolute left-1/2 top-0 -ml-8 h-[300px] w-16 overflow-hidden border-x-2 border-white/25 bg-[#10182B]">
          <div className="splash-stripes absolute -top-11 bottom-0 left-1/2 -ml-0.5 w-1" />
        </div>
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
