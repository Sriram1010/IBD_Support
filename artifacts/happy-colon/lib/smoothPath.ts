/**
 * SVG path for a curved line through points ordered by x. It is a monotone cubic,
 * so the curve never rises above or dips below the values it joins.
 */
export function smoothPath(points: { x: number; y: number }[]): string {
  // Two readings at the same moment collapse to the later one.
  const p = points.filter((point, i) => points[i + 1]?.x !== point.x);
  if (p.length < 2) return "";
  const slopes = p.slice(1).map((next, i) => (next.y - p[i].y) / (next.x - p[i].x));
  const tangents = p.map((_, i) => {
    const before = slopes[i - 1] ?? slopes[i];
    const after = slopes[i] ?? before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return p.slice(1).reduce((path, next, i) => {
    const third = (next.x - p[i].x) / 3;
    return `${path} C${p[i].x + third},${p[i].y + tangents[i] * third} ${next.x - third},${next.y - tangents[i + 1] * third} ${next.x},${next.y}`;
  }, `M${p[0].x},${p[0].y}`);
}
