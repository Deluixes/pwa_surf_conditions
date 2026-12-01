// Flèche de vent : elle montre où VA le vent, nord en haut (plage à droite, océan à gauche).
// La direction météo dit d'où il vient : on ajoute 180°.

export function windArrowRotation(fromDeg: number): number {
  return (((fromDeg + 180) % 360) + 360) % 360;
}

// Flèche texte (notifications), 8 secteurs de 45° centrés sur le sens de déplacement
const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];

export function windArrowChar(fromDeg: number): string {
  return ARROWS[Math.round(windArrowRotation(fromDeg) / 45) % 8];
}
