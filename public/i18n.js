/* Campus Board UI translations: English, Русский, Қазақша.
 * t('key', {var}) returns the text for the current language (falls back to English).
 * Static page text uses data-i18n="key" (textContent) and data-i18n-ph="key" (placeholder).
 * The chosen language is kept in localStorage only (never sent to the server). */
(function () {
  'use strict';

  const DICT = {
    en: {
      'page.title': 'Campus Board · say it your way',
      'tagline': 'Say it your way: anonymous, under a pseudonym, or verified with Zcash.',
      'lang.label': 'Language',
      'compose.title': 'New post',
      'compose.placeholder': "What's happening on campus?",
      'compose.postAs': 'Post as',
      'id.anonymous': 'Anonymous',
      'id.anonymous.desc': 'No name. Nothing about you is stored with the post.',
      'id.pseudonym': 'Pseudonym',
      'id.pseudonym.desc': 'Any nickname. Not linked to your wallet.',
      'id.zcashme': 'Verified Zcash',
      'id.zcashme.desc': 'Proven wallet owner via ZcashMe. Readers can tip you.',
      'pseudonym.label': 'Pseudonym',
      'pseudonym.placeholder': 'e.g. night_owl',
      'tipAddress.label': 'Tip address (optional, shielded u1… / zs1…)',
      'tipAddress.note': 'The tip address is shown as unverified: anyone can paste any address.',
      'publish': 'Publish',
      'feed.title': 'Latest posts',
      'refresh': 'Refresh',
      'feed.empty': 'No posts yet. Be the first!',
      'tip.title': 'Tip {name} in ZEC',
      'tip.theAuthor': 'the author',
      'tip.warning': '⚠ This address was typed by the author and is not verified.',
      'tip.amount': 'Amount (ZEC)',
      'tip.help': 'Scan with a Zcash wallet (Zashi/Zodl, Zingo, Zkool…). The payment and memo are shielded: only the author can see who paid or what the memo says. This site never touches your funds.',
      'tip.open': 'Open in wallet',
      'tip.close': 'Close',
      'tip.qrAlt': 'Zcash payment QR code',
      'tip.qrFailed': '(QR library failed to load; use the link below)',
      'post.tip': '💛 Tip',
      'post.report': '⚑ Report',
      'post.reported': '⚑ Reported',
      'post.alreadyReported': '⚑ Already reported',
      'compose.board': 'Board',
      'boards.label': 'Boards',
      'board.all': 'All',
      'board.campus': 'Campus',
      'board.study': 'Study',
      'board.dorms': 'Dorms',
      'board.market': 'Market',
      'board.clubs': 'Clubs & events',
      'feed.emptyBoard': 'Nothing on this board yet. Start the conversation!',
      'err.unknownBoard': 'Unknown board',
      'post.translate': '🌐 Translate',
      'post.translateUnavailable': 'This server can’t translate this language.',
      'tr.translating': '🌐 Translating…',
      'tr.from.en': 'Translated from English',
      'tr.from.ru': 'Translated from Russian',
      'tr.from.kk': 'Translated from Kazakh',
      'tr.showOriginal': 'Show original',
      'tr.showTranslation': 'Show translation',
      'post.openGoogle': 'Open in Google Translate ↗',
      'post.googleNote': 'The text will be sent to Google.',
      'post.reply': '💬 Reply',
      'reply.placeholder': 'Write a reply…',
      'reply.send': 'Reply',
      'reply.as': 'Reply as',
      'reply.nick': 'Pseudonym',
      'reply.verifiedNeedsSignIn': '✅ Verified Zcash (sign in first)',
      'err.tooManyReplies': 'This post has too many replies',
      'compose.verifiedOnly': '🔒 Only verified accounts can reply',
      'post.verifiedOnly': '🔒 Verified replies only',
      'reply.verifiedOnlyNote': '🔒 Only verified accounts can reply here. Sign in with ZcashMe to answer.',
      'talk.label': "Who's talking:",
      'err.verifiedOnly': 'Only verified accounts can reply in this thread',
      'badge.anonymous': '🕶 Anonymous',
      'badge.pseudonym': '🎭 Pseudonym',
      'badge.zcashme': '✅ Verified Zcash',
      'badge.demo': 'DEMO (not verified)',
      'time.justNow': 'just now',
      'time.min': '{n} min ago',
      'time.h': '{n} h ago',
      'privacy.anonymous': 'Stored: only the text and time. Not your IP, not your account, even if you are signed in.',
      'privacy.pseudonym': 'Stored: text, time, your pseudonym and optional tip address. Nothing links it to you.',
      'privacy.zcashme': 'Public: your ZcashMe name and your unified address (for tips). All your verified posts are linkable.',
      'account.signOut': 'Sign out',
      'account.signIn': 'Sign in with ZcashMe',
      'account.notConfigured': 'Not configured on this server (ZCASHME_CLIENT_ID)',
      'account.postingAs': 'Posting as {name} · {addr}',
      'account.demoSuffix': ' (DEMO account, not verified)',
      'account.explain': 'ZcashMe proves you control a Zcash wallet: you send a tiny shielded payment (0.002 ZEC) and receive a one-time code in an encrypted memo. No password, no email.',
      'account.demo': 'Use demo account (testing only)',
      'account.signedIn': 'Signed in. You can now post as verified.',
      'feed.loadFailed': 'Could not load posts: {msg}',
      'footer.built': 'Built for Zcash Build Weekend 2026 · Category II ·',
      'footer.tests': 'zcash-utils tests',
      // Errors (server messages are matched in serverError below)
      'err.tipAddress': 'Invalid tip address: {reason}',
      'err.tipShielded': 'Tip address must be shielded (u1… or zs1…)',
      'err.spam': 'Spam detected',
      'err.tooManyPosts': 'Too many posts. Try again in {n}s.',
      'err.signInToVerify': 'Sign in with ZcashMe to post as verified',
      'err.postNotFound': 'Post not found',
      'err.tooManyReports': 'Too many reports',
      'err.bodyRequired': 'Post text is required',
      'err.tooLong': 'Post is too long (max {n} characters)',
      'err.badChars': 'Post contains unsupported characters',
      'err.emptyLines': 'Too many empty lines',
      'err.pseudoRequired': 'Pseudonym is required',
      'err.pseudoLength': 'Pseudonym must be {a}-{b} characters',
      'err.pseudoChars': 'Pseudonym contains unsupported characters',
      'err.pseudoReserved': 'This pseudonym is reserved',
      'err.tipInvalid': 'Invalid tip address',
      'err.notConfigured': 'ZcashMe sign-in is not configured (ZCASHME_CLIENT_ID)',
      'err.requestFailed': 'Request failed ({n})',
    },

    ru: {
      'page.title': 'Campus Board · говори как удобно',
      'tagline': 'Говори как удобно: анонимно, под псевдонимом или с подтверждением через Zcash.',
      'lang.label': 'Язык',
      'compose.title': 'Новый пост',
      'compose.placeholder': 'Что происходит в кампусе?',
      'compose.postAs': 'Опубликовать как',
      'id.anonymous': 'Аноним',
      'id.anonymous.desc': 'Без имени. С постом ничего о вас не сохраняется.',
      'id.pseudonym': 'Псевдоним',
      'id.pseudonym.desc': 'Любой ник. Не связан с вашим кошельком.',
      'id.zcashme': 'Подтверждённый Zcash',
      'id.zcashme.desc': 'Владелец кошелька, проверенный через ZcashMe. Читатели могут отправить вам чаевые.',
      'pseudonym.label': 'Псевдоним',
      'pseudonym.placeholder': 'например, night_owl',
      'tipAddress.label': 'Адрес для чаевых (необязательно, защищённый u1… / zs1…)',
      'tipAddress.note': 'Адрес для чаевых показывается как непроверенный: вставить можно любой адрес.',
      'publish': 'Опубликовать',
      'feed.title': 'Последние посты',
      'refresh': 'Обновить',
      'feed.empty': 'Постов пока нет. Будьте первым!',
      'tip.title': 'Чаевые для {name} в ZEC',
      'tip.theAuthor': 'автора',
      'tip.warning': '⚠ Этот адрес ввёл сам автор, он не проверен.',
      'tip.amount': 'Сумма (ZEC)',
      'tip.help': 'Отсканируйте Zcash-кошельком (Zashi/Zodl, Zingo, Zkool…). Платёж и мемо защищены: только автор видит, кто заплатил и что написано в мемо. Сайт никогда не касается ваших денег.',
      'tip.open': 'Открыть в кошельке',
      'tip.close': 'Закрыть',
      'tip.qrAlt': 'QR-код платежа Zcash',
      'tip.qrFailed': '(QR-библиотека не загрузилась, используйте ссылку ниже)',
      'post.tip': '💛 Чаевые',
      'post.report': '⚑ Пожаловаться',
      'post.reported': '⚑ Жалоба отправлена',
      'post.alreadyReported': '⚑ Вы уже жаловались',
      'compose.board': 'Раздел',
      'boards.label': 'Разделы',
      'board.all': 'Всё',
      'board.campus': 'Кампус',
      'board.study': 'Учёба',
      'board.dorms': 'Общага',
      'board.market': 'Барахолка',
      'board.clubs': 'Клубы и события',
      'feed.emptyBoard': 'В этом разделе пока пусто. Начните разговор!',
      'err.unknownBoard': 'Неизвестный раздел',
      'post.translate': '🌐 Перевести',
      'post.translateUnavailable': 'Сервер не умеет переводить этот язык.',
      'tr.translating': '🌐 Перевожу…',
      'tr.from.en': 'Переведено с английского',
      'tr.from.ru': 'Переведено с русского',
      'tr.from.kk': 'Переведено с казахского',
      'tr.showOriginal': 'Показать оригинал',
      'tr.showTranslation': 'Показать перевод',
      'post.openGoogle': 'Открыть в Google Переводчике ↗',
      'post.googleNote': 'Текст будет отправлен в Google.',
      'post.reply': '💬 Ответить',
      'reply.placeholder': 'Напишите ответ…',
      'reply.send': 'Ответить',
      'reply.as': 'Ответить как',
      'reply.nick': 'Псевдоним',
      'reply.verifiedNeedsSignIn': '✅ Подтверждённый Zcash (сначала войдите)',
      'err.tooManyReplies': 'У этого поста слишком много ответов',
      'compose.verifiedOnly': '🔒 Отвечать могут только подтверждённые',
      'post.verifiedOnly': '🔒 Ответы только от подтверждённых',
      'reply.verifiedOnlyNote': '🔒 Здесь отвечают только подтверждённые аккаунты. Войдите через ZcashMe, чтобы ответить.',
      'talk.label': 'Кто здесь говорит:',
      'err.verifiedOnly': 'В этой теме отвечать могут только подтверждённые аккаунты',
      'badge.anonymous': '🕶 Аноним',
      'badge.pseudonym': '🎭 Псевдоним',
      'badge.zcashme': '✅ Подтверждённый Zcash',
      'badge.demo': 'DEMO (не подтверждён)',
      'time.justNow': 'только что',
      'time.min': '{n} мин назад',
      'time.h': '{n} ч назад',
      'privacy.anonymous': 'Сохраняется: только текст и время. Ни ваш IP, ни аккаунт, даже если вы вошли.',
      'privacy.pseudonym': 'Сохраняется: текст, время, псевдоним и адрес для чаевых (если указан). Ничто не связывает пост с вами.',
      'privacy.zcashme': 'Публично: ваше имя в ZcashMe и унифицированный адрес (для чаевых). Все ваши подтверждённые посты можно связать между собой.',
      'account.signOut': 'Выйти',
      'account.signIn': 'Войти через ZcashMe',
      'account.notConfigured': 'Не настроено на этом сервере (ZCASHME_CLIENT_ID)',
      'account.postingAs': 'Вы публикуете как {name} · {addr}',
      'account.demoSuffix': ' (DEMO-аккаунт, не подтверждён)',
      'account.explain': 'ZcashMe доказывает, что вы владеете Zcash-кошельком: вы отправляете маленький защищённый платёж (0.002 ZEC) и получаете одноразовый код в зашифрованном мемо. Без пароля и почты.',
      'account.demo': 'Демо-аккаунт (только для проверки)',
      'account.signedIn': 'Вы вошли. Теперь можно публиковать как подтверждённый.',
      'feed.loadFailed': 'Не удалось загрузить посты: {msg}',
      'footer.built': 'Сделано для Zcash Build Weekend 2026 · Категория II ·',
      'footer.tests': 'тесты zcash-utils',
      'err.tipAddress': 'Неверный адрес для чаевых: {reason}',
      'err.tipShielded': 'Адрес для чаевых должен быть защищённым (u1… или zs1…)',
      'err.spam': 'Обнаружен спам',
      'err.tooManyPosts': 'Слишком много постов. Попробуйте через {n} с.',
      'err.signInToVerify': 'Войдите через ZcashMe, чтобы публиковать как подтверждённый',
      'err.postNotFound': 'Пост не найден',
      'err.tooManyReports': 'Слишком много жалоб',
      'err.bodyRequired': 'Напишите текст поста',
      'err.tooLong': 'Пост слишком длинный (максимум {n} символов)',
      'err.badChars': 'В посте есть недопустимые символы',
      'err.emptyLines': 'Слишком много пустых строк',
      'err.pseudoRequired': 'Укажите псевдоним',
      'err.pseudoLength': 'Псевдоним должен быть от {a} до {b} символов',
      'err.pseudoChars': 'В псевдониме есть недопустимые символы',
      'err.pseudoReserved': 'Этот псевдоним нельзя использовать',
      'err.tipInvalid': 'Неверный адрес для чаевых',
      'err.notConfigured': 'Вход через ZcashMe не настроен (ZCASHME_CLIENT_ID)',
      'err.requestFailed': 'Ошибка запроса ({n})',
    },

    kk: {
      'page.title': 'Campus Board · өз қалауыңша айт',
      'tagline': 'Өз қалауыңша жаз: анонимді, лақап атпен немесе Zcash арқылы расталған түрде.',
      'lang.label': 'Тіл',
      'compose.title': 'Жаңа жазба',
      'compose.placeholder': 'Кампуста не болып жатыр?',
      'compose.postAs': 'Кім ретінде жариялау',
      'id.anonymous': 'Аноним',
      'id.anonymous.desc': 'Атыңыз көрсетілмейді. Жазбамен бірге сіз туралы ештеңе сақталмайды.',
      'id.pseudonym': 'Лақап ат',
      'id.pseudonym.desc': 'Кез келген лақап ат. Әмияныңызбен байланыспайды.',
      'id.zcashme': 'Расталған Zcash',
      'id.zcashme.desc': 'ZcashMe арқылы расталған әмиян иесі. Оқырмандар сізге шайпұл жібере алады.',
      'pseudonym.label': 'Лақап ат',
      'pseudonym.placeholder': 'мысалы, night_owl',
      'tipAddress.label': 'Шайпұлға арналған мекенжай (міндетті емес, қорғалған u1… / zs1…)',
      'tipAddress.note': 'Шайпұл мекенжайы расталмаған деп көрсетіледі: кез келген адам кез келген мекенжайды қоя алады.',
      'publish': 'Жариялау',
      'feed.title': 'Соңғы жазбалар',
      'refresh': 'Жаңарту',
      'feed.empty': 'Әзірге жазба жоқ. Бірінші болыңыз!',
      'tip.title': '{name} үшін ZEC шайпұлы',
      'tip.theAuthor': 'автор',
      'tip.warning': '⚠ Бұл мекенжайды автордың өзі енгізген, ол расталмаған.',
      'tip.amount': 'Сомасы (ZEC)',
      'tip.help': 'Zcash әмиянымен сканерлеңіз (Zashi/Zodl, Zingo, Zkool…). Төлем мен мемо қорғалған: кім төлегенін және мемода не жазылғанын тек автор көреді. Сайт сіздің қаражатыңызға ешқашан қол тигізбейді.',
      'tip.open': 'Әмиянда ашу',
      'tip.close': 'Жабу',
      'tip.qrAlt': 'Zcash төлемінің QR-коды',
      'tip.qrFailed': '(QR кітапханасы жүктелмеді, төмендегі сілтемені пайдаланыңыз)',
      'post.tip': '💛 Шайпұл',
      'post.report': '⚑ Шағымдану',
      'post.reported': '⚑ Шағым жіберілді',
      'post.alreadyReported': '⚑ Сіз бұрын шағымдандыңыз',
      'compose.board': 'Бөлім',
      'boards.label': 'Бөлімдер',
      'board.all': 'Барлығы',
      'board.campus': 'Кампус',
      'board.study': 'Оқу',
      'board.dorms': 'Жатақхана',
      'board.market': 'Сауда',
      'board.clubs': 'Клубтар мен іс-шаралар',
      'feed.emptyBoard': 'Бұл бөлімде әзірге ештеңе жоқ. Әңгімені бастаңыз!',
      'err.unknownBoard': 'Белгісіз бөлім',
      'post.translate': '🌐 Аудару',
      'post.translateUnavailable': 'Сервер бұл тілді аудара алмайды.',
      'tr.translating': '🌐 Аударып жатырмын…',
      'tr.from.en': 'Ағылшын тілінен аударылды',
      'tr.from.ru': 'Орыс тілінен аударылды',
      'tr.from.kk': 'Қазақ тілінен аударылды',
      'tr.showOriginal': 'Түпнұсқаны көрсету',
      'tr.showTranslation': 'Аударманы көрсету',
      'post.openGoogle': 'Google Аудармашыда ашу ↗',
      'post.googleNote': 'Мәтін Google-ға жіберіледі.',
      'post.reply': '💬 Жауап беру',
      'reply.placeholder': 'Жауап жазыңыз…',
      'reply.send': 'Жауап беру',
      'reply.as': 'Кім ретінде жауап беру',
      'reply.nick': 'Лақап ат',
      'reply.verifiedNeedsSignIn': '✅ Расталған Zcash (алдымен кіріңіз)',
      'err.tooManyReplies': 'Бұл жазбаға жауаптар тым көп',
      'compose.verifiedOnly': '🔒 Тек расталған аккаунттар жауап бере алады',
      'post.verifiedOnly': '🔒 Тек расталған жауаптар',
      'reply.verifiedOnlyNote': '🔒 Мұнда тек расталған аккаунттар жауап береді. Жауап беру үшін ZcashMe арқылы кіріңіз.',
      'talk.label': 'Мұнда кім сөйлейді:',
      'err.verifiedOnly': 'Бұл тақырыпта тек расталған аккаунттар жауап бере алады',
      'badge.anonymous': '🕶 Аноним',
      'badge.pseudonym': '🎭 Лақап ат',
      'badge.zcashme': '✅ Расталған Zcash',
      'badge.demo': 'DEMO (расталмаған)',
      'time.justNow': 'жаңа ғана',
      'time.min': '{n} мин бұрын',
      'time.h': '{n} сағ бұрын',
      'privacy.anonymous': 'Сақталады: тек мәтін мен уақыт. IP-мекенжайыңыз да, аккаунтыңыз да сақталмайды, тіпті жүйеге кірген болсаңыз да.',
      'privacy.pseudonym': 'Сақталады: мәтін, уақыт, лақап атыңыз және шайпұл мекенжайы (көрсетілсе). Жазбаны сізбен ештеңе байланыстырмайды.',
      'privacy.zcashme': 'Жария: ZcashMe-дегі атыңыз және бірыңғай мекенжайыңыз (шайпұл үшін). Барлық расталған жазбаларыңызды бір-бірімен байланыстыруға болады.',
      'account.signOut': 'Шығу',
      'account.signIn': 'ZcashMe арқылы кіру',
      'account.notConfigured': 'Бұл серверде бапталмаған (ZCASHME_CLIENT_ID)',
      'account.postingAs': '{name} ретінде жариялайсыз · {addr}',
      'account.demoSuffix': ' (DEMO аккаунт, расталмаған)',
      'account.explain': 'ZcashMe сіздің Zcash әмиянын басқаратыныңызды дәлелдейді: шағын қорғалған төлем (0.002 ZEC) жібересіз де, шифрланған мемода бір реттік код аласыз. Құпиясөз де, пошта да керек емес.',
      'account.demo': 'Демо аккаунт (тек тексеру үшін)',
      'account.signedIn': 'Сіз кірдіңіз. Енді расталған ретінде жариялай аласыз.',
      'feed.loadFailed': 'Жазбаларды жүктеу мүмкін болмады: {msg}',
      'footer.built': 'Zcash Build Weekend 2026 үшін жасалған · II санат ·',
      'footer.tests': 'zcash-utils тесттері',
      'err.tipAddress': 'Шайпұл мекенжайы қате: {reason}',
      'err.tipShielded': 'Шайпұл мекенжайы қорғалған болуы керек (u1… немесе zs1…)',
      'err.spam': 'Спам анықталды',
      'err.tooManyPosts': 'Жазбалар тым көп. {n} секундтан кейін қайталаңыз.',
      'err.signInToVerify': 'Расталған ретінде жариялау үшін ZcashMe арқылы кіріңіз',
      'err.postNotFound': 'Жазба табылмады',
      'err.tooManyReports': 'Шағымдар тым көп',
      'err.bodyRequired': 'Жазба мәтінін енгізіңіз',
      'err.tooLong': 'Жазба тым ұзын (ең көбі {n} таңба)',
      'err.badChars': 'Жазбада рұқсат етілмеген таңбалар бар',
      'err.emptyLines': 'Бос жолдар тым көп',
      'err.pseudoRequired': 'Лақап атты енгізіңіз',
      'err.pseudoLength': 'Лақап ат {a}–{b} таңбадан тұруы керек',
      'err.pseudoChars': 'Лақап атта рұқсат етілмеген таңбалар бар',
      'err.pseudoReserved': 'Бұл лақап атты қолдануға болмайды',
      'err.tipInvalid': 'Шайпұл мекенжайы қате',
      'err.notConfigured': 'ZcashMe арқылы кіру бапталмаған (ZCASHME_CLIENT_ID)',
      'err.requestFailed': 'Сұраныс орындалмады ({n})',
    },
  };

  const LANGS = [
    { code: 'en', label: 'EN' },
    { code: 'ru', label: 'РУС' },
    { code: 'kk', label: 'ҚАЗ' },
  ];
  const LOCALE = { en: 'en-GB', ru: 'ru-RU', kk: 'kk-KZ' };
  const KEY = 'cb_lang';

  function detect() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved && DICT[saved]) return saved;
    } catch { /* storage blocked */ }
    for (const l of navigator.languages || [navigator.language || 'en']) {
      const c = String(l).slice(0, 2).toLowerCase();
      if (c === 'kk') return 'kk';
      if (c === 'ru') return 'ru';
      if (c === 'en') return 'en';
    }
    return 'en';
  }

  let lang = detect();

  function t(key, vars) {
    let s = (DICT[lang] && DICT[lang][key]) ?? DICT.en[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    return s;
  }

  // Known English server messages -> translation keys. Unknown messages are shown as is.
  const SERVER = [
    [/^Spam detected$/, 'err.spam'],
    [/^Too many posts\. Try again in (\d+)s\.$/, 'err.tooManyPosts', ['n']],
    [/^Sign in with ZcashMe to post as verified$/, 'err.signInToVerify'],
    [/^Post not found$/, 'err.postNotFound'],
    [/^Too many reports$/, 'err.tooManyReports'],
    [/^Post text is required$/, 'err.bodyRequired'],
    [/^Post is too long \(max (\d+) characters\)$/, 'err.tooLong', ['n']],
    [/^Post contains unsupported characters$/, 'err.badChars'],
    [/^Too many empty lines$/, 'err.emptyLines'],
    [/^Pseudonym is required$/, 'err.pseudoRequired'],
    [/^Pseudonym must be (\d+)-(\d+) characters$/, 'err.pseudoLength', ['a', 'b']],
    [/^Pseudonym contains unsupported characters$/, 'err.pseudoChars'],
    [/^This pseudonym is reserved$/, 'err.pseudoReserved'],
    [/^Invalid tip address: (.+)$/, 'err.tipAddress', ['reason']],
    [/^Invalid tip address$/, 'err.tipInvalid'],
    [/^Tip address must be shielded/, 'err.tipShielded'],
    [/^ZcashMe sign-in is not configured/, 'err.notConfigured'],
    [/^This post has too many replies$/, 'err.tooManyReplies'],
    [/^Unknown board$/, 'err.unknownBoard'],
    [/^Only verified accounts can reply in this thread$/, 'err.verifiedOnly'],
    [/^Request failed \((\d+)\)$/, 'err.requestFailed', ['n']],
  ];

  function serverError(msg) {
    const s = String(msg || '');
    for (const [re, key, names] of SERVER) {
      const m = s.match(re);
      if (m) {
        const vars = {};
        (names || []).forEach((n, i) => { vars[n] = m[i + 1]; });
        return t(key, vars);
      }
    }
    return s;
  }

  // Rough language guess for a post, done locally (nothing is sent anywhere):
  // Kazakh-only letters -> kk, otherwise mostly Cyrillic -> ru, mostly Latin -> en.
  function detectLang(text) {
    const s = String(text || '');
    if (/[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/.test(s)) return 'kk';
    const cyr = (s.match(/[а-яёА-ЯЁ]/g) || []).length;
    const lat = (s.match(/[a-zA-Z]/g) || []).length;
    if (!cyr && !lat) return null;
    return cyr >= lat ? 'ru' : 'en';
  }

  function apply(root = document) {
    document.documentElement.lang = lang;
    document.title = t('page.title');
    root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    root.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  }

  const listeners = [];
  function setLang(code) {
    if (!DICT[code] || code === lang) return;
    lang = code;
    try { localStorage.setItem(KEY, code); } catch { /* storage blocked */ }
    apply();
    listeners.forEach((fn) => fn(lang));
  }

  window.I18N = {
    t, apply, setLang, serverError, detectLang, LANGS, DICT,
    get lang() { return lang; },
    get locale() { return LOCALE[lang]; },
    onChange(fn) { listeners.push(fn); },
  };
})();
