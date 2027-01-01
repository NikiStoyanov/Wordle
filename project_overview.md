# Wordle Full-Stack Platform — Пълен технически анализ и описание на проекта

> **Актуализация (01.01.2027):** Проектът е завършен и деплойнат на [https://wordle-game-challenge.web.app](https://wordle-game-challenge.web.app) (Firebase Hosting + Azure App Service с Entra ID OIDC & Managed Identity към Azure SQL). След първоначалния анализ по-долу бяха добавени: премахване на имейли/SendGrid (username-only auth), двуезична **EN / BG** поддръжка (163k български думи + кирилска клавиатура + `PUT /api/auth/language`), 404 защита за `/admin`, guest-to-account sync, lazy-loaded маршрути (`374 kB` initial bundle), SignalR `onreconnected` синхронизация, Multiplayer Hard Mode + История + Класация, фоново почистване (`RoomCleanupService`), диалози за потвърждение в Админ панела и [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml).

Този документ предоставя подробен технически справочник на вътрешната работа на сървъра и клиента.

---

## 1. Общ преглед и технологичен стек

Проектът представлява пълнофункционална уеб платформа **Wordle** с клиент-сървър архитектура:

- **Backend (`Wordle.Server`):**
  - **ASP.NET Core (.NET 10.0)** организиран като **folder-by-feature монолит** в 2 проекта: `Wordle.Server.Api` (цялото уеб приложение) и `Wordle.Server.Tests` (интеграционни и юнит тестове).
  - **Entity Framework Core `10.0.12`** с **SQL Server** (`Server=.;Database=Wordle` в Development).
  - **Автентикация и оторизация:** JWT Bearer (`System.IdentityModel.Tokens.Jwt 8.23.0`), BCrypt хеширане на пароли (`BCrypt.Net-Next 4.2.0`), RBAC роли (`User`, `Admin`).
  - **Имейли:** **Twilio SendGrid (`9.29.3`)** за потвърждаване на имейл и нулиране на парола (с Development конзолен fallback).
  - **Real-time комуникация:** **ASP.NET Core SignalR** (`MultiplayerHub` на `/hubs/multiplayer`).
  - **Документация и защита:** Built-in OpenAPI + Scalar (`Scalar.AspNetCore 2.17.6`), `IExceptionHandler` (`GlobalExceptionHandler`), Rate Limiting (`auth` и `guess` политики).
  - **Тестове:** xUnit `2.9.3`, Moq `4.21.0`, EF Core InMemory `10.0.0`.
- **Frontend (`wordle-client`):**
  - **Angular `22.1.x`** със Standalone компоненти, Reactive/Signal state управление (`signal`, `computed`, `effect`), Reactive Forms (`Login`, `Register`, `Profile`, `ForgotPassword`, `ResetPassword`, `MultiplayerLobby`) и `FormsModule` (`Admin`).
  - **Real-time клиент:** `@microsoft/signalr 11.0.0`.
  - **Тестове:** Vitest `4.0.8` + `jsdom 28.0.0`, TypeScript `~6.0.2`.
- **CI/CD:** GitHub Actions workflow ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) за автоматичен билд и тестове при push/PR към `main`.

---

## 2. Анализ на текущото състояние (към 28.12.2026)

### 2.1 Какво е реализирано и работи

| Модул                       | Статус   | Основни възможности                                                                                                                                                                                                                                           |
| :-------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Сингълплеър Daily**       | Завършен | Дневни предизвикателства по дата (UTC), език (`en`) и дължина **3–8 букви**. Профили с прогрес в БД (`UserDailyAttempts`) и Guest режим в `localStorage`.                                                                                                     |
| **Practice / Free Play**    | Завършен | Неограничени случайни думи с уникална сесия (`PracticeGame.PublicId` GUID), възстановяване при рефреш от `sessionStorage` и поддръжка за гости/регистрирани.                                                                                                  |
| **Hard Mode & UI/UX**       | Завършен | Сървърна валидация на разкрити зелени и жълти подсказки (`HARD_MODE_*`), Light/Dark тема, High Contrast режим, flip/shake/bounce анимации, UTC countdown и emoji Share.                                                                                       |
| **Per-length статистики**   | Завършен | Отделни `CurrentStreak`, `MaxStreak`, изиграни/спечелени, `Win %` и `GuessDistribution` (1–6) за всяка дължина от 3 до 8 в `UserWordStats`.                                                                                                                   |
| **Автентикация и SendGrid** | Завършен | Регистрация (с опционален имейл), вход, смяна на име и парола, заявка/повторно изпращане/потвърждаване с 6-цифрен код (15 мин), Forgot/Reset парола с SHA-256 токен (30 мин), Delete Account с анонимизация (`deleted_{id}_...`).                             |
| **Мултиплейър (SignalR)**   | Завършен | 6-знакови стаи (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), тайна обща дума, скрита дъска на опонента (само цветове `LetterState[]`), реалновременни събития `PlayerJoined`, `OpponentProgressUpdated`, `MatchFinished`, `RematchCreated`, Forfeit/Cancel и Rematch. |
| **Админ панел (`/admin`)**  | Завършен | Role-based достъп (`UserRole.Admin` + `adminGuard` + `[Authorize(Roles = "Admin")]`), Dev seed `admin` / `Admin123!`, 5 таба (_Overview_, _Users_, _Dictionary_, _Daily Challenges_, _Matches_) с търсене, пагинация и SignalR прекратяване на мачове.        |
| **Речници**                 | Завършен | `english.txt` съдържа **370 105** реда (валидни думи за опити); `english-answers.txt` съдържа **4 760** подбрани думи за отговори (`IsAnswerCandidate = true`).                                                                                               |

### 2.2 Резултати от актуалните проверки (изпълнени на 28.12.2026)

1. **Бекенд тестове (`dotnet test Wordle.Server\Wordle.Server.slnx --no-restore`):**
   - **47 / 47 теста преминават успешно** (0 провалени, 0 пропуснати) в 8 тест класа (с реален EF Core InMemory `WordleDbContext`, без мокване на репозиторита).
   - `dotnet ef migrations has-pending-model-changes`: потвърдено `No changes have been made to the model since the last migration.`
2. **Фронтенд тестове (`npm test -- --watch=false`):**
   - **16 от 17 файла (60 от 61 теста) преминават**, но **1 тест пропада**:
     - Файл: `wordle-client/src/app/features/game/components/stats-modal/stats-modal.spec.ts`
     - Тест: `StatsModal > should display guest stats and switch length tabs`
     - Причина: ред 28 записва победа за фиксираната дата `'2026-12-18'`. Тъй като `StatsModal` вика `guestProgress.getAllGuestStats()` без аргумент за дата, методът използва текущата дата (`2026-12-28`). По правилата за streak (`lastWonDate` да е днес или вчера) поредицата изтича на `0`, а тестът очаква `1`.
