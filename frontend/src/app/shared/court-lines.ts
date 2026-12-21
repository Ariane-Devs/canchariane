/**
 * Trazos de una cancha vista desde arriba (línea de contorno, línea media y áreas de los extremos),
 * dibujados dentro de la caja de la cancha. Sirven para cualquier deporte: solo dan la idea de "cancha".
 */
export function courtLinesPath(x: number, y: number, w: number, h: number): string {
  const inset = Math.max(8, Math.min(w, h) * 0.06);
  const left = x + inset;
  const top = y + inset;
  const right = x + w - inset;
  const bottom = y + h - inset;
  const iw = right - left;
  const ih = bottom - top;
  if (iw < 40 || ih < 40) return '';

  const portrait = h >= w;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const parts = [`M${left} ${top}H${right}V${bottom}H${left}Z`];

  if (portrait) {
    parts.push(`M${left} ${cy}H${right}`);
    const boxW = iw * 0.5;
    const boxH = ih * 0.14;
    parts.push(`M${cx - boxW / 2} ${top}v${boxH}h${boxW}V${top}`);
    parts.push(`M${cx - boxW / 2} ${bottom}v${-boxH}h${boxW}V${bottom}`);
  } else {
    parts.push(`M${cx} ${top}V${bottom}`);
    const boxW = iw * 0.14;
    const boxH = ih * 0.5;
    parts.push(`M${left} ${cy - boxH / 2}h${boxW}v${boxH}H${left}`);
    parts.push(`M${right} ${cy - boxH / 2}h${-boxW}v${boxH}H${right}`);
  }
  return parts.join('');
}
