// Demo content for presentations: `npm run seed` (only into an empty board) or `npm run seed -- --reset`.
// All authors are made up. "Verified" demo authors use the honest DEMO identity, never "zcashme".
// Tip buttons appear only if you pass YOUR OWN shielded address in SEED_TIP_ADDRESS:
// we never invent tip addresses, because money sent to an address nobody owns would be lost.
import { fileURLToPath } from 'node:url';
import { join, normalize } from 'node:path';
import { openDb } from '../src/db.js';
import { cleanTipAddress } from '../src/validate.js';

const H = 3600_000;
const anon = (body, extra) => ({ identityType: 'anonymous', body, ...extra });
const nick = (name, body, extra) => ({ identityType: 'pseudonym', displayName: name, body, ...extra });
const demo = (name, username, body, extra) => ({ identityType: 'demo', displayName: name, username, body, ...extra });

export const DEMO_POSTS = [
  anon('Кітапханада Wi-Fi тағы істемейді. Сессия алдында бұл өте қиын.', {
    board: 'campus', hoursAgo: 1,
    replies: [
      nick('wifi_hunter', '3-қабатта терезенің жанында жақсы ұстайды.'),
      anon('+1, на втором этаже вообще ноль.'),
    ],
  }),
  // A verified-only thread: an anonymous question that only signed-in wallets may answer, to stop rumours.
  anon('Правда, что зимнюю сессию переносят на неделю? Пусть отвечают только подтверждённые аккаунты, слухов уже хватает.', {
    board: 'campus', hoursAgo: 1.5, verifiedOnly: true,
    replies: [
      demo('Student Council', 'student_council', 'Нет, расписание сессии не менялось. Официальное письмо деканата пришло сегодня на почту.'),
    ],
  }),
  nick('night_owl', 'Selling my Calculus I textbook (Stewart, 8th ed.), almost new. 5 000 ₸ or ZEC, meet near the main building.', {
    board: 'market', hoursAgo: 2, tip: true,
    replies: [
      nick('first_year_aru', 'Still available? I can pick it up tomorrow after 2pm.'),
      nick('night_owl', 'Yes! I will be at the main entrance at 2.', { tip: true }),
    ],
  }),
  anon('Кто-нибудь понял тему по линейной алгебре про собственные векторы? Угощу кофе за объяснение ', {
    board: 'study', hoursAgo: 3,
    replies: [nick('matrix_cat', 'Могу объяснить в субботу в коворкинге, приходи к 12.', { tip: true })],
  }),
  anon('Общежитие №3: в душе на 4 этаже опять нет горячей воды. Кто-нибудь писал коменданту?', {
    board: 'dorms', hoursAgo: 5,
    replies: [
      anon('Писали вчера, обещали починить к понедельнику.'),
      anon('Жатақханада әр қыста осы мәселе '),
    ],
  }),
  demo('Debate Club', 'debate_club', 'Open session on Friday 18:00, room 214. Topic: "Should universities use anonymous course reviews?" Everyone welcome, no experience needed.', {
    board: 'clubs', hoursAgo: 6,
    replies: [
      nick('quiet_listener', 'Can I just come and listen?'),
      demo('Debate Club', 'debate_club', 'Of course! Most people start that way.'),
    ],
  }),
  anon('Асханадағы баға тағы көтерілді. Студенттерге жеңілдік керек деп ойлаймын.', {
    board: 'campus', hoursAgo: 8,
    replies: [nick('student_council_rep', 'Студенттік кеңесте осы мәселені көтереміз. Пікірлеріңізді осында жазыңыз.')],
  }),
  nick('bike_guy', 'Отдам бесплатно мини-холодильник, работает. Забрать из общаги №1 до пятницы.', {
    board: 'market', hoursAgo: 10,
  }),
  nick('code_samurai', "Made a free cheat sheet for the Data Structures final (Big-O, trees, graphs). Ask in the replies and I'll share it. If it helps, ZEC tips are welcome ", {
    board: 'study', hoursAgo: 12, tip: true,
    replies: [anon('This saved my semester, thank you!')],
  }),
  anon('Ертең кешке шахмат турнирі бола ма? Кім біледі?', {
    board: 'clubs', hoursAgo: 20,
    replies: [nick('knight_f3', 'Иә, 19:00-де студенттер үйінде. Тіркелу сол жерде.')],
  }),
  nick('quiet_please', 'To whoever plays drums at 2am on floor 5: we hear you. We all hear you. ', {
    board: 'dorms', hoursAgo: 26,
  }),
  demo('Aigerim', 'aigerim', 'Lost a black umbrella in lecture hall A yesterday. If you found it, please leave it at the front desk. Thanks!', {
    board: 'campus', hoursAgo: 30,
  }),
  anon('Преподаватель по физике выставляет оценки только в последний день. Это вообще нормально?', {
    board: 'study', hoursAgo: 40,
    replies: [anon('У нас то же самое. Давайте напишем в деканат вместе.')],
  }),
];

/** Inserts the demo posts. Returns the number of rows added (posts + replies). */
export function seed(db, { tipAddress = null, now = Date.now() } = {}) {
  let added = 0;
  // Oldest first, so ids grow with time like real posts.
  for (const p of [...DEMO_POSTS].sort((a, b) => b.hoursAgo - a.hoursAgo)) {
    const t0 = now - p.hoursAgo * H;
    const row = db.createPost({ ...p, createdAt: t0, tipAddress: p.tip ? tipAddress : null });
    added++;
    (p.replies || []).forEach((r, i) => {
      db.createPost({ ...r, board: p.board, parentId: row.id, createdAt: t0 + (i + 1) * 17 * 60_000, tipAddress: r.tip ? tipAddress : null });
      added++;
    });
  }
  return added;
}

// ---------- command line
if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const dbPath = process.env.DB_PATH || join(root, 'data', 'board.db');
  const reset = process.argv.includes('--reset');
  const db = openDb(dbPath);
  const existing = db.raw.prepare('SELECT COUNT(*) AS n FROM posts').get().n;
  if (existing && !reset) {
    console.error(`The board already has ${existing} posts. Run "npm run seed -- --reset" to delete them and load the demo posts.`);
    process.exit(1);
  }
  let tipAddress = null;
  if (process.env.SEED_TIP_ADDRESS) {
    const tip = await cleanTipAddress(process.env.SEED_TIP_ADDRESS);
    if (!tip.ok) { console.error('SEED_TIP_ADDRESS: ' + tip.error); process.exit(1); }
    tipAddress = tip.value;
  }
  if (reset) db.raw.exec('DELETE FROM reports; DELETE FROM posts; DELETE FROM pseudonym_keys;');
  const n = seed(db, { tipAddress });
  db.close();
  console.log(`Added ${n} demo posts and replies to ${dbPath}.`);
  console.log(tipAddress ? 'Tip buttons use SEED_TIP_ADDRESS.' : 'No tip buttons: set SEED_TIP_ADDRESS=<your shielded address> in .env to enable them.');
}