3. **Фронтенд продукционен билд (`npm run build`):**
   - Завършва успешно (`dist/wordle-client`), lazy chunk `admin` е `32.60 kB`.
   - **1 Warning:** началният пакет е `517.20 kB`, което надхвърля конфигурационния бюджет `maximumWarning: 500kB` със `17.20 kB` (в `angular.json`).

---

## 3. Какво остава да се направи (Приоритети и технически дълг)

### Приоритет 1: Критични поправки и конфигурация преди deploy

1. **Поправка на time-dependent теста в `stats-modal.spec.ts`:**
   - В `stats-modal.spec.ts` ред 28 да се подава динамична днешна UTC дата (`new Date().toISOString().slice(0, 10)`) вместо твърдо кодираната `'2026-12-18'`, или да се използва `vi.useFakeTimers()`, за да не чупят тестовете на следващия ден.
2. **Git почистване и версия контрол:**
   - Текущото работно дърво има много некомитнати промени след commit `66a044b`.
   - В Git са проследени кеш файлове от `wordle-client/.angular/cache/...` и настройки от `wordle-client/.idea/...`. Трябва да се добави `.angular/` в `.gitignore`, да се премахнат кеш файловете от индекса (`git rm -r --cached wordle-client/.angular`) и промените да се структурират в чисти commits.
3. **Продукционни тайни и настройки (`appsettings.json` / User Secrets / Env Vars):**
   - Попълване на `ConnectionStrings:DefaultConnection`, силен `Jwt:Key` (минимум 32 байта), `SendGrid:ApiKey`, верифициран `SendGrid:FromEmail`, реален `SendGrid:FrontendBaseUrl`, както и `AdminSeed:Username` / `AdminSeed:Password` / `AdminSeed:Email` (извън Development `DbSeeder.SeedAdminUserAsync` не създава администратор по подразбиране).
   - Попълване на реалния фронтенд домейн в `AllowedOrigins` (в момента `Program.cs` има fallback placeholder `https://wordle-client.azurewebsites.net`).

### Приоритет 2: Качество, тестово покритие и оптимизация

4. **Намаляване на началния Angular bundle под 500 kB:**
   - Преминаване към `loadComponent` (както е при `/admin`) за маршрутите `/profile`, `/multiplayer`, `/multiplayer/:roomCode`, `/login`, `/register`, `/forgot-password`, `/reset-password` в `app.routes.ts`. Така тежкият `@microsoft/signalr` клиент няма да влиза в началния `main` bundle.
5. **Липсващи unit/integration тестове:**
   - Frontend: липсват `.spec.ts` тестове за `MultiplayerRoom`, `ForgotPassword`, `ResetPassword` и `GuestProgressService`.
   - Backend: `AuthController`, `MultiplayerController` и `AdminController` нямат директни контролер/интеграционни тестове (има само за `GameController` и `GlobalExceptionHandler` в `InfrastructureIntegrationTests.cs`).
   - E2E тестове (напр. Playwright/Cypress) за пълния потребителски поток.
6. **Потвърждаване на разрушителни действия в Админ панела:**
   - В `admin.ts` / `admin.html` бутоните за soft-delete на потребител, изтриване на дума и `Cancel Match` се изпълняват директно с един клик без диалог за потвърждение.
7. **Дребни edge cases, забелязани в кода:**
   - `UserRepository.GetByIdAsync` (`UserRepository.cs:23`) използва `FindAsync(id)`. За по-голяма сигурност с EF Core Global Query Filter (`!u.IsDeleted`) е по-надеждно да се ползва `FirstOrDefaultAsync(u => u.Id == id)`.
   - В `MultiplayerRoom` (`multiplayer-room.ts`) и `MultiplayerService` (`multiplayer.service.ts`): при `onreconnected` клиентът се присъединява обратно към SignalR групата, но не извиква повторно `getMatchState`, за да синхронизира евентуално пропуснато събитие по време на разкачване.
   - Липсва фонов процес / TTL почистване за изоставени `Waiting` мултиплейър стаи или стари незавършени `PracticeGames`.

### Приоритет 3: Планирани функционалности (Многоезичност & Полировка)

8. **Завършване на i18n и многоезична версия (например български):**
   - Базата вече поддържа колона `Language` (`Word`, `DailyChallenge`, `UserWordStats`, `PracticeGame`, `MultiplayerMatch`) и `User.PreferredLanguage`.
   - На фронтенда обаче множество низове в HTML/TS (`header.html`, `admin.html`, `profile.html`, `login.html`, `board.ts` като `'Not enough letters'`, `'Game Over!'`, `'The word was ...'`) не четат от `I18nService`, а са твърдо кодирани на английски.
   - Липсват UI превключвател за език (интерфейс + речник), преводен файл (напр. `bg.ts`), кирилска подредба в `keyboard-layouts.ts`, endpoint за обновяване на `User.PreferredLanguage` и избор на език в UI на Админ панела.
9. **Допълнителни gameplay & ops екстри:**
   - Hard Mode опция за Мултиплейър дуели.
   - Контейнеризация (`Dockerfile` / `docker-compose.yml` за API + Angular + SQL Server).
   - Предварително генериране на ежедневни предизвикателства точно в 00:00 UTC чрез background service (в момента ако сървърът не е рестартиран на новата дата, предизвикателството се създава мързеливо при първата заявка през `GetOrCreateAsync`).

---

## 4. Как работи Сървърът (`Wordle.Server`)

### 4.1 Folder-by-Feature монолитна структура

Бекендът е организиран в един основен проект (`Wordle.Server.Api`) + проект за тестове (`Wordle.Server.Tests`):

- **`Data/`**: `WordleDbContext`, `DbSeeder`, `Entities/` (7-те таблични модела + `Enums.cs`) и `Migrations/` (всички 9 миграции + model snapshot).
- **`Common/`**: споделена инфраструктура (`ApiControllerBase`, `DomainException`, `GlobalExceptionHandler`, `StatsCalculator`) и `Security/` (`IEmailService` за SendGrid, `SendGridEmailService`, `SendGridOptions`, `TokenService`).
- **`Features/Auth/`**, **`Features/Game/`**, **`Features/Multiplayer/`**, **`Features/Admin/`**: всеки модул съдържа контролера, сървиса/сървисите, хъба и обединените DTO-та на едно място; сервизите работят директно с `WordleDbContext` без междинен Repository слой.
- **`Wordle.Server.Tests`**: тества сервизите директно срещу EF Core InMemory (`TestHelpers.CreateDbContext()`), като се моква единствено външната I/O граница `IEmailService`.

### 4.2 Стартиране и HTTP Pipeline (`Program.cs`)

