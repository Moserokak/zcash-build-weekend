# Сценарий демо-видео Campus Board (≤ 3:00)

Правила организаторов: запись экрана и голос. Лицо и монтаж не нужны. Показывать то, что **работает**, а не планы.

Видео состоит из трёх частей, как у сильных команд: **слайды** (о чём проект) → **живой показ сайта** → **слайды** (приватность и финал).
Слайды уже готовы в проекте: http://localhost:3000/slides.html. Листать: стрелка → или пробел, назад: ←, полный экран: **F**.
Жюри говорит по-английски, поэтому ниже готовые фразы на английском. Читать можно с листа, медленно. Если трудно, можно говорить по-русски.

## Подготовка (за час до записи)

- [ ] В `.env` должно быть `DEMO_LOGIN=1` (вход через ZcashMe на localhost недоступен: так ответила команда ZcashMe, это честно описано в README).
- [ ] Свежая лента: в `.env` вписать `SEED_TIP_ADDRESS=` **ваш адрес** (u1… или zs1… из вашего кошелька), затем `npm run seed -- --reset`.
  Появятся 13 постов и 14 ответов на трёх языках. У постов `night_owl`, `matrix_cat` и `code_samurai` будет кнопка 💛 с вашим адресом.
- [ ] `npm start`, открыть http://localhost:3000, масштаб браузера **125–150%**, язык **EN**.
- [ ] Проверить, что вы **вышли** из демо-аккаунта (вверху справа кнопка «Sign in with ZcashMe», а не «DEMO · Demo Student»). Иначе главный момент не сработает.
- [ ] Телефон с Zcash-кошельком (Zashi, Zingo или Zkool) и небольшой суммой: хватит 0.001 ZEC или тестовых TAZ с https://fauzec.com.
  Чаевые уходят на адрес автора, поэтому платите со **второго** кошелька (или кошелька друга) на свой адрес из поста.
- [ ] Заранее сделать **одну настоящую оплату**, чтобы в кошельке уже была подтверждённая транзакция. Подтверждение занимает минуты, и на видео можно показать её.
- [ ] Закрыть всё лишнее, выключить уведомления. **Не показывать** сид-фразу, ключи и баланс основного кошелька.
- [ ] Прогнать сценарий 2 раза без записи. Засечь время.
- [ ] **После репетиций перезапустить сайт** (в окне с `npm start` нажать Ctrl + C, потом снова `npm start`) и снова `npm run seed -- --reset`. Защита от спама разрешает не больше 5 постов за 10 минут с одного компьютера, и после двух репетиций на записи посты перестанут публиковаться.

## Как записать (Windows, без лишних программ)

1. Откройте браузер, вкладка 1: http://localhost:3000/slides.html, вкладка 2: http://localhost:3000. Нажмите **F11** (браузер на весь экран).
2. Нажмите **Win + G**, откроется Xbox Game Bar. В окне «Запись» включите микрофон (значок 🎙), или позже нажмите **Win + Alt + M**.
3. Встаньте на вкладку со слайдами и нажмите **Win + Alt + R**: запись началась. Ещё раз **Win + Alt + R**: запись остановлена.
4. Видео появится в папке «Видео → Клипы» (`C:\Users\<вы>\Videos\Captures`).
5. Переключаться между вкладками: **Ctrl + Tab**. Game Bar записывает одно окно браузера, поэтому всё делайте в нём (кроме телефона).
6. Ошиблись? Ничего страшного: начните запись заново. Или пришлите видео сюда, обрежем лишнее.

## Сценарий (≈ 2:45)

⭐ — главный, уникальный момент. Его нельзя вырезать.

