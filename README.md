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

## CI/CD Deployment (Azure API + Firebase Hosting Client)

The workflow [`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs backend & frontend tests on every push/PR to `main`, and automatically deploys on push to `main` (or manual `workflow_dispatch`):

* **Backend -> Azure App Service** (`azure/login@v2` Entra ID OIDC + `azure/webapps-deploy@v3`)
* **Frontend -> Firebase Hosting** (`FirebaseExtended/action-hosting-deploy@v0` using `wordle-client/firebase.json`)

### 1. GitHub Repository Secrets (`Settings -> Secrets and variables -> Actions -> Secrets`)
* `AZURE_CLIENT_ID`, `AZURE_TENANT_ID`, `AZURE_SUBSCRIPTION_ID` — from your Microsoft Entra ID App Registration configured with a **Federated Credential** for GitHub Actions (`Environment: production`) and granted the **Website Contributor** (or **Contributor**) role on the App Service.
* `FIREBASE_SERVICE_ACCOUNT` — full JSON contents of a Firebase Service Account key (Firebase Console -> **Project settings -> Service accounts -> Generate new private key**, with Firebase Hosting Admin permissions).

### 2. GitHub Repository Variables (`Settings -> Secrets and variables -> Actions -> Variables`)
* `AZURE_WEBAPP_NAME` — exact name of your Azure App Service (e.g. `wordle-api`).
* `API_URL` — full backend API base URL (e.g. `https://wordle-api.azurewebsites.net/api`).
* `FIREBASE_PROJECT_ID` — your Firebase Project ID (e.g. `wordle-game-12345`).

### 3. Azure App Service & Azure SQL (Entra ID / Managed Identity)
* Enable **System-assigned Managed Identity** on the App Service, then grant it access in the `Wordle` Azure SQL database:
  ```sql
  CREATE USER [<your-webapp-name>] FROM EXTERNAL PROVIDER;
  ALTER ROLE db_datareader ADD MEMBER [<your-webapp-name>];
  ALTER ROLE db_datawriter ADD MEMBER [<your-webapp-name>];
  ALTER ROLE db_ddladmin ADD MEMBER [<your-webapp-name>];
  ```
* Set App Service **Environment variables**:
  * `ConnectionStrings__DefaultConnection` = `Server=tcp:<server>.database.windows.net,1433;Database=Wordle;Authentication=Active Directory Default;Encrypt=True;TrustServerCertificate=False;`
  * `Jwt__Key` — strong secret key (minimum 32 bytes)
  * `Jwt__Issuer` = `WordleServer`, `Jwt__Audience` = `WordleClients`
  * `AllowedOrigins__0` = `https://<firebase-project-id>.web.app`
  * `AllowedOrigins__1` = `https://<firebase-project-id>.firebaseapp.com`
  * `AdminSeed__Username` & `AdminSeed__Password` — initial production admin credentials
* Enable **WebSockets: On** in App Service General Settings (required for SignalR Multiplayer)
* Optional Health Check path: `/health`