1. **CORS (`AllowWordleClient`)**: чете `AllowedOrigins` от конфигурацията (с fallback `http://localhost:4200`, `https://localhost:4200`, `https://localhost:44444`, `https://wordle-client.azurewebsites.net`) и позволява `AllowCredentials()` (задължително за SignalR).
2. **DI контейнер**: регистрира `WordleDbContext` (SQL Server), 8-те репозиторита, `SendGridOptions`, `AuthServiceOptions` (`ExposeVerificationCodePreview = IsDevelopment && липсва SendGrid:ApiKey`), `SendGridEmailService`, 6-те сървиса (`Auth`, `DailyChallenge`, `Practice`, `Multiplayer`, `Admin`, `Game`), `TokenService` и SignalR.
3. **JWT валидация & SignalR автентикация**: валидира `Issuer`, `Audience`, `Lifetime` и `IssuerSigningKey` (изисква ключ ≥ 32 байта, иначе хвърля `InvalidOperationException` при старт). В `OnMessageReceived`, ако заявката започва с `/hubs/multiplayer`, чете токена от query параметъра `access_token` (тъй като WebSockets/EventSource не подават стандартен `Authorization` header).
4. **Rate Limiting**:
   - `"auth"`: 20 заявки в минута на IP адрес (за `/register`, `/login`, `/email/resend`, `/forgot-password`, `/reset-password`).
   - `"guess"`: 90 заявки в минута на потребител/IP (за опити в игра, старт на практика и създаване на стая).
5. **Глобална обработка на грешки (`GlobalExceptionHandler`)**:
   - Преобразува домейн изключения в JSON `{ errorCode, message }` (плюс `details` само за `500` в Development):
     - `ValidationException` -> `400 Bad Request`
     - `AuthenticationException` -> `401 Unauthorized`
     - `NotFoundException` -> `404 Not Found`
     - `ConflictException` -> `409 Conflict`
     - Всички други -> `500 Internal Server Error`
6. **JSON сериализация**: глобално добавен `JsonStringEnumConverter` — енъмите `LetterState`, `MatchStatus`, `UserRole` се сериализират като низове (`"Correct"`, `"InProgress"`, `"Admin"`).
7. **Автоматично стартиране на базата**: при старт на приложението `DbSeeder` извиква `MigrateAsync()`, зарежда думите от `english.txt` + `english-answers.txt`, генерира днешните дневни предизвикателства (`SeedDailyChallengesAsync`) за дължини 3–8 и създава/промотира начален администратор (`SeedAdminUserAsync`).

### 4.3 База данни и миграции (`WordleDbContext`)

Схемата се състои от 7 таблици:

1. **`Words`**: `Id`, `Text` (max 50), `Length`, `Language` (max 10, default `'en'`), `IsActive`, `IsAnswerCandidate` (default `true`). Уникален индекс `(Text, Language)` и композитен индекс `(Length, Language, IsActive, IsAnswerCandidate)` за бърз избор на думи.
2. **`Users`**: `Id`, `Username` (уникален, max 50), `Email` (max 256, filtered unique index при `Email IS NOT NULL`), `PendingEmail`, `EmailVerificationCode`, `EmailVerificationCodeExpiry`, `PasswordHash`, `Role` (`User`/`Admin` като string max 20), стари сумарни полета (`CurrentStreak`, `MaxStreak`, `TotalGamesPlayed`, `TotalGamesWon`), `PasswordResetTokenHash`, `PasswordResetTokenExpiry`, `PreferredLanguage` (`'en'`), `IsDeleted`. **Query Filter:** `!IsDeleted`.
3. **`DailyChallenges`**: `Id`, `Date`, `Length`, `Language`, `WordId` (FK -> `Words`, `Restrict`). Уникален индекс `(Date, Length, Language)`.
4. **`UserDailyAttempts`**: `Id`, `UserId` (FK -> `Users`, `Cascade`), `DailyChallengeId` (FK -> `DailyChallenges`, `Restrict`), `AttemptsCount`, `IsSolved`, `GuessesState` (JSON масив от думи), `UpdatedAtUtc`. Уникален индекс `(UserId, DailyChallengeId)`. **Query Filter:** `!User.IsDeleted`.
5. **`UserWordStats`**: `Id`, `UserId` (FK -> `Users`, `Cascade`), `WordLength`, `Language`, `CurrentStreak`, `MaxStreak`, `TotalGamesPlayed`, `TotalGamesWon`, `LastWonDateUtc`, `LastPlayedDateUtc`. Уникален индекс `(UserId, WordLength, Language)`. **Query Filter:** `!User.IsDeleted`.
6. **`PracticeGames`**: `Id`, `PublicId` (`Guid`, уникален индекс), `UserId` (nullable FK -> `Users`, `SetNull`), `WordId` (FK -> `Words`, `Restrict`), `WordLength`, `Language`, `HardMode`, `GuessesState`, `AttemptsCount`, `IsSolved`, `IsGameOver`, `CreatedAtUtc`, `UpdatedAtUtc`.
7. **`MultiplayerMatches`**: `Id`, `RoomCode` (уникален, max 12), `HostId` (FK `Restrict`), `GuestId` (nullable FK `Restrict`), `WordId` (FK `Restrict`), `WordLength`, `Language`, `WinnerId`, `Status` (string max 20), `HostGuessesState`, `GuestGuessesState`, `HostAttemptsCount`, `GuestAttemptsCount`, `HostSolved`, `GuestSolved`, `CreatedAt`, `StartedAtUtc`, `FinishedAtUtc`, `RematchRoomCode`. **Query Filter:** `!Host.IsDeleted`.

### 4.4 Ключови бизнес алгоритми на сървъра

- **Оценка на дума (`GameService.EvaluateGuess`):**
  1. Проверка за съвпадение на дължините (`WORD_LENGTH_MISMATCH`).
  2. Броене на честотата на всяка буква в `targetWord` (`Dictionary<char, int>`).
  3. **Пас 1 (точни позиции):** обхожда индексите `0..length-1`; при `guess[i] == target[i]` маркира `LetterState.Correct` и намалява оставащия брой в `letterCounts`. Така точните съвпадения винаги имат приоритет пред по-ранни повтарящи се букви.
  4. **Пас 2 (грешни позиции / липсващи):** за останалите позиции проверява дали `letterCounts[letter] > 0`; ако да, маркира `Present` и намалява брояча, иначе маркира `Absent`.
- **Hard Mode (`GameService.ValidateHardMode`):**
  - Преоценява всички предишни опити спрямо тайната дума.
  - Събира задължителните точни позиции (`Correct` -> `requiredPositions[index]`) и минималния брой на всяка разкрита буква в рамките на най-информативния предишен ред (`Correct + Present` -> `requiredMinCounts[letter]`).
  - Проверява новия опит: първо позициите (`HARD_MODE_POSITION_REQUIRED`), после минималните бройки букви (`HARD_MODE_LETTER_REQUIRED`).
