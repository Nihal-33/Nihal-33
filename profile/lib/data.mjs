import fs from 'node:fs/promises';

function seededRand(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function buildSampleCalendar() {
  const rand = seededRand(20261220);
  const today = new Date('2026-12-20T00:00:00Z');
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - today.getUTCDay());

  const weeks = [];
  let totalContributions = 0;
  const cursor = new Date(start);

  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      const dateStr = cursor.toISOString().slice(0, 10);
      const isFuture = cursor > today;
      let count = 0;

      if (!isFuture) {
        // Build a natural contribution pattern with a clear 26-day streak
        const daysAgo = Math.round((today - cursor) / 86400000);
        if (daysAgo >= 35 && daysAgo <= 60) {
          count = 2 + Math.floor(rand() * 9);
        } else if (daysAgo <= 6) {
          count = 1 + Math.floor(rand() * 6);
        } else if (rand() > 0.36) {
          count = 1 + Math.floor(rand() * 8);
        }
      }

      const level =
        count === 0
          ? 'NONE'
          : count <= 2
            ? 'FIRST_QUARTILE'
            : count <= 5
              ? 'SECOND_QUARTILE'
              : count <= 8
                ? 'THIRD_QUARTILE'
                : 'FOURTH_QUARTILE';

      totalContributions += count;
      contributionDays.push({
        date: dateStr,
        contributionCount: count,
        contributionLevel: level
      });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push({ contributionDays });
  }

  return { totalContributions, weeks };
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
}

export function computeStreaks(calendar) {
  const days = [];
  for (const week of calendar?.weeks || []) {
    for (const day of week.contributionDays || []) {
      days.push(day);
    }
  }
  days.sort((a, b) => a.date.localeCompare(b.date));

  let longest = { count: 0, startDate: null, endDate: null, dates: new Set() };
  let run = { count: 0, startDate: null, endDate: null, dates: [] };

  for (const day of days) {
    if ((day.contributionCount || 0) > 0) {
      if (run.count === 0) run.startDate = day.date;
      run.count += 1;
      run.endDate = day.date;
      run.dates.push(day.date);
      if (run.count > longest.count) {
        longest = {
          count: run.count,
          startDate: run.startDate,
          endDate: run.endDate,
          dates: new Set(run.dates)
        };
      }
    } else {
      run = { count: 0, startDate: null, endDate: null, dates: [] };
    }
  }

  // Current streak: walk backwards from today (ignoring future trailing days in the last week)
  const todayIso = new Date().toISOString().slice(0, 10);
  let current = { count: 0, startDate: null, endDate: null };
  const pastDays = days.filter((d) => d.date <= todayIso);
  if (pastDays.length > 0) {
    let idx = pastDays.length - 1;
    if ((pastDays[idx].contributionCount || 0) === 0 && idx > 0 && (pastDays[idx - 1].contributionCount || 0) > 0) {
      idx -= 1;
    }
    if ((pastDays[idx].contributionCount || 0) > 0) {
      current.endDate = pastDays[idx].date;
      while (idx >= 0 && (pastDays[idx].contributionCount || 0) > 0) {
        current.startDate = pastDays[idx].date;
        current.count += 1;
        idx -= 1;
      }
    }
  }

  const rangeStart = days[0]?.date || null;
  const rangeEnd = pastDays[pastDays.length - 1]?.date || days[days.length - 1]?.date || null;

  return {
    totalContributions: calendar?.totalContributions ?? days.reduce((s, d) => s + (d.contributionCount || 0), 0),
    rangeStart,
    rangeEnd,
    longest,
    current,
    days
  };
}

export function levelToIndex(levelStr, count) {
  switch (levelStr) {
    case 'FIRST_QUARTILE':
      return 1;
    case 'SECOND_QUARTILE':
      return 2;
    case 'THIRD_QUARTILE':
      return 3;
    case 'FOURTH_QUARTILE':
      return 4;
    case 'NONE':
      return 0;
    default:
      if (!count) return 0;
      if (count <= 2) return 1;
      if (count <= 5) return 2;
      if (count <= 8) return 3;
      return 4;
  }
}

export async function loadGithubData(dataPath) {
  try {
    const raw = await fs.readFile(dataPath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      isSampleData: false,
      stats: parsed.stats || { commits: 0, pullRequests: 0, issues: 0, stars: 0, repos: 0 },
      languages: parsed.languages || [],
      contributionCalendar: parsed.contributionCalendar || { totalContributions: 0, weeks: [] }
    };
  } catch {
    return {
      isSampleData: true,
      stats: {
        commits: 418,
        pullRequests: 37,
        issues: 19,
        stars: 64,
        repos: 18
      },
      languages: [
        { name: 'TypeScript', size: 440000 },
        { name: 'JavaScript', size: 280000 },
        { name: 'CSS', size: 120000 },
        { name: 'Python', size: 100000 },
        { name: 'HTML', size: 60000 }
      ],
      contributionCalendar: buildSampleCalendar()
    };
  }
}
