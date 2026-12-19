export function cardTier(ovr: number): string {
    if (ovr >= 90) return 'elite';
    if (ovr >= 80) return 'gold';
    if (ovr >= 70) return 'silver';
    return 'bronze';
}
