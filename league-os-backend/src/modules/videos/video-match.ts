interface Fixture {
  id: number;
  tournamentId: number;
  homeTeam: { name: string } | null;
  awayTeam: { name: string } | null;
  round?: string | null;
  roundNumber?: number | null;
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»"“”]/g, '')
    .replace(/\s*[-–—−‑]\s*/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

const tour = /(?:^|[^\p{L}\d])(?:(\d+)(?:-й)?\s*тур|тур\s*№?\s*(\d+))(?=$|[^\p{L}\d])/u;

function roundNumber(text: string) {
  const match = tour.exec(text.toLowerCase());
  if (match) return Number(match[1] ?? match[2]);
  return /^\d+$/.test(text.trim()) ? Number(text) : null;
}

// Compare whole pairs, never a partial name ("Дизель" vs "Дизель-2").
export function matchByTitle(title: string, fixtures: Fixture[]) {
  const round = roundNumber(title);
  const parts = normalize(title)
    .replace(tour, '|')
    .split(/[|,;:·.!]/)
    .map((part) => part.trim());
  const candidates = fixtures.filter((game) => {
    if (!game.homeTeam?.name || !game.awayTeam?.name) return false;
    const home = normalize(game.homeTeam.name);
    const away = normalize(game.awayTeam.name);
    return parts.includes(home + '-' + away) || parts.includes(away + '-' + home);
  });
  const matches = candidates.filter((game) => {
    if (round === null) return true;
    const number = game.roundNumber ?? roundNumber(game.round ?? '');
    return number === round;
  });
  return matches.length === 1 ? matches[0] : null;
}
