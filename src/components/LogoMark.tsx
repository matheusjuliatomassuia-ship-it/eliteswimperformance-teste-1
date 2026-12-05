// Logo do Swim Performance: braçada que sobe (desempenho) sobre duas ondas.
// É o mesmo desenho de public/favicon.svg e dos ícones do app.
import React, { useId } from 'react';

const LogoMark: React.FC<{ size?: number; className?: string }> = ({ size = 40, className = '' }) => {
  // id único por logo: com o mesmo id, a logo do celular perdia o fundo azul
  // (o gradiente ficava dentro do menu lateral, que é escondido no celular)
  const gradientId = `sp-logo-bg-${useId().replace(/:/g, '')}`;
  return (
  <svg
    width={size}
    height={size}
    viewBox="0 0 512 512"
    role="img"
    aria-label="Swim Performance"
    className={`shrink-0 ${className}`}
  >
    <defs>
      <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#38bdf8" />
        <stop offset="1" stopColor="#1d4ed8" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="112" fill={`url(#${gradientId})`} />
    <circle cx="330" cy="132" r="38" fill="#fff" />
    <path d="M96 326 C 150 274, 200 274, 236 304 S 320 334, 360 274 L 416 188" fill="none" stroke="#fff" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M378 180 L 420 182 L 418 224" fill="none" stroke="#fff" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M96 388 C 140 364, 180 364, 224 388 S 308 412, 352 388 S 416 368, 432 380" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="22" strokeLinecap="round" />
    <path d="M96 436 C 140 412, 180 412, 224 436 S 308 460, 352 436 S 416 416, 432 428" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="22" strokeLinecap="round" />
  </svg>
  );
};

export default LogoMark;
