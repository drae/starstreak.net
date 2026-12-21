// One breeze for grass, stems and flowers: it comes and goes, reaching the left a moment sooner. From 0.15 to 0.85 or
// so, at time t (seconds) and x (CSS px across the page).
export const breeze = (t: number, x: number) => {
    const u = t - x * 0.005;
    return 0.5 + 0.35 * Math.sin(u * 0.45) + 0.15 * Math.sin(u * 1.3 + 1.7);
};
