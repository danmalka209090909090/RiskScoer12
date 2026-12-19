const S365_COMP_MAP = {
  ipl:     { slug: 'premier-league', id: 42 },
  leumit:  { slug: 'national-league', id: 43 },
  epl:     { slug: 'premier-league', id: 7 },
  laliga:  { slug: 'laliga', id: 11 },
  ucl:     { slug: 'uefa-champions-league', id: 572 },
  uel:     { slug: 'uefa-europa-league', id: 573 },
  cdr:     { slug: 'copa-del-rey', id: 13 },
  fa_cup:  { slug: 'fa-cup', id: 8 },
  efl_cup: { slug: 'efl-cup', id: 9 },
  il_cup:  { slug: 'fa-cup', id: 49 },
};

function sanitize365Slug(val) {
  return String(val || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

function build365ScoresMatchUrl(match) {
  if (!match) return 'https://www.365scores.com/he/football/match-fixtures';

  // אם כבר שמור קישור קנוני נקי למשחק (בלי # ובלי ?id=)
  if (
    match.url365 &&
    match.url365.includes('/football/match/') &&
    !match.url365.includes('#')
  ) {
    return match.url365.split('?')[0];
  }

  const comp = S365_COMP_MAP[match.league];
  if (!comp) return 'https://www.365scores.com/he/football/match-fixtures';

  const homeId = match.s365HomeId || match.home365Id;
  const awayId = match.s365AwayId || match.away365Id;
  const homeSlug = sanitize365Slug(match.s365HomeSlug || match.homeEn || match.homeSlug);
  const awaySlug = sanitize365Slug(match.s365AwaySlug || match.awayEn || match.awaySlug);

  // נתיב קנוני שעובד גם בדסקטופ וגם במובייל / Universal Links
  if (homeId && awayId && homeSlug && awaySlug) {
    return `https://www.365scores.com/he/football/match/${comp.slug}-${comp.id}/${homeSlug}-${awaySlug}-${homeId}-${awayId}-${comp.id}`;
  }

  // Fallback נקי לעמוד המשחקים של אותה ליגה/גביע (לא דף הבית)
  return `https://www.365scores.com/he/football/league/${comp.slug}-${comp.id}/matches`;
}

// לחשיפה גלובלית ל-views.js
window.build365ScoresMatchUrl = build365ScoresMatchUrl;