| Время | Что на экране | Что говорить |
| --- | --- | --- |
| **0:00–0:08** | Слайд 1 «Campus Board» | *"Hi! This is Campus Board, built for Zcash Build Weekend, category two: identity, access and communication."* |
| **0:08–0:20** | Слайд 2 «The problem» | *"Students want to speak up about campus life. But anonymous boards spread rumours, and real-name apps keep people quiet."* |
| **0:20–0:32** | Слайд 3 «How it works» | *"On Campus Board every post picks who you are: anonymous, a pseudonym, or a verified Zcash wallet. And readers can tip any author in shielded ZEC."* |
| **0:32–0:42** | Слайд 4 «The new idea», дождаться печати 🔒 | *"And the new idea: ask anonymously, but get answers you can trust."* |
| **0:42–0:45** | Слайд 5 «Let's try it» → **Ctrl + Tab** на сайт | *"Let's try it."* |
| **0:45–1:00** | Сайт. Пощёлкать карточки Anonymous → Pseudonym → Verified Zcash, показать строку «Stored: …». Pseudonym + `Verified Bob` → Publish → ошибка | *"Anonymous stores only the text and time: no IP, no account. Pseudonym is a nickname. And nobody can fake the badge: 'Verified Bob' is rejected."* |
| ⭐ **1:00–1:45** | Выбрать Anonymous. Написать `Is it true the winter exams are moved by a week?` Поставить галочку **🔒 Only verified accounts can reply**. Publish → печать 🔒. Нажать 💬 Reply → форма трясётся. Нажать **Use demo account** → форма ответа открылась сама. Написать `No, the schedule didn't change. Official letter from the dean today.` → Reply. Показать полосу **Who's talking** | *"I ask anonymously, but I lock the thread: only verified wallets may answer. No anonymous rumours in the replies, and the server enforces it. Now I sign in and my answer is accepted. The 'Who's talking' bar shows who stands behind a discussion. This is a demo account, clearly labelled DEMO, because ZcashMe can't register localhost. The real ZcashMe sign-in is implemented and tested."* |
| **1:45–2:20** | **Чаевые:** вкладка 🛒 Market, у поста `night_owl` нажать 💛 Tip, QR. Отсканировать телефоном, показать в кошельке адрес, сумму и мемо, отправить. Показать транзакцию в кошельке | *"Readers can tip authors in ZEC. The app builds a ZIP-321 payment request with a memo. The payment is shielded: only the author sees who paid. The site never touches the funds."* |
| **2:20–2:30** | Нажать **РУС**, потом **ҚАЗ**: страница и посты переводятся | *"The interface works in English, Russian and Kazakh, and posts are translated by the server."* |
| **2:30–2:40** | **Ctrl + Tab** на слайды, слайд 6 «Privacy» | *"Tips are shielded, anonymous posts store no IP, and the page loads nothing from third parties."* |
| **2:40–2:48** | Слайд 7 «Try it yourself» | *"Code, tests and honest limits are in the README. Speak freely, answer honestly. Thank you!"* |

Перед записью: на вкладке со слайдами нажмите ← несколько раз, чтобы начать со слайда 1. Слайд 5 «Let's try it» стоит перед сайтом, поэтому после сайта на вкладке со слайдами нажмите → один раз, чтобы попасть на слайд 6.

## Если что-то пошло не так
- Печать 🔒 не появилась: вы опубликовали без галочки. Просто опубликуйте ещё раз с галочкой.
- После «Use demo account» форма не открылась: нажмите 💬 Reply ещё раз.
- Транзакция долго не подтверждается: покажите заранее сделанную, уже подтверждённую оплату в кошельке.
- Видео длиннее 3:00: сократите кусок с языками (2:15–2:40). Главный момент ⭐ не сокращайте.

## После записи
1. Проверить, что в кадре нет сид-фразы, ключей, баланса основного кошелька, телефона или почты.
2. Опубликовать видео в топике **Submit your project** в Telegram @zcashkz, скопировать ссылку на пост.
3. `git rev-parse HEAD`: скопировать **полный** хеш коммита.
4. Заполнить форму сдачи: ссылка на пост, ссылка на репозиторий, хеш, категория II. После этого ничего не менять в репозитории.
