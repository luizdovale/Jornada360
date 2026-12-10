import React from 'react';

interface SplashScreenProps {
  status?: string;
}

// O ícone fica no centro exato da tela, como na abertura nativa do Android, para não
// haver salto entre as duas. O resto se posiciona em volta dele.
const SplashScreen: React.FC<SplashScreenProps> = ({ status = 'Preparando sua jornada' }) => {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#1E263C] bg-[linear-gradient(180deg,#1E263C_0%,#1E263C_45%,#3A4C76_100%)] text-white">
      <div className="relative flex h-56 w-56 items-center justify-center">
        {/* Anel fino com um arco que gira, lembrando o ponteiro do relógio */}
        <div className="absolute inset-0 rounded-full border border-white/10 bg-white/[0.07]" />
        <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-accent motion-safe:animate-[spin_1.4s_linear_infinite]" />
        <img src="/assets/icon_splash.png" alt="" className="h-40 w-40 object-contain" />
      </div>

      <div className="absolute inset-x-0 top-[calc(50%+9rem)] px-6 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:duration-700">
        <h1 className="text-3xl font-bold tracking-tight">
          Jornada<span className="text-accent">360</span>
        </h1>
        <p className="mt-1 text-sm text-primary-medium">Controle de jornada para motoristas</p>
      </div>

      <div className="absolute inset-x-0 bottom-0 px-6 pb-8 text-center">
        <p role="status" className="text-sm text-white/80">{status}</p>
        <p className="mt-3 text-xs text-white/40">valetechsolucoes.com.br</p>
      </div>
    </div>
  );
};

export default SplashScreen;