- **Per-Length Streak & Статистики (`DailyChallengeService` + `StatsCalculator`):**
  - При приключване на дневна игра (победа или 6-та загуба), се обновява съответният ред в `UserWordStats` за `(userId, targetLength, language)`:
    - При победа: ако `LastWonDateUtc?.Date == today.AddDays(-1)` -> `CurrentStreak++`, иначе `CurrentStreak = 1`.
    - При загуба: `CurrentStreak = 0`.
  - При четене (`StatsCalculator.CalculateEffectiveStreak`): без да записва в БД, връща `0`, ако `LastWonDateUtc` е преди вчерашния UTC ден.
- **Сигурност на акаунти (`AuthService`):**
  - Регистрация/смяна на имейл записва адреса в `PendingEmail` с 6-цифрен криптографски случаен код и валидност 15 мин; едва `VerifyEmailAsync` премества адреса в `Email` след повторна проверка за уникалност.
  - Забравена парола генерира 24-байтов hex токен (`RandomNumberGenerator.GetBytes(24)`), съхранява само `SHA256` хеша му (`PasswordResetTokenHash`) с 30 мин валидност, а при reset сравнява с `CryptographicOperations.FixedTimeEquals`.
  - Изтриването на акаунт (`DeleteAccountAsync`) изисква парола, маркира `IsDeleted = true`, изчиства имейли/токени и презаписва `Username` като `deleted_{id}_{guid}` (36 символа), което гарантира необратима анонимизация (и админ `RestoreUserAsync` изрично отказва възстановяване на такива акаунти с `USER_ANONYMIZED`).
- **Админ защити (`AdminService`):**
  - Администратор не може да свали собствената си роля (`CANNOT_DEMOTE_SELF`) нито да изтрие себе си (`CANNOT_DELETE_SELF`).
  - Системата не позволява понижаване или изтриване на последния активен `Admin` (`LAST_ADMIN`).
  - Дума, използвана в `DailyChallenges`, `PracticeGames` или `MultiplayerMatches`, не може да се трие физически (`WORD_IN_USE`) — вместо това се изключва чрез `IsActive = false`.

---

## 5. Как работи Клиентът (`wordle-client`)

### 5.1 Входна точка, рутинг и защита (`app.config.ts`, `app.routes.ts`, Guards, Interceptor)

- `main.ts` стартира `App` с `appConfig`: `provideRouter(routes)` и `provideHttpClient(withInterceptors([authInterceptor]))`.
- **`authInterceptor`**: прикачва `Authorization: Bearer <token>` към всяка заявка при наличие на токен; при `401 Unauthorized` автоматично извиква `authService.logout()`, **освен** за `/auth/login`, `/auth/register` и `/auth/password` (където `401` означава грешни креденшъли/текуща парола, а не изтекла сесия).
- **`AuthService`**: съхранява JWT в `localStorage` под ключ `wordle_jwt_token`. При инициализация и вход декодира payload-а (Base64Url -> JSON), проверява `exp`, извлича `id`, `username` и `role` (поддържа както `"role"`, така и дългия claim URI на .NET `http://schemas.microsoft.com/ws/2008/06/identity/claims/role`), и поддържа реактивни сигнали `currentUser`, `isAuthenticated`, `isAdmin`.
- **Маршрути и Guards (`auth.guard.ts`)**:
  - `/` -> `Board` (публичен, работи и за гости)
  - `/login`, `/register`, `/forgot-password`, `/reset-password` -> `guestGuard` (ако си логнат, пренасочва към `/`)
  - `/profile`, `/multiplayer`, `/multiplayer/:roomCode` -> `authGuard` (ако не си логнат, към `/login`)
  - `/admin` -> `adminGuard` + **lazy loading** (`loadComponent`) на компонента `Admin` (изисква `isAuthenticated() && isAdmin()`, иначе към `/` или `/login`).

### 5.2 Теми, настройки и локален прогрес (`SettingsService`, `GuestProgressService`, `I18nService`)

- **`SettingsService`**: управлява сигнали `wordLength` (3–8, default 5), `hardMode`, `highContrast`, `theme` (`dark`/`light`), `gameMode` (`daily`/`practice`) и трите модални прозореца (`isSettingsModalOpen`, `isStatsModalOpen`, `isHowToPlayModalOpen`). Чрез `effect()` автоматично добавя/маха CSS класовете `.light-theme` и `.high-contrast` върху `document.documentElement`. Всички стойности се пазят в `localStorage` (`wordle_*`).
- **`GuestProgressService`**: пази дневния напредък на гостите по ключ `wordle_guest_daily_{YYYY-MM-DD}_{length}`, статистиките по дължина в `wordle_guest_stats_{length}` (с идентична логика за поредици спрямо вчерашния ден и distribution 1–6) и активната Practice сесия в `sessionStorage` (`wordle_practice_session_{length}`).
- **`I18nService`**: предоставя `translations()` (речник `EN_TRANSLATIONS`), `keyboardLayout()` (QWERTY + regex валидация за букви), `format()` шаблонна подмяна и `translateError()`, което дава приоритет на сървърното `message`, а при липса на такова мапва `errorCode` към речника.

### 5.3 Игрова дъска (`Board` — `board.ts`)

1. При инициализация (`constructor`) създава матрица `6 × wordLength` и регистрира `effect()`, който при промяна на `wordLength()`, `gameMode()` или `authService.isAuthenticated()` нулира дъската и зарежда съответната игра.
2. **`activeLoadVersion`**: монотонна версия за избягване на race conditions, ако потребителят смени дължината или режима докато стара HTTP заявка още пътува.
3. **Зареждане на игра**:
   - _Daily (логнат):_ `GET /api/game/today?length=N` връща предишните опити, състояние, тайна дума (ако е свършила) и `nextChallengeUtc`.
   - _Daily (гост):_ `GET /api/game/today?length=N` гарантира наличието на дневното предизвикателство на сървъра и връща `date`/`nextChallengeUtc`, а дъската се попълва локално от `GuestProgressService`.
   - _Practice:_ проверява `sessionStorage` за `sessionId` и вика `GET /api/game/practice/{id}`; при липса или грешка стартира нова сесия с `POST /api/game/practice/start`.
4. **Въвеждане и изпращане**: `HostListener('window:keydown')` игнорира модификатори (`Ctrl/Meta/Alt`), активни `INPUT`/`TEXTAREA` елементи и отворени модали (`Escape` ги затваря, а `Enter` при приключена Daily игра отваря `StatsModal`). При подаване на дума:
   - Оцветява плочките и актуализира `keyboardStates` (като запазва приоритета `correct > present > absent`).
   - Стартира CSS анимации: `shake` (600ms при грешка), последователен `flip` (`length * 110 + 350` ms) и `win-bounce` при победа.
   - Обновява `gameService.activeGameInProgress`, което заключва превключването на Hard Mode в `Header` настройките докато рундът тече.
   - При край на Daily игра попълва `gameService.latestDailyShare` и отваря автоматично `StatsModal`.

