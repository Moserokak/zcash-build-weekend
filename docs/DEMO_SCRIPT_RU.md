# Сценарий демо-видео Campus Board (≤ 3:00)

Правила организаторов: запись экрана и голос. Лицо, слайды и монтаж не нужны. Показывать то, что **работает**, а не планы.
Жюри говорит по-английски, поэтому ниже готовые фразы на английском. Читать можно с листа, медленно. Если трудно, можно говорить по-русски.

## Подготовка (за час до записи)

- [ ] `npm start`, открыть http://localhost:3000, масштаб браузера **125–150%**, язык **EN**.
- [ ] Живая лента: в `.env` вписать `SEED_TIP_ADDRESS=` **ваш адрес** (u1… или zs1… из вашего кошелька), затем выполнить `npm run seed -- --reset`.
  Появятся 12 постов и 13 ответов на трёх языках во всех разделах. У постов `night_owl`, `matrix_cat` и `code_samurai` будет кнопка 💛 с вашим адресом.
- [ ] Если есть Client ID, добавить один свой пост через ZcashMe.
- [ ] Телефон с Zcash-кошельком (Zashi/Zodl, Zingo или Zkool) и небольшой суммой: хватит 0.001 ZEC или тестовых TAZ с https://fauzec.com.
  Чаевые уходят на адрес автора, поэтому платите со **второго** кошелька (или кошелька друга) на свой адрес из поста.
- [ ] Заранее сделать **одну настоящую оплату**, чтобы в кошельке уже была подтверждённая транзакция. Подтверждение занимает минуты, и на видео можно показать её.
- [ ] Закрыть всё лишнее, выключить уведомления. **Не показывать** сид-фразу, ключи и баланс основного кошелька.
- [ ] Прогнать сценарий 2 раза без записи. Засечь время.

## Сценарий

| Время | Что на экране | Что говорить |
| --- | --- | --- |
| **0:00–0:20** | Главная страница, лента с постами; нажать вкладки 📚 Study и 🛒 Market, потом ✦ All | *"This is Campus Board, a message board for students. On campus you usually choose between fully anonymous boards full of spam and fakes, or real-name apps where speaking up is risky. Here you decide per post how much you reveal. Posts are grouped into boards: study, dorms, market, clubs."* |
| **0:20–0:50** | Написать пост, переключить три карточки: Anonymous → Pseudonym → Verified Zcash. Показать строку внизу «Stored: …», она меняется | *"Every post has three identity levels. Anonymous stores only the text and time: no IP, no account. Pseudonym is a nickname. Verified Zcash proves you own a Zcash wallet."* Опубликовать анонимно. |
| **0:50–1:00** | Pseudonym, ввести `Verified Bob` → ошибка | *"You can't fake the verified badge: names like 'Verified' or 'Admin' are rejected."* |
| **1:00–1:40** | **Вход через ZcashMe** (если есть Client ID): нажать «Sign in with ZcashMe», показать платёж 0.002 ZEC и код из мемо, вернуться, опубликовать пост с ✅ | *"Sign in with ZcashMe: I send a tiny shielded payment and get a one-time code back in an encrypted memo. No email, no password. Now my post has a verified badge and my unified address for tips."* |
| ↳ без Client ID | «Use demo account» → пост с меткой **DEMO (not verified)** | *"Real sign-in uses ZcashMe's OpenID Connect flow, covered by automated tests against a mock provider. Here I use a demo account, and the app clearly labels it as not verified."* |
| **1:40–2:20** | **Чаевые:** вкладка 🛒 Market, у поста `night_owl` нажать 💛 Tip, показать предупреждение «not verified», QR. Отсканировать телефоном, показать в кошельке адрес, сумму и мемо `Tip for Campus Board post #N`. Отправить. Показать транзакцию в кошельке (можно заранее подтверждённую) | *"Readers can tip authors in ZEC. The app builds a ZIP-321 payment request with a memo. My wallet reads the address, amount and memo. The payment is shielded: only the author sees who paid and what the memo says. The site never touches the funds."* |
| **2:20–2:40** | 💬 Reply под анонимным постом: ответить как Pseudonym, затем показать жалобу ⚑ | *"Replies choose their identity too, so an anonymous question can get a verified answer that you can tip. Spam is handled with rate limits and community reports."* |
| **2:40–3:00** | Нажать **ҚАЗ**, потом **РУС**: вся страница переключается | *"The interface works in English, Russian and Kazakh. Everything runs from one Node server with no third-party scripts or fonts. Code, tests and privacy notes are in the README. Thank you!"* |

## Если что-то пошло не так
- Транзакция долго не подтверждается: покажите заранее сделанную, уже подтверждённую оплату в кошельке.
- Вход через ZcashMe не работает: используйте вариант с демо-аккаунтом, он честно помечен.
- Видео длиннее 3:00: сократите кусок с ответами и жалобами (2:20–2:40).

## После записи
1. Проверить, что в кадре нет сид-фразы, ключей, баланса основного кошелька, телефона или почты.
2. Опубликовать видео в топике **Submission** в Telegram @zcashkz, скопировать ссылку на пост.
3. `git rev-parse HEAD`: скопировать **полный** хеш коммита.
4. Заполнить форму сдачи: ссылка на пост, ссылка на репозиторий, хеш, категория II. После этого ничего не менять в репозитории.
