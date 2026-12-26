import type { CSSProperties } from 'react';

// Cada bilheteiro acende as poltronas com a sua cor.
const cores = ['#d9f25f', '#ff9d55', '#8fcaff', '#ff94b4', '#7fe3c0', '#cbb7ff'];

export function corDoBilheteiro(numero: string) {
  const cor = cores[(parseInt(numero, 16) + cores.length - 1) % cores.length];
  return { '--cor': cor } as CSSProperties;
}