### 5.4 Статистики, Профил, Мултиплейър и Админ интерфейс

- **`StatsModal`**: за логнати вика `GET /api/game/stats/all`, а за гости чете `GuestProgressService`. Превключва табове `3L..8L`, брои секундите до `nextChallengeUtc` и копира emoji решетка (`🟩`/`🟨`/`⬛` или High Contrast `🟧`/`🟦`/`⬛`) чрез Clipboard API с fallback `<textarea>`.
- **`Profile`**: показва глобален преглед и 3L–8L статистики; съдържа Reactive форми с валидации за смяна на име, заявка/повторно изпращане/потвърждаване на имейл (вкл. визуализация на demo кода при Development), смяна на парола и Danger Zone за изтриване на профила.
- **`MultiplayerLobby` & `MultiplayerRoom`**: в лобито създаваш стая по дължина или влизаш по 6+ символен код. В стаята клиентът зарежда `getMatchState` (или автоматично се опитва да направи `joinRoom`, ако потребителят отвори директно invite URL), свързва се към SignalR `MultiplayerHub` (`connectAndJoinGroup`), слуша 4-те събития в реално време, рендира собствената дъска + мини-дъска само с цветове на опонента, и поддържа `Forfeit / Cancel Room` и `Rematch` (създава нова стая и пренасочва и двамата играчи).
- **`Admin` (`/admin`)**: Lazy-loaded компонент с 5 таба (_Overview_, _Users_, _Dictionary_, _Daily Challenges_, _Matches_), локална забрана за самоизтриване/самопонижаване (`u.id === currentUser()?.id`), inline добавяне на думи и превключване на `Active`/`Candidate`, редакция/генериране на дневни предизвикателства по дата и прекратяване на активни мултиплейър стаи.

---

## 6. Подробен справочник на всеки файл в проекта

### 6.1 Корен на проекта, Git и CI/CD

- **[`.gitignore`](.gitignore)** (528 реда) — Стандартен .NET/Visual Studio/VS Code/JetBrains ignore файл; изключва `bin/`, `obj/`, `.vs/`, `.idea/`, `appsettings.Development.json`, логове и др. _(Забележка: не изключва изрично `.angular/`, заради което кеш файлове в `wordle-client/.angular/cache` са проследени в git.)_
- **[`README.md`](README.md)** (57 реда) — Кратка документация за архитектурата, локалната настройка с `user-secrets` / `appsettings.Development.json`, стартиране на бекенд/фронтенд и команди за тестове.
- **[`.github/workflows/ci.yml`](.github/workflows/ci.yml)** (41 реда) — GitHub Actions CI pipeline с два независими job-а при `push`/`pull_request` към `main`: `backend` (`.NET 10.0.x` restore, Release build и `dotnet test`) и `frontend` (`Node 22`, `npm ci`, `npm test -- --watch=false`, `npm run build`).
- **[`project_overview.md`](project_overview.md)** — Настоящият детайлен технически документ.

### 6.2 Конфигурация на Angular клиента, IDE и среди (`wordle-client/`)

- **[`wordle-client/package.json`](wordle-client/package.json)** (33 реда) — Дефинира npm скриптовете (`ng`, `start`, `build`, `watch`, `test`) и пакетите: Angular `^22.1.0`, `@microsoft/signalr ^11.0.0`, `rxjs ~7.8.0`, TypeScript `~6.0.2`, Vitest `^4.0.8`, `jsdom`, `prettier`.
- **[`wordle-client/package-lock.json`](wordle-client/package-lock.json)** (8 263 реда) — Заключено дърво на npm зависимостите.
- **[`wordle-client/angular.json`](wordle-client/angular.json)** (78 реда) — Angular CLI конфигурация (`@angular/build:application` и `@angular/build:unit-test`), бюджети (`initial` 500kB warn / 1MB error; `anyComponentStyle` 8kB warn / 16kB error) и fileReplacement за `environment.development.ts` в development.
- **[`wordle-client/tsconfig.json`](wordle-client/tsconfig.json)** (29 реда) — Основни TypeScript настройки (`ES2022`, `strictInjectionParameters`, `strictInputAccessModifiers`, `noImplicitReturns` и др.) с референции към app/spec конфизите.
- **[`wordle-client/tsconfig.app.json`](wordle-client/tsconfig.app.json)** (12 реда) — TS конфигурация за приложението (изключва `*.spec.ts`).
- **[`wordle-client/tsconfig.spec.json`](wordle-client/tsconfig.spec.json)** (12 реда) — TS конфигурация за тестовете с тип дефиниции `vitest/globals`.
- **[`wordle-client/.prettierrc`](wordle-client/.prettierrc)** (12 реда) — Правила за форматиране (ширина 100, singleQuote, Angular HTML parser).
- **[`wordle-client/.editorconfig`](wordle-client/.editorconfig)** (17 реда) — Кодировка UTF-8, 2 интервала отстъп, single quotes за `.ts`.
- **[`wordle-client/README.md`](wordle-client/README.md)** (59 реда) — Генерирано от Angular CLI базово упътване.
- **`wordle-client/.idea/*`** (`.gitignore`, `modules.xml`, `prettier.xml`, `vcs.xml`, `wordle-client.iml`, `workspace.xml`, `codeStyles/codeStyleConfig.xml`, `codeStyles/Project.xml`) — Конфигурационни файлове на JetBrains WebStorm/Rider за Angular модула.
- **[`wordle-client/public/favicon.ico`](wordle-client/public/favicon.ico)** — Икона на уеб приложението.
- **[`wordle-client/src/environments/environment.ts`](wordle-client/src/environments/environment.ts)** (4 реда) — Production конфигурация с релативен `apiUrl: '/api'`.
- **[`wordle-client/src/environments/environment.development.ts`](wordle-client/src/environments/environment.development.ts)** (4 реда) — Development конфигурация с `apiUrl: 'https://localhost:5001/api'`.

### 6.3 Бекенд монолит (`Wordle.Server/Wordle.Server.Api`)

#### Конфигурация, входна точка и речници

