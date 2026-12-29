# Wordle Full-Stack Application

Full-stack Wordle platform built with **ASP.NET Core (.NET 10)**, **Entity Framework Core (SQL Server)**, **SignalR**, and **Angular 22**.

## Features

- **Singleplayer Daily & Practice Modes**:
  - Word lengths from **3 to 8 letters** with curated answer pools and full dictionary validation.
  - **Per-length streaks and statistics** (`CurrentStreak`, `MaxStreak`, `Win %`, `Guess Distribution 1–6`).
  - **Guest Mode** (local progress persistence) and unlimited **Practice / Free Play** mode.
  - **Hard Mode**, **High Contrast Mode**, **Light/Dark Theme**, **Stats Modal** with live UTC countdown, and emoji **Share**.
- **Accounts (Username-based)**:
  - Registration, login, JWT authentication, profile management (username update, password change, account deletion), and role-based Admin Panel (`/admin`).
- **Real-Time Multiplayer (SignalR)**:
  - Create or join private match rooms by code, compete head-to-head on the same secret word, view live opponent color progress, and rematch.

## Local Development Setup

### Prerequisites
- [.NET 10 SDK](https://dotnet.microsoft.com/)
- [Node.js 22+ & npm](https://nodejs.org/)
- SQL Server (LocalDB / SQL Server Express / Docker)

### Backend (`Wordle.Server`)

1. Copy `Wordle.Server/Wordle.Server.Api/appsettings.Development.example.json` to `appsettings.Development.json` (or configure secrets via `dotnet user-secrets` inside `Wordle.Server/Wordle.Server.Api`):
   ```bash
   dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=.;Database=Wordle;Trusted_Connection=True;TrustServerCertificate=True;"
   dotnet user-secrets set "Jwt:Key" "YOUR_SECURE_32_PLUS_CHAR_SECRET_KEY"
   ```

2. Run the API (EF Core migrations and dictionary seeding execute automatically on startup):
   ```bash
   dotnet run --project Wordle.Server/Wordle.Server.Api
   ```

3. Run backend tests:
   ```bash
   dotnet test Wordle.Server/Wordle.Server.slnx
   ```

### Frontend (`wordle-client`)

1. Install dependencies & run dev server:
   ```bash
   cd wordle-client
   npm install
   npm start
   ```
2. Run unit tests & production build:
   ```bash
   npm test -- --watch=false
   npm run build
   ```
