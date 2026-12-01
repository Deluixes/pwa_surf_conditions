import { describe, it, expect } from 'vitest';
import { windArrowRotation, windArrowChar, windCardinal } from './wind';

describe('windArrowRotation', () => {
  it('pointe vers où va le vent, nord en haut', () => {
    expect(windArrowRotation(90)).toBe(270);
    expect(windArrowRotation(0)).toBe(180);
  });
  it('reste entre 0 et 359 aux bornes', () => {
    expect(windArrowRotation(359)).toBe(179);
    expect(windArrowRotation(360)).toBe(180);
    expect(windArrowRotation(-90)).toBe(90);
  });
});

describe('windArrowChar', () => {
  it('donne la flèche du sens de déplacement', () => {
    expect(windArrowChar(90)).toBe('←');
    expect(windArrowChar(270)).toBe('→');
    expect(windArrowChar(0)).toBe('↓');
    expect(windArrowChar(45)).toBe('↙');
  });
  it('gère les bornes', () => {
    expect(windArrowChar(359)).toBe('↓');
    expect(windArrowChar(-90)).toBe('→');
  });
});

describe('windCardinal', () => {
  it("donne le point cardinal d'où vient le vent, en français", () => {
    expect(windCardinal(90)).toBe('E');
    expect(windCardinal(270)).toBe('O');
    expect(windCardinal(225)).toBe('SO');
    expect(windCardinal(359)).toBe('N');
    expect(windCardinal(-45)).toBe('NO');
  });
});