- **[`Wordle.Server.slnx`](Wordle.Server/Wordle.Server.slnx)** — .NET Solution файл с 2 проекта: `Wordle.Server.Api` и `Wordle.Server.Tests`.
- **[`Wordle.Server.Api.csproj`](Wordle.Server/Wordle.Server.Api/Wordle.Server.Api.csproj)** — `net10.0` уеб проект (`BCrypt.Net-Next`, `EF Core SqlServer/Design/Tools`, `JwtBearer`, `OpenApi`, `Scalar.AspNetCore`, `SendGrid`, `System.IdentityModel.Tokens.Jwt` и копиране на `Dictionaries/*.txt`).
- **[`Wordle.Server.Api.csproj.user`](Wordle.Server/Wordle.Server.Api/Wordle.Server.Api.csproj.user)** — Активен Visual Studio debug профил `https`.
- **[`Program.cs`](Wordle.Server/Wordle.Server.Api/Program.cs)** — Конфигурация на CORS, `WordleDbContext`, конкретните сървиси + `IEmailService`, rate limiting, JWT + SignalR, OpenAPI/Scalar, `DbSeeder` и контролери/хъбове.
- **[`appsettings.json`](Wordle.Server/Wordle.Server.Api/appsettings.json)**, **[`appsettings.Development.json`](Wordle.Server/Wordle.Server.Api/appsettings.Development.json)**, **[`appsettings.Development.example.json`](Wordle.Server/Wordle.Server.Api/appsettings.Development.example.json)**, **[`Properties/launchSettings.json`](Wordle.Server/Wordle.Server.Api/Properties/launchSettings.json)** — Конфигурации и launch профили (`http://localhost:5000`, `https://localhost:5001`).
- **Речници (`Dictionaries/`):** [`english.txt`](Wordle.Server/Wordle.Server.Api/Dictionaries/english.txt) (370 105 реда), [`english-answers.txt`](Wordle.Server/Wordle.Server.Api/Dictionaries/english-answers.txt) (4 760 реда).

#### Данни и миграции (`Data/`)

