# Wordle Full-Stack Platform (EN / BG) — Пълен технически справочник и анализ метод по метод

**Live приложение:** [https://wordle-game-challenge.web.app](https://wordle-game-challenge.web.app)  
**Актуализация:** 01.01.2027

Този документ описва в детайли архитектурата, базата данни, всеки контролер, сървис, метод, компонент, guard, interceptor, тест и CI/CD стъпка в репозиторията.

---

## 1. Общ преглед и технологичен стек

Проектът е двуезична (**English / Български**) full-stack уеб платформа **Wordle**, разделена на две приложения в едно репозитори:

| Слой                           | Технологии и ключови библиотеки                                                                                                                                                                                                                                                                                                                           |
| :----------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Backend (`Wordle.Server`)**  | **ASP.NET Core (.NET 10.0)** folder-by-feature монолит (`Wordle.Server.Api` + `Wordle.Server.Tests`), **EF Core 10.0.12** + SQL Server / Azure SQL, **ASP.NET Core SignalR**, **JWT Bearer** (`System.IdentityModel.Tokens.Jwt 8.23.0`), **BCrypt.Net-Next 4.2.0**, **OpenAPI + Scalar 2.17.6**, `IExceptionHandler`, Rate Limiting, `BackgroundService`. |
| **Frontend (`wordle-client`)** | **Angular 22.1.x** (Standalone компоненти, Signals: `signal`/`computed`/`effect`, Lazy-loaded routes), Reactive Forms & `FormsModule`, **`@microsoft/signalr 11.0.0`**, **TypeScript ~6.0.2**, **Vitest 4.0.8 + jsdom 28.0.0**.                                                                                                                           |
| **Речници**                    | Английски: `english.txt` (**370 105** думи) + `english-answers.txt` (**4 760** кандидати). Български: `bulgarian.txt` (**163 024** кирилски думи 3–8 букви) + `bulgarian-answers.txt` (**5 750** кандидати).                                                                                                                                              |
| **Деплой & CI/CD**             | GitHub Actions ([`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml)) → **Azure App Service (Linux)** с Microsoft Entra ID OIDC + Managed Identity към Azure SQL (`Authentication=Active Directory Default`) и **Firebase Hosting** ([`wordle-client/firebase.json`](wordle-client/firebase.json)).                                               |
| **Тестове & Bundle**           | **41 / 41** backend теста (xUnit + EF Core InMemory), **63 / 63** frontend теста в 18 файла (Vitest), продукционен initial bundle **374.10 kB** (`96.64 kB` transfer, 0 warnings).                                                                                                                                                                        |

---

## 2. База данни и EF Core схема (`WordleDbContext`)

Дефинирана в [`Data/WordleDbContext.cs`](Wordle.Server/Wordle.Server.Api/Data/WordleDbContext.cs) със 7 таблици (`DbSet`-а):

| Таблица                  | Ключови колони                                                                                                                                                                                                                                                                                                                                                                   | Индекси, релации и Query Filters                                                                                                                            |
| :----------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`Words`**              | `Id`, `Text` (max 50), `Length`, `Language` (max 10, `'en'`), `IsActive`, `IsAnswerCandidate` (`true`)                                                                                                                                                                                                                                                                           | Уникален индекс `(Text, Language)`; композитен индекс `(Length, Language, IsActive, IsAnswerCandidate)`.                                                    |
| **`Users`**              | `Id`, `Username` (max 50), `PasswordHash`, `Role` (`User`/`Admin` като string max 20), `PreferredLanguage` (`'en'`), `CurrentStreak`, `MaxStreak`, `TotalGamesPlayed`, `TotalGamesWon`, `IsDeleted`                                                                                                                                                                              | Уникален индекс `Username`. **Global Query Filter:** `!u.IsDeleted` (скрива soft-deleted потребители навсякъде, освен при изрично `.IgnoreQueryFilters()`). |
| **`DailyChallenges`**    | `Id`, `Date`, `Length`, `Language`, `WordId`                                                                                                                                                                                                                                                                                                                                     | Уникален индекс `(Date, Length, Language)`. FK `WordId -> Words` (`Restrict`).                                                                              |
| **`UserDailyAttempts`**  | `Id`, `UserId`, `DailyChallengeId`, `AttemptsCount`, `IsSolved`, `GuessesState` (JSON масив от думи), `UpdatedAtUtc`                                                                                                                                                                                                                                                             | Уникален индекс `(UserId, DailyChallengeId)`. **Query Filter:** `!a.User.IsDeleted`. FK `UserId` (`Cascade`), `DailyChallengeId` (`Restrict`).              |
| **`UserWordStats`**      | `Id`, `UserId`, `WordLength`, `Language`, `CurrentStreak`, `MaxStreak`, `TotalGamesPlayed`, `TotalGamesWon`, `LastWonDateUtc`, `LastPlayedDateUtc`                                                                                                                                                                                                                               | Уникален индекс `(UserId, WordLength, Language)`. **Query Filter:** `!s.User.IsDeleted`. FK `UserId` (`Cascade`).                                           |
| **`PracticeGames`**      | `Id`, `PublicId` (`Guid`), `UserId` (nullable), `WordId`, `WordLength`, `Language`, `HardMode`, `GuessesState`, `AttemptsCount`, `IsSolved`, `IsGameOver`, `CreatedAtUtc`, `UpdatedAtUtc`                                                                                                                                                                                        | Уникален индекс `PublicId`. FK `UserId` (`SetNull`), `WordId` (`Restrict`).                                                                                 |
| **`MultiplayerMatches`** | `Id`, `RoomCode` (max 12), `HostId`, `GuestId` (nullable), `WordId`, `WordLength`, `Language`, `HardMode`, `WinnerId`, `Status` (string max 20: `Waiting`/`InProgress`/`Finished`/`Cancelled`), `HostGuessesState`, `GuestGuessesState`, `HostAttemptsCount`, `GuestAttemptsCount`, `HostSolved`, `GuestSolved`, `CreatedAt`, `StartedAtUtc`, `FinishedAtUtc`, `RematchRoomCode` | Уникален индекс `RoomCode`. **Query Filter:** `!m.Host.IsDeleted`. FK `HostId`, `GuestId`, `WordId` (`Restrict`).                                           |

**Миграции (`Data/Migrations/`):** 11 последователни EF Core миграции от `InitialCreate` до `RemoveUserEmails` и `AddMultiplayerHardMode` (прилагат се автоматично при старт чрез `DbSeeder`).

---

## 3. Бекенд (`Wordle.Server.Api`) — Детайлен анализ по класове и методи

### 3.1 Входна точка и HTTP Pipeline — [`Program.cs`](Wordle.Server/Wordle.Server.Api/Program.cs)

1. **CORS (`AllowWordleClient`)**: чете `AllowedOrigins` от конфигурацията (fallback: локални портове + Azure/Firebase), разрешава `AllowAnyHeader()`, `AllowAnyMethod()`, `AllowCredentials()` (задължително за SignalR).
2. **DI регистрация**: `WordleDbContext` (SQL Server), `TokenService`, `AuthService`, `GameService`, `DailyChallengeService`, `PracticeService`, `MultiplayerService`, `AdminService`, фонов `RoomCleanupService` (`AddHostedService`), `SignalR`, `GlobalExceptionHandler` (`AddExceptionHandler`).
3. **JWT валидация & SignalR автентикация**:
   - Изисква `Jwt:Key` с дължина ≥ 32 байта при старт (иначе хвърля `InvalidOperationException`).
   - В `JwtBearerEvents.OnMessageReceived`, ако пътят започва с `/hubs/multiplayer`, извлича токена от query параметъра `access_token` (тъй като WebSockets не поддържат custom `Authorization` header).
4. **Rate Limiting** (`429 Too Many Requests`):
   - Политика `"auth"`: 20 заявки / мин на IP адрес.
   - Политика `"guess"`: 90 заявки / мин на потребител (`Identity.Name`) или IP адрес.
5. **JSON сериализация**: добавя `JsonStringEnumConverter` глобално (`LetterState`, `MatchStatus`, `UserRole` се връщат като низове).
6. **Startup Seeding**: в scoped блок извиква `DbSeeder.SeedWordsAsync(...)`, `DbSeeder.SeedDailyChallengesAsync(...)` за всеки език в `DbSeeder.SupportedLanguages` (`"en"`, `"bg"`) и `DbSeeder.SeedAdminUserAsync(...)`.
7. **Endpoints**: `GET /health` (`{ status = "ok" }`), `MapControllers()`, `MapHub<MultiplayerHub>("/hubs/multiplayer")`, а в Development — `MapOpenApi()` и `MapScalarApiReference()`.

---

### 3.2 Инициализация на данни — [`Data/DbSeeder.cs`](Wordle.Server/Wordle.Server.Api/Data/DbSeeder.cs)

- `SupportedLanguages` (`["en", "bg"]`): списък с поддържаните езици.
- `SeedWordsAsync(context, dictionariesPath, logger, configuredFiles)`:
  - Изпълнява `await context.Database.MigrateAsync()`.
  - Извиква `SeedLanguageWordsAsync` последователно за `"en"` (`english.txt` + `english-answers.txt`) и `"bg"` (`bulgarian.txt` + `bulgarian-answers.txt`).
- `SeedLanguageWordsAsync(context, dictionariesPath, language, fileNames, answersFileName, logger)`:
  - Ако вече има думи за този език, проверява дали флагът `IsAnswerCandidate` трябва да се обнови (batch `ExecuteUpdateAsync` по 500 думи в транзакция) и пропуска повторния импорт.
  - Иначе обединява думите в `HashSet<string>` и ги записва в БД на партиди по 5 000 (`batchSize = 5000`).
- `SeedDailyChallengesAsync(context, date, logger, language)`:
  - За всяка дължина `3..8`, ако няма `DailyChallenge` за `(date, length, language)`, избира случайна активна дума с `IsAnswerCandidate == true` (или fallback към произволна активна дума) и я записва.
- `SeedAdminUserAsync(context, adminUsername, adminPassword, isDevelopment, logger)`:
  - Ако вече има активен `Admin`, не прави нищо. В Development ползва fallback `admin` / `Admin123!`; в Production изисква `AdminSeed:Username` и `AdminSeed:Password`. Ако потребителят съществува, го промотира до `Admin`, иначе го създава.
- `LoadWordSetAsync(filePath, logger)`: чете файл ред по ред, нормализира с `Trim().ToUpperInvariant()` и приема само думи с дължина 3–8 и `All(char.IsLetter)` (работи еднакво за латиница и кирилица).

---

### 3.3 Обща инфраструктура — `Common/`

- **[`ApiControllerBase.cs`](Wordle.Server/Wordle.Server.Api/Common/ApiControllerBase.cs)**
  - `TryGetUserId(out int userId)`: чете `ClaimTypes.NameIdentifier` или `JwtRegisteredClaimNames.Sub` от `User` и парсва целочислен ID.
- **[`DomainException.cs`](Wordle.Server/Wordle.Server.Api/Common/DomainException.cs)**
  - Базов клас `DomainException(errorCode, message)` и 4 наследника: `ValidationException` (400), `AuthenticationException` (401), `NotFoundException` (404), `ConflictException` (409).
- **[`GlobalExceptionHandler.cs`](Wordle.Server/Wordle.Server.Api/Common/GlobalExceptionHandler.cs)**
  - `TryHandleAsync(httpContext, exception, ct)`: мапва горните изключения (и стандартни .NET изключения като `ArgumentException`, `UnauthorizedAccessException`) към съответния HTTP статус и JSON `{ errorCode, message }` (плюс `details` само за 500 в Development). Логва само 500 грешки.
- **[`StatsCalculator.cs`](Wordle.Server/Wordle.Server.Api/Common/StatsCalculator.cs)**
  - Константи: `MinWordLength = 3`, `MaxWordLength = 8`, `MaxAttempts = 6`.
  - `CalculateEffectiveStreak(stats, todayUtc)`: без да мутира БД, връща `stats.CurrentStreak`, само ако `LastWonDateUtc` е днес или вчера (UTC), иначе `0`.
  - `BuildUserStatsDto(length, language, stats, attemptsForLength, todayUtc)`: изчислява `WinPercentage` (закръглено до 1 знак) и `GuessDistribution` (`1..6`) от решените `UserDailyAttempt` записи.
  - `BuildAllLengthStats(userStats, allAttempts, language, todayUtc)`: връща пълен списък от 6 `UserStatsDto` елемента (за дължини `3..8`) за даден език.
- **[`Security/TokenService.cs`](Wordle.Server/Wordle.Server.Api/Common/Security/TokenService.cs)**
  - `GenerateJwtToken(user)`: генерира HMAC-SHA256 JWT с валидност **7 дни** и claims: `sub` (`user.Id`), `unique_name` (`user.Username`), `role` (`user.Role`), `jti` (уникален GUID).

---

### 3.4 Автентикация и профил — `Features/Auth/`

**Контролер [`AuthController.cs`](Wordle.Server/Wordle.Server.Api/Features/Auth/AuthController.cs) (`/api/auth`):**

- `POST /register` (rate limit `"auth"`) → `RegisterAsync` → `{ token }`
- `POST /login` (rate limit `"auth"`) → `LoginAsync` → `{ token }`
- `GET /me?language=en|bg` (`[Authorize]`) → `GetCurrentUserAsync` → `UserDto`
- `PUT /language` (`[Authorize]`) → `UpdatePreferredLanguageAsync` → `{ language, message }`
- `PUT /username` (`[Authorize]`) → `UpdateUsernameAsync` → `{ token, message }`
- `PUT /password` (`[Authorize]`) → `ChangePasswordAsync` → `{ message }`
- `DELETE /me` (`[Authorize]`) → `DeleteAccountAsync` → `{ message }`

**Сървис [`AuthService.cs`](Wordle.Server/Wordle.Server.Api/Features/Auth/AuthService.cs):**

- `RegisterAsync(dto)`: валидира username (≥ 3 символа) и парола (≥ 6 символа), проверява уникалност (`USERNAME_TAKEN`), хешира с `BCrypt.HashPassword`, записва и връща JWT.
- `LoginAsync(dto)`: търси активен потребител и верифицира паролата с `BCrypt.Verify`; при несъвпадение хвърля `INVALID_CREDENTIALS`.
- `GetCurrentUserAsync(userId, language)`: намира потребителя и вика `MapToDtoAsync(user, language ?? user.PreferredLanguage)`.
- `UpdatePreferredLanguageAsync(userId, dto)`: валидира езика срещу `DbSeeder.SupportedLanguages` (`UNSUPPORTED_LANGUAGE`) и обновява `user.PreferredLanguage`.
- `UpdateUsernameAsync(userId, dto)`: проверява за дублиране с друг потребител, записва новото име и връща **нов JWT** с обновения `unique_name` claim.
- `ChangePasswordAsync(userId, dto)`: проверява текущата парола (`INVALID_CURRENT_PASSWORD`), валидира новата и презаписва хеша.
- `DeleteAccountAsync(userId, dto)`: изисква парола, маркира `IsDeleted = true` и анонимизира `Username` като `deleted_{id}_{guid}` (36 символа), което гарантира необратимост.
- `MapToDtoAsync(user, statsLanguage)`: зарежда `UserWordStats` и `UserDailyAttempts` за `statsLanguage`, изчислява per-length статистики чрез `StatsCalculator.BuildAllLengthStats` и агрегира `CurrentStreak` (max активна серия), `MaxStreak`, `TotalGamesPlayed` и `TotalGamesWon`.

---

### 3.5 Игра (Daily & Practice) — `Features/Game/`

**Контролер [`GameController.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/GameController.cs) (`/api/game`):**

- `GET /today?length=5&language=en` (`[AllowAnonymous]`): ако има валиден JWT → `GetTodayChallengeStatusAsync`, иначе → `GetGuestTodayChallengeStatusAsync`.
- `POST /guess` (`[Authorize]`, rate limit `"guess"`) → `DailyChallengeService.SubmitGuessAsync`.
- `POST /guest/guess` (`[AllowAnonymous]`, rate limit `"guess"`) → `DailyChallengeService.SubmitGuestGuessAsync`.
- `POST /practice/start` (`[AllowAnonymous]`, rate limit `"guess"`) → `PracticeService.StartPracticeAsync`.
- `GET /practice/{sessionId:guid}` (`[AllowAnonymous]`) → `PracticeService.GetPracticeStatusAsync`.
- `POST /practice/{sessionId:guid}/guess` (`[AllowAnonymous]`, rate limit `"guess"`) → `PracticeService.SubmitGuessAsync`.
- `GET /stats?length=5&language=en` (`[Authorize]`) → `DailyChallengeService.GetUserStatsAsync`.
- `GET /stats/all?language=en` (`[Authorize]`) → `DailyChallengeService.GetAllUserStatsAsync`.
- `GET /lengths` (`[AllowAnonymous]`) → `[3, 4, 5, 6, 7, 8]`.

**Сървис [`GameService.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/GameService.cs):**

- `EvaluateGuess(guess, targetWord)`: двуфазов Wordle алгоритъм —
  - **Фаза 1 (точни позиции):** брои честотата на буквите в `targetWord`, обхожда `0..length-1` и при `guess[i] == target[i]` маркира `LetterState.Correct` и намалява брояча на буквата.
  - **Фаза 2 (друга позиция / липсваща):** за останалите позиции, ако оставащият брояч за `guess[i]` е `> 0`, маркира `Present` и намалява брояча; иначе `Absent`. Това гарантира коректна обработка на повтарящи се букви.
- `ValidateHardMode(newGuess, previousGuesses, targetWord)`:
  - Преоценява всички предишни опити, събира точните зелени позиции (`requiredPositions[index] = letter`) и максималния брой разкрити срещания (зелени + жълти) за всяка буква в рамките на един ред (`requiredMinCounts[letter]`).
  - Проверява новия опит: при липсваща зелена позиция хвърля `HARD_MODE_POSITION_REQUIRED`, при недостатъчен брой разкрита буква — `HARD_MODE_LETTER_REQUIRED`.
- `WordExistsAsync(context, text, language)`: статична проверка в `Words` за `(Text, Language, IsActive)`.
- `GetRandomWordAsync(context, length, language, answerCandidatesOnly)`: избира случайна активна дума с `IsAnswerCandidate == true` (или fallback към произволна активна дума).

**Сървис [`DailyChallengeService.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/DailyChallengeService.cs):**

- `GetTodayChallengeStatusAsync(userId, length, language)`: намира/създава дневното предизвикателство, възстановява предишните опити от `UserDailyAttempt.GuessesState`, връща `CorrectWord` **само ако `isGameOver == true`**, заедно със статистики и `NextChallengeUtc`.
- `GetGuestTodayChallengeStatusAsync(length, language)`: гарантира съществуването на дневното предизвикателство и връща празно състояние + `Date`/`NextChallengeUtc`.
- `SubmitGuessAsync(userId, guessText, length, language, hardMode)`: валидира дължина, речник, лимит от 6 опита (`MAX_ATTEMPTS_EXCEEDED`), нерешено състояние (`CHALLENGE_ALREADY_SOLVED`) и Hard Mode; оценява думата, записва в `UserDailyAttempts` и при приключване обновява `UserWordStats` (streak нараства с `+1` ако `LastWonDateUtc == yesterday`, иначе `1`; при загуба става `0`).
- `SubmitGuestGuessAsync(dto)`: stateless валидация за гости (клиентът подава `PreviousGuesses` от `localStorage`); сървърът проверява речника, Hard Mode, оценява опита и връща `CorrectWord` чак при край на играта.
- `GetUserStatsAsync` / `GetAllUserStatsAsync`: връщат статистики за конкретна дължина или всички `3..8` за даден език.
- `GetOrCreateTodayChallengeAsync(date, length, language)`: мързеливо създаване с race-condition защита (при `DbUpdateException` от уникалния индекс откача локалния entity и прочита вече създадения ред).
- `EnsureDailyChallengesAsync(date, language)`: генерира липсващите предизвикателства за всички дължини `3..8`.

**Сървис [`PracticeService.cs`](Wordle.Server/Wordle.Server.Api/Features/Game/PracticeService.cs):**

- `StartPracticeAsync(userId, dto)`: избира случайна дума, създава `PracticeGame` с уникален `PublicId` (GUID), `HardMode` и `Language`.
- `GetPracticeStatusAsync(sessionId)`: зарежда сесията по `PublicId`, преоценява `GuessesState` и връща текущото състояние.
- `SubmitGuessAsync(sessionId, dto)`: проверява `IsGameOver` (`PRACTICE_ALREADY_FINISHED`), речника и Hard Mode (`dto.HardMode ?? session.HardMode`), оценява и обновява `GuessesState`, `AttemptsCount`, `IsSolved`, `IsGameOver`, `UpdatedAtUtc`.

---

### 3.6 Мултиплейър (SignalR) и фоново почистване — `Features/Multiplayer/`

**Хъб [`MultiplayerHub.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/MultiplayerHub.cs) (`/hubs/multiplayer`, `[Authorize]`):**

- `JoinMatchGroup(roomCode)` / `LeaveMatchGroup(roomCode)`: добавя/маха текущата SignalR връзка към група `match_{ROOMCODE}`.

**Контролер [`MultiplayerController.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/MultiplayerController.cs) (`/api/multiplayer`):**

- `POST /rooms` → `CreateRoomAsync`
- `POST /rooms/{roomCode}/join` → `JoinRoomAsync` + излъчва SignalR събитие **`PlayerJoined`**
- `GET /rooms/{roomCode}` → `GetMatchStateAsync`
- `POST /rooms/{roomCode}/guess` → `SubmitGuessAsync` + излъчва **`OpponentProgressUpdated`** (само цветове, без буквите!) и при край на мача — **`MatchFinished`**
- `POST /rooms/{roomCode}/forfeit` → `ForfeitMatchAsync` + излъчва **`MatchFinished`**
- `POST /rooms/{roomCode}/rematch` → `CreateOrJoinRematchAsync` + излъчва **`RematchCreated`** към старата стая
- `GET /history?limit=20` → `GetMatchHistoryAsync`
- `GET /leaderboard?limit=15` (`[AllowAnonymous]`) → `GetLeaderboardAsync`

**Сървис [`MultiplayerService.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/MultiplayerService.cs):**

- `CreateRoomAsync(hostId, dto)`: избира случайна дума за `(dto.Length, cleanLanguage)`, генерира уникален 6-знаков код (`GenerateUniqueRoomCodeAsync`, азбука без двусмислени `0/O/1/I`) и създава `MultiplayerMatch` със статус `Waiting` и флаг `HardMode`.
- `JoinRoomAsync(guestId, roomCode)`: ако играчът вече е участник — връща текущото състояние; иначе при `Waiting && GuestId == null` го записва като `Guest`, сменя статуса на `InProgress` и записва `StartedAtUtc`.
- `GetMatchStateAsync(userId, roomCode)`: проверява оторизация (`GetAuthorizedMatchAsync`) и връща `BuildMatchState`.
- `SubmitGuessAsync(userId, roomCode, dto)`: валидира статус `InProgress`, дали играчът вече е приключил (`PLAYER_FINISHED`), речника и **Hard Mode** (ако `match.HardMode == true`, вика `_gameService.ValidateHardMode`); обновява `Host*` или `Guest*` полетата; при победа задава `WinnerId` и `Status = Finished`; ако и двамата изчерпят 6-те опита без победа — `Finished` с `WinnerId = null` (равенство).
- `ForfeitMatchAsync(userId, roomCode)`: при `Waiting` от хоста маркира `Cancelled`; при `InProgress` присъжда победата на опонента (`Finished`).
- `CreateOrJoinRematchAsync(userId, roomCode)`: ако вече има `RematchRoomCode`, присъединява играча към нея; иначе създава нова стая със същите `WordLength`, `Language` и **`HardMode`**, и записва `RematchRoomCode`.
- `GetMatchHistoryAsync(userId, limit)`: връща последните приключени/прекратени мачове на потребителя (с опонент, резултат `Won`/`Lost`/`Draw`/`Cancelled`, дума, език, `HardMode`, брой опити).
- `GetLeaderboardAsync(limit)`: агрегира всички приключени дуели (`Status == Finished && GuestId != null`) за активни (неизтрити) потребители и ги подрежда по `Wins DESC`, `WinRate DESC`, `MatchesPlayed DESC`.
- `BuildMatchState(match, viewerUserId)`: скрива тайната дума преди `Finished` и връща за опонента **само матрица от цветове (`LetterState[]`)**, без реалните му букви.

**Фонова услуга [`RoomCleanupService.cs`](Wordle.Server/Wordle.Server.Api/Features/Multiplayer/RoomCleanupService.cs) (`BackgroundService`):**

- `ExecuteAsync(stoppingToken)`: изчаква 1 минута след старт, после на всеки **15 минути** извиква `CleanupStaleRecordsAsync`.
- `CleanupStaleRecordsAsync(ct)`: маркира като `Cancelled` всички `Waiting` стаи, по-стари от **2 часа** (`ExecuteUpdateAsync`), и изтрива `PracticeGames`, неактивни над **7 дни** (`ExecuteDeleteAsync`).

---

### 3.7 Админ панел — `Features/Admin/`

**Контролер [`AdminController.cs`](Wordle.Server/Wordle.Server.Api/Features/Admin/AdminController.cs) (`/api/admin`, `[Authorize(Roles = "Admin")]`):**

- `GET /dashboard?language=en|bg`
- `GET /users?search&includeDeleted&page&pageSize`, `PUT /users/{id}/role`, `DELETE /users/{id}`, `POST /users/{id}/restore`
- `GET /words?search&length&activeOnly&candidatesOnly&language&page&pageSize`, `POST /words`, `PUT /words/{id}`, `DELETE /words/{id}`
- `GET /daily-challenges?date&language`, `PUT /daily-challenges`, `POST /daily-challenges/generate?date&language`
- `GET /matches?status&page&pageSize`, `POST /matches/{roomCode}/cancel` (излъчва и SignalR `MatchFinished`)

**Сървис [`AdminService.cs`](Wordle.Server/Wordle.Server.Api/Features/Admin/AdminService.cs):**

- `GetDashboardAsync(language)`: изчислява KPI метрики (активни/изтрити потребители, админи, думи за избрания език, дневни/практически/активни мултиплейър игри) и разбивка по дължина `3..8`.
- `GetUsersAsync`: пагинирано търсене с опция `includeDeleted` (ползва `IgnoreQueryFilters()`).
- `UpdateUserRoleAsync` / `SoftDeleteUserAsync`: вградени защити срещу самопонижаване (`CANNOT_DEMOTE_SELF`), самоизтриване (`CANNOT_DELETE_SELF`) и премахване на последния активен админ (`LAST_ADMIN`).
- `RestoreUserAsync`: възстановява админски изтрит потребител, но отказва анонимизирани (`deleted_*`, код `USER_ANONYMIZED`).
- `GetWordsAsync` / `AddWordAsync` / `UpdateWordAsync` / `DeleteWordAsync`: пълно управление на речника по език; `DeleteWordAsync` проверява дали думата е реферирана в `DailyChallenges`, `PracticeGames` или `MultiplayerMatches` (`WORD_IN_USE`).
- `GetDailyChallengesAsync` / `SetDailyChallengeAsync` / `GenerateDailyChallengesAsync`: преглед със статистика (`AttemptsCount`/`SolvedCount`), ръчен override с активна дума от речника и масово генериране за дата и език.
- `GetMatchesAsync` / `CancelMatchAsync`: пагиниран списък и принудително прекратяване на активни/чакащи стаи.

---

## 4. Фронтенд (`wordle-client`) — Детайлен анализ по модули и методи

### 4.1 Рутинг, Guards и HTTP Interceptor

- **[`app.routes.ts`](wordle-client/src/app/app.routes.ts)**:
  - `''` → `Board` (eager, за мигновено зареждане на началната игра).
  - `/login`, `/register` (`canActivate: [guestGuard]`) → lazy `loadComponent`.
  - `/profile`, `/multiplayer`, `/multiplayer/:roomCode` (`canActivate: [authGuard]`) → lazy `loadComponent` (така `@microsoft/signalr` се зарежда в отделен lazy chunk).
  - `/admin` (`canMatch: [adminGuard]`) → lazy `loadComponent`. Тъй като `adminGuard` е `CanMatchFn`, за неадмини маршрутът не съвпада и Angular директно преминава към `**` (`NotFound`), без дори да изтегля `admin` chunk-а.
  - `**` → lazy `NotFound` (404 страница).
- **[`auth.guard.ts`](wordle-client/src/app/core/guards/auth.guard.ts)**: `authGuard` (нелогнати → `/login`), `guestGuard` (логнати → `/`), `adminGuard` (`CanMatchFn` → `isAuthenticated() && isAdmin()`).
- **[`auth.interceptor.ts`](wordle-client/src/app/core/interceptors/auth.interceptor.ts)**: прикачва `Authorization: Bearer <token>` към всяка заявка; при `401` автоматично вика `authService.logout()`, **освен** за `/auth/login`, `/auth/register` и `/auth/password`.

---

### 4.2 Core услуги (`src/app/core/services/`)

- **[`AuthService`](wordle-client/src/app/core/services/auth.service.ts)**:
  - Сигнали: `currentUser`, `isAuthenticated`, `isAdmin`, `token`.
  - Методи: `login(credentials)`, `register(credentials)`, `getProfile(language?)`, `updatePreferredLanguage(language)`, `updateUsername(dto)`, `changePassword(dto)`, `deleteAccount(dto)`, `logout()`.
  - `decodeToken(token)`: декодира Base64Url JWT payload-а, валидира `exp` и извлича `id`, `username` и `role` (поддържа както `"role"`, така и `.NET` URI claim-а).
- **[`I18nService`](wordle-client/src/app/core/services/i18n.service.ts)** + **[`en.ts`](wordle-client/src/app/core/i18n/en.ts)**, **[`bg.ts`](wordle-client/src/app/core/i18n/bg.ts)**, **[`keyboard-layouts.ts`](wordle-client/src/app/core/i18n/keyboard-layouts.ts)**:
  - Единен `language` сигнал (`'en' | 'bg'`), персистиран в `localStorage` (`wordle_language`) и синхронизиращ `document.documentElement.lang`.
  - `translations` (`computed`) връща типизиран `TranslationDictionary`; `keyboardLayout` връща QWERTY (EN) или 30-буквена българска кирилска клавиатура (`ЯВЕРТЪУИОПШ` / `АСДФГХЙКЛЩ` / `ЗЬЦЖБНМЧЮ`).
  - `setLanguage(lang)`, `toggleLanguage()`, `format(template, params)`.
  - `translateError(err, fallback)`: дава **приоритет на `errorCode`** от активния речник (за да излизат сървърните грешки на български при BG режим), с fallback към `serverMessage` и `fallback`.
- **[`SettingsService`](wordle-client/src/app/core/services/settings.service.ts)**:
  - Сигнали в `localStorage`: `wordLength` (`3..8`), `hardMode`, `highContrast`, `theme` (`dark`/`light`), `gameMode` (`daily`/`practice`) + модални сигнали (`isSettingsModalOpen`, `isStatsModalOpen`, `isHowToPlayModalOpen`).
  - `effect()` автоматично превключва CSS класовете `.light-theme` и `.high-contrast` на `<html>`.
- **[`GameService`](wordle-client/src/app/core/services/game.service.ts)**:
  - HTTP wrapper към `/api/game/*` (`getTodayChallenge`, `submitGuess`, `submitGuestGuess`, `startPractice`, `getPracticeStatus`, `submitPracticeGuess`, `getStats`, `getAllStats`, `getAvailableLengths`) + споделени сигнали `latestDailyShare`, `nextChallengeUtc`, `activeGameInProgress`.
- **[`GuestProgressService`](wordle-client/src/app/core/services/guest-progress.service.ts)**:
  - Управлява локалния прогрес на гостите, разделен по дата, дължина и език (`en` без суфикс за обратна съвместимост, `bg` със суфикс `_bg`): `getDailyProgress`, `saveDailyProgress`, `clearDailyProgress`, `recordGuestDailyCompletion`, `getGuestStats`, `getAllGuestStats`, `getPracticeSessionId`, `setPracticeSessionId`.
- **[`MultiplayerService`](wordle-client/src/app/core/services/multiplayer.service.ts)**:
  - REST методи: `createRoom`, `joinRoom`, `getMatchState`, `submitGuess`, `forfeitMatch`, `createOrJoinRematch`, `getHistory`, `getLeaderboard`.
  - SignalR: `connectAndJoinGroup(roomCode)` изгражда `HubConnection` с `withAutomaticReconnect()`, абонира се за 4-те събития (`playerJoined$`, `opponentProgress$`, `matchFinished$`, `rematchCreated$`), а при `onreconnected` влиза обратно в групата и излъчва **`reconnected$`** за пълна синхронизация; `leaveGroupAndDisconnect(roomCode)` почиства връзката.
- **[`AdminService`](wordle-client/src/app/core/services/admin.service.ts)**:
  - Пълен HTTP клиент за всички 13 `/api/admin/*` endpoints с `language` параметър за dashboard, words и daily-challenges.

---

### 4.3 Основни UI компоненти

- **[`Header`](wordle-client/src/app/core/components/header/header.ts)**: навигация, бутон **🌐 EN / BG** (`toggleLanguage` + `syncLanguagePreference` към `PUT /api/auth/language`), модал за настройки (език, дължина `3..8`, Hard Mode с заключване при активна игра, Light Theme, High Contrast), бутони за `StatsModal`, `HowToPlayModal`, Multiplayer и Admin.
- **[`Board`](wordle-client/src/app/features/game/board/board.ts)**:
  - `constructor` `effect()` следи `wordLength()`, `gameMode()`, `authService.isAuthenticated()` и `i18n.gameLanguage()` — при промяна нулира дъската (`handleBoardReset`) и презарежда играта с монотонна защита `activeLoadVersion` срещу race conditions.
  - `handleKeyboardEvent` / `onKeyPress`: приема физическа (латиница/кирилица БДС & фонетична) и екранна клавиатура; при `Enter` след завършена Daily игра отваря `StatsModal`.
  - `syncGuestDailyGuesses`: при логване на потребител, който вече е направил дневни опити като гост за днешната дата/дължина/език, автоматично изпраща опитите последователно (`concatMap`) към акаунта и изчиства `localStorage`, за да няма двойни опити.
  - `handleGuessEvaluated`: оцветява плочките, актуализира клавиатурата (`correct > present > absent`), пуска CSS анимации (`flip`, `shake`, `win-bounce`) и при край на Daily игра отваря `StatsModal`.
- **[`StatsModal`](wordle-client/src/app/features/game/components/stats-modal/stats-modal.ts)**: табове `3..8` за активния език, разпределение `1..6`, живо обратно броене до `nextChallengeUtc` и `shareResult()` с emoji решетка (поддържа High Contrast цветове и Clipboard fallback).
- **[`HowToPlayModal`](wordle-client/src/app/features/game/components/how-to-play-modal/how-to-play-modal.ts)**: двуезични правила и примери (`WEARY`/`PILLS`/`VAGUE` на EN; `ВРЕМЕ`/`КНИГА`/`МОРЕТ` на BG).
- **[`Login`](wordle-client/src/app/features/auth/login/login.ts) & [`Register`](wordle-client/src/app/features/auth/register/register.ts)**: Reactive Forms с валидации (вкл. `passwordsMatchValidator`) и локализирани грешки.
- **[`Profile`](wordle-client/src/app/features/profile/profile.ts)**: `effect()` презарежда `getProfile(lang)` при смяна на езика; показва общи и per-length статистики; съдържа форми за смяна на име, парола и Danger Zone за изтриване на профила.
- **[`MultiplayerLobby`](wordle-client/src/app/features/multiplayer/lobby/multiplayer-lobby.ts)**: създаване на стая (дължина `3..8`, текущ език, Hard Mode checkbox), влизане по код и секция с 2 таба — **История на дуелите** и **Класация**.
- **[`MultiplayerRoom`](wordle-client/src/app/features/multiplayer/room/multiplayer-room.ts)**: auto-join при директно отваряне на invite линк, `keyboardLayout` автоматично следва **`matchState().language`**, live мини-дъска на опонента, `HARD` бадж, SignalR `reconnected$` синхронизация, `Forfeit / Cancel Room` и `Rematch`.
- **[`NotFound`](wordle-client/src/app/features/not-found/not-found.ts)**: тематична 404 страница с Wordle плочки `4 0 4`.
- **[`Admin`](wordle-client/src/app/features/admin/admin.ts)**: 5 таба (_Overview_, _Users_, _Dictionary_, _Daily Challenges_, _Matches_), превключвател `EN / BG` за речника, защита срещу самоизтриване/самопонижаване и модал за потвърждение (`pendingConfirm`) преди изтриване на потребител, изтриване на дума или прекратяване на мач.

---

## 5. Тестово покритие и CI/CD

### 5.1 Backend тестове (`Wordle.Server.Tests` — 41 теста)

- `GameServiceTests.cs` — оценка на думи, повтарящи се букви, Hard Mode позиции и минимални бройки.
- `DailyChallengeServiceTests.cs` — дневни предизвикателства, поредици (streaks), guest опити, per-length статистики.
- `PracticeServiceTests.cs` — старт, възстановяване, Hard Mode и приключване на тренировъчни сесии.
- `AuthServiceTests.cs` — регистрация, вход, смяна на име/парола, анонимизиране при изтриване.
- `MultiplayerServiceTests.cs` — пълен жизнен цикъл на стая, оторизация, **Hard Mode + Rematch**, **История и Класация**.
- `AdminServiceTests.cs` — KPI dashboard, управление на роли/потребители (вкл. `LAST_ADMIN`, `CANNOT_DELETE_SELF`), речник, дневни думи и прекратяване на мачове.
- `InfrastructureIntegrationTests.cs` — `GlobalExceptionHandler` и `GameController` интеграционни тестове.

### 5.2 Frontend тестове (`wordle-client` — 18 файла, 63 теста)

- Услуги и сигурност: `auth.service.spec.ts`, `auth.guard.spec.ts`, `auth.interceptor.spec.ts`, `game.service.spec.ts`, `settings.service.spec.ts`, `i18n.service.spec.ts` (вкл. BG превод и 30-буквена кирилска клавиатура), `multiplayer.service.spec.ts`, `admin.service.spec.ts`.
- Компоненти: `app.spec.ts`, `header.spec.ts`, `board.spec.ts`, `stats-modal.spec.ts`, `login.spec.ts`, `register.spec.ts`, `profile.spec.ts`, `multiplayer-lobby.spec.ts`, `admin.spec.ts`, `not-found.spec.ts`.

### 5.3 CI/CD Pipeline ([`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml))

1. **`backend`**: .NET 10 restore → Release build → `dotnet test` → `dotnet publish` → upload artifact `api-publish`.
2. **`frontend`**: Node 22 → `npm ci` → `npm test -- --watch=false` → инжектиране на `vars.API_URL` в `environment.ts` → `npm run build` → upload artifact `client-dist`.
3. **`deploy-api`** (`main` + `environment: production`): `azure/login@v2` (Entra ID OIDC) → `azure/webapps-deploy@v3`.
4. **`deploy-client`** (`main` + `environment: production`): `FirebaseExtended/action-hosting-deploy@v0` (`channelId: live`, `entryPoint: ./wordle-client`).
