# Сценарий демо-видео Campus Board (≤ 3:00)

Правила организаторов: запись экрана и голос. Лицо, слайды и монтаж не нужны. Показывать то, что **работает**, а не планы.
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

## Сценарий

⭐ — главный, уникальный момент. Его нельзя вырезать.

| Время | Что на экране | Что говорить |
| --- | --- | --- |
| **0:00–0:20** | Главная страница, лента. Нажать вкладки 📚 Study и 🛒 Market, потом ✦ All | *"This is Campus Board, a message board for students. On campus you usually choose between anonymous boards full of rumours and fakes, or real-name apps where speaking up is risky. Here you decide per post how much you reveal."* |
| **0:20–0:45** | Пощёлкать три карточки Anonymous → Pseudonym → Verified Zcash, показать, как меняется строка «Stored: …». Выбрать Pseudonym, ввести `Verified Bob` и нажать Publish → ошибка | *"Three identity levels. Anonymous stores only the text and time: no IP, no account. Pseudonym is a nickname. Verified Zcash proves you own a Zcash wallet. And you can't fake the badge: names like 'Verified Bob' are rejected."* |
| ⭐ **0:45–1:35** | **Слух против правды.** Выбрать Anonymous. Написать: `Is it true the winter exams are moved by a week?` Поставить галочку **🔒 Only verified accounts can reply**. Publish → на пост «падает» печать 🔒. Нажать 💬 Reply → форма трясётся: «Only verified accounts can reply here». Нажать **Use demo account** → страница сама возвращается к форме ответа. Написать `No, the schedule didn't change. Official letter from the dean today.` → Reply. Показать полосу **Who's talking** | *"Here is what makes Campus Board different. I ask anonymously, but I lock the thread: only verified wallets may answer. No anonymous rumours in the replies. The server enforces it, even for replies to replies. Now I sign in, and my answer is accepted. The 'Who's talking' bar shows readers at a glance who stands behind a discussion. Sign-in here is a demo account, clearly labelled DEMO, because ZcashMe can't register localhost; the real ZcashMe flow is implemented and tested."* |
| **1:35–2:15** | **Чаевые:** вкладка 🛒 Market, у поста `night_owl` нажать 💛 Tip, показать предупреждение «not verified», QR. Отсканировать телефоном, показать в кошельке адрес, сумму и мемо `Tip for Campus Board post #N`. Отправить. Показать транзакцию в кошельке (можно заранее подтверждённую) | *"Readers can tip authors in ZEC. The app builds a ZIP-321 payment request with a memo. My wallet reads the address, amount and memo. The payment is shielded: only the author sees who paid and what the memo says. The site never touches the funds."* |
| **2:15–2:40** | Нажать **РУС**: интерфейс на русском, английские посты переведены («🌐 Translated from…», «Show original»). Потом **ҚАЗ** | *"Kazakhstan campuses speak three languages, so the interface works in English, Russian and Kazakh, and posts are translated by the server: the reader's browser never talks to a translation service."* |
| **2:40–3:00** | Вернуть **EN**, прокрутить ленту наверх | *"No third-party scripts or trackers, one Node server, 34 automated tests. Code and privacy notes are in the README. Speak freely, answer honestly. Thank you!"* |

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