- **[`Data/WordleDbContext.cs`](Wordle.Server/Wordle.Server.Api/Data/WordleDbContext.cs)** — Конфигурация на 7-те `DbSet`-а, индекси, string conversions за `User.Role` и `MultiplayerMatch.Status`, Global Query Filters и ограничения за изтриване.
- **[`Data/DbSeeder.cs`](Wordle.Server/Wordle.Server.Api/Data/DbSeeder.cs)** — Автоматични миграции, batch импорт на речници (5 000 реда), seed на дневни предизвикателства и начален `Admin` акаунт (`SeedAdminUserAsync`).
- **Същности (`Data/Entities/`):** [`Enums.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/Enums.cs) (`LetterState`, `MatchStatus`, `UserRole`), [`User.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/User.cs), [`Word.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/Word.cs), [`DailyChallenge.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/DailyChallenge.cs), [`UserDailyAttempt.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/UserDailyAttempt.cs), [`UserWordStats.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/UserWordStats.cs), [`PracticeGame.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/PracticeGame.cs), [`MultiplayerMatch.cs`](Wordle.Server/Wordle.Server.Api/Data/Entities/MultiplayerMatch.cs).
- **Миграции (`Data/Migrations/`):** Всички 9 EF Core миграции (`20260923115826_InitialCreate` .. `20261219105719_AddUserRole`), техните `*.Designer.cs` файлове и `WordleDbContextModelSnapshot.cs`.

#### Общи компоненти (`Common/`)

- **[`Common/ApiControllerBase.cs`](Wordle.Server/Wordle.Server.Api/Common/ApiControllerBase.cs)** — Helper `TryGetUserId(out int userId)`.
- **[`Common/DomainException.cs`](Wordle.Server/Wordle.Server.Api/Common/DomainException.cs)** — `DomainException`, `ValidationException`, `ConflictException`, `NotFoundException`, `AuthenticationException`.
- **[`Common/GlobalExceptionHandler.cs`](Wordle.Server/Wordle.Server.Api/Common/GlobalExceptionHandler.cs)** — Преобразува домейн и системни грешки в JSON `{ errorCode, message }`.
- **[`Common/StatsCalculator.cs`](Wordle.Server/Wordle.Server.Api/Common/StatsCalculator.cs)** — Константи `3..8` / `6`, `CalculateEffectiveStreak`, `BuildUserStatsDto`, `BuildAllLengthStats`.
- **Сигурност и имейли (`Common/Security/`):** [`IEmailService.cs`](Wordle.Server/Wordle.Server.Api/Common/Security/IEmailService.cs), [`SendGridOptions.cs`](Wordle.Server/Wordle.Server.Api/Common/Security/SendGridOptions.cs), [`SendGridEmailService.cs`](Wordle.Server/Wordle.Server.Api/Common/Security/SendGridEmailService.cs), [`TokenService.cs`](Wordle.Server/Wordle.Server.Api/Common/Security/TokenService.cs).

#### Модули по функционалност (`Features/`)

- **Auth (`Features/Auth/`):** [`AuthDtos.cs`](Wordle.Server/Wordle.Server.Api/Features/Auth/AuthDtos.cs) (вкл. `AuthServiceOptions`), [`AuthService.cs`](Wordle.Server/Wordle.Server.Api/Features/Auth/AuthService.cs), [`AuthController.cs`](Wordle.Server/Wordle.Server.Api/Features/Auth/AuthController.cs) (`/api/auth/*`).
- **Game (`Features/Game/`):** [`GameDtos.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/GameDtos.cs), [`GameService.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/GameService.cs) (`EvaluateGuess`, `ValidateHardMode`, `WordExistsAsync`, `GetRandomWordAsync`), [`DailyChallengeService.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/DailyChallengeService.cs), [`PracticeService.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/PracticeService.cs), [`GameController.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/GameController.cs) (`/api/game/*`).
- **Multiplayer (`Features/Multiplayer/`):** [`MultiplayerDtos.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/MultiplayerDtos.cs), [`MultiplayerHub.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/MultiplayerHub.cs), [`MultiplayerService.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/MultiplayerService.cs), [`MultiplayerController.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/MultiplayerController.cs) (`/api/multiplayer/*`).
- **Admin (`Features/Admin/`):** [`AdminDtos.cs`](Wordle.Server/Wordle.Server.Api/Features/Admin/AdminDtos.cs), [`AdminService.cs`](Wordle.Server/Wordle.Server.Api/Features/Admin/AdminService.cs), [`AdminController.cs`](Wordle.Server/Wordle.Server.Api/Features/Admin/AdminController.cs) (`/api/admin/*`, `[Authorize(Roles = "Admin")]`).

### 6.4 Бекенд тестове (`Wordle.Server/Wordle.Server.Tests`)

- **[`Wordle.Server.Tests.csproj`](Wordle.Server/Wordle.Server.Tests/Wordle.Server.Tests.csproj)** — Реферира само `Wordle.Server.Api`; ползва xUnit, Moq, EF Core InMemory.
- **[`TestHelpers.cs`](Wordle.Server/Wordle.Server.Tests/TestHelpers.cs)** — Помощни методи `CreateDbContext()` (изолирана InMemory база) и `CreateTokenService()`.
- **[`GameServiceTests.cs`](Wordle.Server/Wordle.Server.Tests/GameServiceTests.cs)**, **[`DailyChallengeServiceTests.cs`](Wordle.Server/Wordle.Server.Tests/DailyChallengeServiceTests.cs)**, **[`AuthServiceTests.cs`](Wordle.Server/Wordle.Server.Tests/AuthServiceTests.cs)**, **[`PracticeServiceTests.cs`](Wordle.Server/Wordle.Server.Tests/PracticeServiceTests.cs)**, **[`MultiplayerServiceTests.cs`](Wordle.Server/Wordle.Server.Tests/MultiplayerServiceTests.cs)**, **[`SendGridEmailServiceTests.cs`](Wordle.Server/Wordle.Server.Tests/SendGridEmailServiceTests.cs)**, **[`AdminServiceTests.cs`](Wordle.Server/Wordle.Server.Tests/AdminServiceTests.cs)**, **[`InfrastructureIntegrationTests.cs`](Wordle.Server/Wordle.Server.Tests/InfrastructureIntegrationTests.cs)** — Общо **47 теста**, тестващи сервизите директно с EF Core InMemory.

### 6.7 Фронтенд приложение (`wordle-client/src/`)

#### Основни файлове и стилове

- **[`index.html`](wordle-client/src/index.html)** (13 реда) — Основен HTML шаблон с `<app-root></app-root>`.
- **[`main.ts`](wordle-client/src/main.ts)** (6 реда) — Инициализира `App` с `appConfig`.
- **[`styles.css`](wordle-client/src/styles.css)** (60 реда) — Дефинира всички глобални CSS променливи за Dark тема, `.light-theme` и `.high-contrast` (оранжево/синьо вместо зелено/жълто).
- **[`app.config.ts`](wordle-client/src/app/app.config.ts)** (13 реда) — Global error listeners, router и `HttpClient` с `authInterceptor`.
- **[`app.routes.ts`](wordle-client/src/app/app.routes.ts)** (27 реда) — Всички маршрути на приложението и lazy-loaded `/admin`.
- **[`app.ts`](wordle-client/src/app/app.ts)** (13 реда), **[`app.html`](wordle-client/src/app/app.html)** (7 реда), **[`app.css`](wordle-client/src/app/app.css)** (12 реда) — Root обвивка с `<app-header>` и `<router-outlet>`.

#### `core/` — Модели, сървиси, гардове, интерсептори и i18n

- **Guards & Interceptors:**
  - [`auth.guard.ts`](wordle-client/src/app/core/guards/auth.guard.ts) (38 реда) — `authGuard`, `guestGuard`, `adminGuard`.
  - [`auth.interceptor.ts`](wordle-client/src/app/core/interceptors/auth.interceptor.ts) (32 реда) — Прикачване на JWT Bearer и интелигентно 401 прекъсване на сесията.
- **i18n (`core/i18n/`):**
  - [`en.ts`](wordle-client/src/app/core/i18n/en.ts) (40 реда) — Типизиран обект `EN_TRANSLATIONS` с UI текстове и мапинг за backend `errorCodes`.
  - [`keyboard-layouts.ts`](wordle-client/src/app/core/i18n/keyboard-layouts.ts) (21 реда) — `KEYBOARD_LAYOUTS['en']` QWERTY редове и `letterPattern` регулярен израз.
- **Модели (`core/models/`):**
  - [`auth.ts`](wordle-client/src/app/core/models/auth.ts) (76 реда) — Auth и профилни интерфейси, `UserRole`, `UserSession`.
  - [`game.ts`](wordle-client/src/app/core/models/game.ts) (129 реда) — Дъска (`Tile`, `Row`), DTO за Daily/Practice/Stats, `ShareResultSummary` и `mapServerStateToLetterState()`.
  - [`multiplayer.ts`](wordle-client/src/app/core/models/multiplayer.ts) (80 реда) — REST DTO и SignalR event интерфейси (`PlayerJoinedEvent`, `OpponentProgressEvent`, `MatchFinishedEvent`, `RematchCreatedEvent`).
  - [`admin.ts`](wordle-client/src/app/core/models/admin.ts) (98 реда) — Всички админ интерфейси (`PagedResultDto`, `AdminDashboardDto`, `AdminUserDto`, `AdminWordDto`, `AdminDailyChallengeDto`, `AdminMatchDto`).
- **Сървиси (`core/services/`):**
  - [`auth.service.ts`](wordle-client/src/app/core/services/auth.service.ts) (141 реда) — Управление на JWT токена, декодиране на потребител и роля, всички заявки към `/api/auth`.
  - [`game.service.ts`](wordle-client/src/app/core/services/game.service.ts) (76 реда) — HTTP клиент за `/api/game/*` и споделени сигнали `latestDailyShare`, `nextChallengeUtc`, `activeGameInProgress`.
  - [`guest-progress.service.ts`](wordle-client/src/app/core/services/guest-progress.service.ts) (200 реда) — Персистенция за гости и Practice sessionId в `localStorage`/`sessionStorage`.
  - [`settings.service.ts`](wordle-client/src/app/core/services/settings.service.ts) (158 реда) — Сигнали за тема, контраст, Hard Mode, дължина, режим и модали.
  - [`i18n.service.ts`](wordle-client/src/app/core/services/i18n.service.ts) (50 реда) — Предоставя преводи, клавиатура и превод на грешки от сървъра.
  - [`multiplayer.service.ts`](wordle-client/src/app/core/services/multiplayer.service.ts) (125 реда) — REST методи + управление на `HubConnection` към `/hubs/multiplayer`.
  - [`admin.service.ts`](wordle-client/src/app/core/services/admin.service.ts) (151 реда) — Пълен HTTP клиент за `/api/admin/*`.
- **Навигация (`core/components/header/`):**
  - [`header.ts`](wordle-client/src/app/core/components/header/header.ts) (72 реда), [`header.html`](wordle-client/src/app/core/components/header/header.html) (170 реда), [`header.css`](wordle-client/src/app/core/components/header/header.css) (378 реда) — Горна лента с линкове за Начало, Админ (условен), Дуел, Помощ, Статистики, Глобални настройки (модал), Профил и Вход/Регистрация.

#### `features/` — Екрани и компоненти

- **Игра (`features/game/`):**
  - [`board.ts`](wordle-client/src/app/features/game/board/board.ts) (692 реда), [`board.html`](wordle-client/src/app/features/game/board/board.html) (167 реда), [`board.css`](wordle-client/src/app/features/game/board/board.css) (360 реда) — Основната игрова дъска, виртуална и физическа клавиатура, превключване Daily/Practice и 3–8 букви, анимации.
  - [`stats-modal.ts`](wordle-client/src/app/features/game/components/stats-modal/stats-modal.ts) (193 реда), [`stats-modal.html`](wordle-client/src/app/features/game/components/stats-modal/stats-modal.html) (82 реда), [`stats-modal.css`](wordle-client/src/app/features/game/components/stats-modal/stats-modal.css) (206 реда) — Статистики с 3L–8L табове, разпределение на опитите, UTC брояч и Share бутон.
  - [`how-to-play-modal.ts`](wordle-client/src/app/features/game/components/how-to-play-modal/how-to-play-modal.ts) (16 реда), [`how-to-play-modal.html`](wordle-client/src/app/features/game/components/how-to-play-modal/how-to-play-modal.html) (55 реда), [`how-to-play-modal.css`](wordle-client/src/app/features/game/components/how-to-play-modal/how-to-play-modal.css) (121 реда) — Инструкции и визуални примери.
- **Автентикация (`features/auth/`):**
  - [`login.ts`](wordle-client/src/app/features/auth/login/login.ts), [`login.html`](wordle-client/src/app/features/auth/login/login.html), [`login.css`](wordle-client/src/app/features/auth/login/login.css) — Вход в акаунт.
  - [`register.ts`](wordle-client/src/app/features/auth/register/register.ts), [`register.html`](wordle-client/src/app/features/auth/register/register.html), [`register.css`](wordle-client/src/app/features/auth/register/register.css) — Регистрация с валидатор `passwordsMatchValidator`.
  - [`forgot-password.ts`](wordle-client/src/app/features/auth/forgot-password/forgot-password.ts), [`forgot-password.html`](wordle-client/src/app/features/auth/forgot-password/forgot-password.html), [`forgot-password.css`](wordle-client/src/app/features/auth/forgot-password/forgot-password.css) — Заявка за нулиране на парола.
  - [`reset-password.ts`](wordle-client/src/app/features/auth/reset-password/reset-password.ts), [`reset-password.html`](wordle-client/src/app/features/auth/reset-password/reset-password.html), [`reset-password.css`](wordle-client/src/app/features/auth/reset-password/reset-password.css) — Задаване на нова парола с query params `email` и `token`.
- **Профил (`features/profile/`):**
  - [`profile.ts`](wordle-client/src/app/features/profile/profile.ts) (302 реда), [`profile.html`](wordle-client/src/app/features/profile/profile.html) (345 реда), [`profile.css`](wordle-client/src/app/features/profile/profile.css) (452 реда) — Управление на акаунт, верификация на имейл, 3L–8L статистики и необратимо изтриване.
- **Мултиплейър (`features/multiplayer/`):**
  - [`multiplayer-lobby.ts`](wordle-client/src/app/features/multiplayer/lobby/multiplayer-lobby.ts) (75 реда), [`multiplayer-lobby.html`](wordle-client/src/app/features/multiplayer/lobby/multiplayer-lobby.html) (70 реда), [`multiplayer-lobby.css`](wordle-client/src/app/features/multiplayer/lobby/multiplayer-lobby.css) (147 реда) — Създаване на стая (3L–8L) и присъединяване по код.
  - [`multiplayer-room.ts`](wordle-client/src/app/features/multiplayer/room/multiplayer-room.ts) (328 реда), [`multiplayer-room.html`](wordle-client/src/app/features/multiplayer/room/multiplayer-room.html) (111 реда), [`multiplayer-room.css`](wordle-client/src/app/features/multiplayer/room/multiplayer-room.css) (184 реда) — Real-time дуел с мини-дъска на опонента, покана, forfeit и rematch.
- **Админ панел (`features/admin/`):**
  - [`admin.ts`](wordle-client/src/app/features/admin/admin.ts) (421 реда), [`admin.html`](wordle-client/src/app/features/admin/admin.html) (530 реда), [`admin.css`](wordle-client/src/app/features/admin/admin.css) (285 реда) — Табове Overview, Users, Dictionary, Daily Challenges и Matches.

#### Фронтенд тестове (17 `.spec.ts` файла, Vitest)

- [`app.spec.ts`](wordle-client/src/app/app.spec.ts) (26 реда) — Инициализация на root приложението и заглавието `WORDLE`.
- [`header.spec.ts`](wordle-client/src/app/core/components/header/header.spec.ts) (51 реда) — Модал за настройки, смяна на дължина и видимост на `admin-link` при `Admin` роля.
- [`auth.guard.spec.ts`](wordle-client/src/app/core/guards/auth.guard.spec.ts) (56 реда) — `authGuard`, `guestGuard` и трите сценария на `adminGuard`.
- [`auth.interceptor.spec.ts`](wordle-client/src/app/core/interceptors/auth.interceptor.spec.ts) (65 реда) — Bearer header и селективно изчистване на сесията при 401.
- [`auth.service.spec.ts`](wordle-client/src/app/core/services/auth.service.spec.ts) (99 реда) — Вход, изход, декодиране на `Admin` и fallback към `User`.
- [`game.service.spec.ts`](wordle-client/src/app/core/services/game.service.spec.ts) (63 реда) — HTTP заявки към `/game/*`.
- [`i18n.service.spec.ts`](wordle-client/src/app/core/services/i18n.service.spec.ts) (31 реда) — Клавиатурна подредба, мапинг на грешки, форматиране.
- [`multiplayer.service.spec.ts`](wordle-client/src/app/core/services/multiplayer.service.spec.ts) (48 реда) — REST заявки за стаи, ходове и rematch.
- [`settings.service.spec.ts`](wordle-client/src/app/core/services/settings.service.spec.ts) (65 реда) — Запазване на настройки, граници 3–8, модали.
- [`admin.service.spec.ts`](wordle-client/src/app/core/services/admin.service.spec.ts) (90 реда) — HTTP заявки за dashboard, смяна на роля и cancel match.
- [`login.spec.ts`](wordle-client/src/app/features/auth/login/login.spec.ts) (35 реда) — Валидации на формата за вход.
- [`register.spec.ts`](wordle-client/src/app/features/auth/register/register.spec.ts) (37 реда) — Валидации и `passwordsMismatch` проверка.
- [`board.spec.ts`](wordle-client/src/app/features/game/board/board.spec.ts) (242 реда) — Динамична дъска 3–8, клавиатура, Guest/Auth/Practice режими, error toast/shake.
- [`stats-modal.spec.ts`](wordle-client/src/app/features/game/components/stats-modal/stats-modal.spec.ts) (75 реда) — Табове за статистика и Share grid _(съдържа time-dependent проверка на streak с дата `'2026-12-18'`, която пропада след 19.12.2026)_.
- [`multiplayer-lobby.spec.ts`](wordle-client/src/app/features/multiplayer/lobby/multiplayer-lobby.spec.ts) (53 реда) — Създаване и влизане в стая.
- [`profile.spec.ts`](wordle-client/src/app/features/profile/profile.spec.ts) (114 реда) — Зареждане на профил и пълен email verification поток.
- [`admin.spec.ts`](wordle-client/src/app/features/admin/admin.spec.ts) (131 реда) — Превключване на табове и добавяне на дума в админ панела.
