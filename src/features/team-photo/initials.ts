// Pure helpers of the team photo (tested apart from the image modules).

/** The square of the middle of a w × h picture. */
export function centerSquare(width: number, height: number) {
  const side = Math.min(width, height);
  return { originX: Math.round((width - side) / 2), originY: Math.round((height - side) / 2), width: side, height: side };
}

/** "Valanga Rosa" → "VR" (the circle shown without a photo). */
export function teamInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}
