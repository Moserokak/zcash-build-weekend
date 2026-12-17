# Передача дел: всё, что сделано до 18.12.2026

> **Для Claude в новом аккаунте:** прочитай этот файл целиком, потом `README.md` и `docs/PLAN_RU.md`.
> Пользователь — новичок в программировании, говорит по-русски. Объясняй просто и пошагово, а действия по возможности делай сам.

## Кто и что

- Участник: **соло** (от команды с другом отказались). GitHub: **Moserokak**.
- Хакатон: **Zcash Build Weekend**, https://buildz.cash, онлайн, Telegram **@zcashkz**.
- Сроки: **сб 19.12.2026, 11:00 → вс 20.12.2026, 23:59** (UTC+5).
- Регистрация на Luma: **есть**.
- Выбрана **категория II: Identity, Access & Communication** (призы $350 / $200 / $100, минимум для 1 места 80/100).
  Категории IV и VI рассматривали и отклонили (IV показалась сложной, VI не понравилась).

## Проект: Campus Board

Доска сообщений для студентов. Для каждого поста автор выбирает уровень идентичности:
🕶 аноним · 🎭 псевдоним · ✅ подтверждённый Zcash (вход через ZcashMe) + 💛 чаевые в ZEC (ZIP-321 QR).

### Устройство
| Файл | Что делает |
| --- | --- |
| `server.js` | HTTP-сервер, маршруты API, защита (CSP, проверка Origin, rate limit) |
| `src/oidc.js` | Вход через ZcashMe: OpenID Connect + PKCE, `https://auth.zcash.me` |
| `src/db.js` | SQLite (встроенный `node:sqlite`), таблицы posts и reports |
| `src/validate.js` | Проверка текста, псевдонимов (запрет «Admin», «Verified»…), адресов |
| `src/ratelimit.js` | Лимит постов; IP хранится только как HMAC, в памяти |
| `src/sessions.js` | Сессии в памяти, cookie `cb_sid` |
| `public/` | Интерфейс: `index.html`, `app.js`, `style.css`, `zcash-utils.js` (адреса, ZIP-321, мемо) |
| `test/` | 20 тестов `npm test`, включая полный вход через поддельный ZcashMe |
| `public/tests.html` | 20 браузерных тестов zcash-utils |

Зависимостей npm **нет**. Нужен Node.js 22.13+ (на компьютере пользователя стоят Node 26.15 и Git 2.56).

### Запуск
```
git clone https://github.com/Moserokak/zcash-build-weekend.git
cd zcash-build-weekend
copy .env.example .env      (в .env поставить DEMO_LOGIN=1 для демо-входа)
npm test
npm start                   (открыть http://localhost:3000)
```
Если `git clone` ругается «Filename too long»: `git -c core.longpaths=true clone ...`

## Статус

✅ Готово и проверено в браузере 18.12: анонимные посты, псевдонимы с чаевыми (предупреждение «адрес не проверен»), демо-вход (метка «DEMO (not verified)»), окно чаевых с QR, жалобы, удаление модератором. Все 40 тестов проходят. README по шаблону организаторов.

⏳ **Не сделано:**
1. **Client ID от ZcashMe.** Без него настоящий вход не работает (работает только `DEMO_LOGIN=1`). ZcashMe регистрирует клиентов вручную (список в их коде, см. github.com/zcashme/zcash-verification-service/tree/main/integrations). Почта организаторов `support@zcash.me`, то есть это одна команда. Текст для Telegram @zcashkz:
   > Hi! I'm building a campus message board for Category II with "Sign in with ZcashMe" (OIDC at auth.zcash.me). Could you register a client for my hackathon app? Redirect URI: http://localhost:3000/callback. Thanks!
2. В README вписать полное имя вместо `<Full name>`.
3. Идеи на хакатон (по приоритету): перевод интерфейса на казахский/русский; ответы на посты; проверка чаевых настоящими кошельками (Zashi/Zodl, Zingo, Zkool) с таблицей результатов в README; видео-демо (`docs/DEMO_SCRIPT_RU.md`).
4. **Сдача до вс 23:59:** видео ≤3 мин в топик Submission в Telegram → форма (ссылка на пост, ссылка на репозиторий, **полный хеш последнего коммита** `git rev-parse HEAD`, категория II, номер +7). После дедлайна ничего не менять.

## Важные правила хакатона (кратко)
- Работу до события делать можно, но в README надо честно написать, что сделано заранее (уже написано).
- AI можно, но указать, что сгенерировано (уже указано), и уметь объяснить код.
- Никаких ключей, сид-фраз, `.env` в репозитории (`.gitignore` настроен).
- Баллы: работоспособность 30%, Zcash 25%, польза 20%, приватность 15%, код и документация 10%.
