# Production Hosting & Troubleshooting Guide: IIS & Cloudflare

This guide explains how the integrated Timesheet Tracking System (React Frontend + ASP.NET Core Web API Backend) is hosted on IIS and exposed via Cloudflare, what issues caused it not to work after initial hosting, and the exact steps to configure and run it reliably.

---

## 1. Summary of Issues Identified and Resolved

When the application was initially published to `publish_final` and hosted on IIS port `5060`, multiple root causes prevented both the frontend and backend from working properly:

1. **SQL Server Permission Denied for IIS Identity (Primary Backend Failure)**:
   - **Root Cause**: The database connection string in `appsettings.json` uses Windows Authentication (`Trusted_Connection=True`). In SQL Server, `TimesheetDB` only had access permissions granted to the desktop interactive user (`Admin`). The IIS Application Pool identity (`IIS APPPOOL\TIMESHEETAPP`, `NT AUTHORITY\NETWORK SERVICE`, and `NT AUTHORITY\SYSTEM`) did not have logins or database mappings in SQL Server.
   - **Impact**: Any database call (including user login at `/api/auth/login`) threw `SqlException: Cannot open database "TimesheetDB" requested by the login. The login failed for user 'IIS APPPOOL\TIMESHEETAPP' (or SYSTEM/NETWORK SERVICE)`, returning HTTP 500 errors.
   - **Resolution**: Created Windows logins in SQL Server for `IIS APPPOOL\TIMESHEETAPP`, `NT AUTHORITY\NETWORK SERVICE`, and `NT AUTHORITY\SYSTEM`, and granted them the `db_owner` role on `TimesheetDB`.

2. **CORS Restrictions in Backend (`WebAPI/Program.cs`)**:
   - **Root Cause**: CORS was strictly hardcoded to only allow `http://localhost:3000`.
   - **Impact**: When accessing the application directly through IIS on `http://localhost:5060` or via a public Cloudflare tunnel (`https://*.trycloudflare.com`), browsers blocked API requests due to missing or mismatched CORS origin headers.
   - **Resolution**: Updated the CORS policy in `Program.cs` to `AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()`, allowing both local and Cloudflare-tunneled access.

3. **SPA Routing Fallback Order & Swagger Route Isolation**:
   - **Root Cause**: `app.MapFallbackToFile("index.html")` was intercepting all non-API paths, including Swagger UI assets (`/swagger/swagger-ui.css`, `/swagger/swagger-ui-bundle.js`), returning `index.html` (React HTML) instead of Swagger stylesheets and scripts. Additionally, Swashbuckle's default relative 301 redirect from `/swagger` to `swagger/index.html` caused redirect loop warnings (`ERR_TOO_MANY_REDIRECTS`) in browsers.
   - **Impact**: Navigating to `http://localhost:5060/swagger` failed or displayed browser redirect errors ("webpage might be having issues, or it may have moved permanently to a new web address").
   - **Resolution**:
     - Added clean 302 redirect middleware forwarding `/swagger` and `/swagger/` directly to `/swagger/index.html`.
     - Configured SwaggerGen with `c.ResolveConflictingActions(apiDescriptions => apiDescriptions.First())`.
     - Constrained SPA fallback to `app.MapFallbackToFile("{*path:regex(^(?!(api|swagger)).*$)}", "index.html")` so Swagger UI routes and assets are completely preserved.

4. **IIS Folder Write Permissions & Diagnostics**:
   - **Root Cause**: `stdoutLogEnabled` was set to `false` in `web.config`, and `IIS_IUSRS` lacked write permissions to the `logs` folder.
   - **Impact**: Errors crashed silently without writing diagnostics, displaying generic HTTP 500 errors.
   - **Resolution**: Granted `IIS_IUSRS` modify permissions to the publish folder via `icacls`, and configured `web.config` with `stdoutLogEnabled="true"`.

5. **Port / Dev Server Discrepancy**:
   - **Note**: The React development server (`npm start` on port 3000) was configured to proxy API calls to port `5162`. However, the production deployment serves **both** the React build and the backend API together on port `5060`. Accessing `http://localhost:5060` serves the integrated production build directly.

---

## 2. Default Login Credentials

Use the following verified credentials to log into the application:

- **Username**: `Admin`
- **Password**: `Test@123`
- **Role**: `L1` / System Administrator

*(Additional employee test account: `devendra.singh@example.com` / `Test@123`)*

---

## 3. SQL Server Permission Setup (Required for IIS)

If hosting on another machine or recreating the IIS site, execute the following script in SQL Server Management Studio (SSMS) with Administrator privileges:

```sql
USE [master];
GO

-- 1. Create Logins for IIS Application Pool identities
IF NOT EXISTS (SELECT * FROM sys.server_principals WHERE name = 'IIS APPPOOL\TIMESHEETAPP')
BEGIN
    CREATE LOGIN [IIS APPPOOL\TIMESHEETAPP] FROM WINDOWS;
END
GO

IF NOT EXISTS (SELECT * FROM sys.server_principals WHERE name = 'NT AUTHORITY\NETWORK SERVICE')
BEGIN
    CREATE LOGIN [NT AUTHORITY\NETWORK SERVICE] FROM WINDOWS;
END
GO

IF NOT EXISTS (SELECT * FROM sys.server_principals WHERE name = 'NT AUTHORITY\SYSTEM')
BEGIN
    CREATE LOGIN [NT AUTHORITY\SYSTEM] FROM WINDOWS;
END
GO

-- 2. Map Users and Grant db_owner in TimesheetDB
USE [TimesheetDB];
GO

IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = 'IIS APPPOOL\TIMESHEETAPP')
BEGIN
    CREATE USER [IIS APPPOOL\TIMESHEETAPP] FOR LOGIN [IIS APPPOOL\TIMESHEETAPP];
END
ALTER ROLE db_owner ADD MEMBER [IIS APPPOOL\TIMESHEETAPP];
GO

IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = 'NT AUTHORITY\NETWORK SERVICE')
BEGIN
    CREATE USER [NT AUTHORITY\NETWORK SERVICE] FOR LOGIN [NT AUTHORITY\NETWORK SERVICE];
END
ALTER ROLE db_owner ADD MEMBER [NT AUTHORITY\NETWORK SERVICE];
GO

IF NOT EXISTS (SELECT * FROM sys.database_principals WHERE name = 'NT AUTHORITY\SYSTEM')
BEGIN
    CREATE USER [NT AUTHORITY\SYSTEM] FOR LOGIN [NT AUTHORITY\SYSTEM];
END
ALTER ROLE db_owner ADD MEMBER [NT AUTHORITY\SYSTEM];
GO
```

---

## 4. IIS Website & Application Pool Setup

1. **Publish Directory**:
   - Ensure published files reside in:
     `D:\Internal Proj\Timesheet Tracking System\publish_final`
   - Grant IIS users permissions via PowerShell:
     ```powershell
     icacls "D:\Internal Proj\Timesheet Tracking System\publish_final" /grant "IIS_IUSRS:(OI)(CI)M" /T
     ```

2. **IIS Site Configuration (`inetmgr`)**:
   - Site Name: `TIMESHEETAPP` (or your chosen site name)
   - Physical Path: `D:\Internal Proj\Timesheet Tracking System\publish_final`
   - Binding: `http`, IP: `All Unassigned`, Port: `5060`

3. **IIS Application Pool**:
   - Name: `TIMESHEETAPP`
   - .NET CLR Version: **No Managed Code**
   - Managed Pipeline Mode: **Integrated**
   - Identity: `ApplicationPoolIdentity` (or `NetworkService` / `LocalSystem`, as all are granted SQL permissions).

4. **Verify IIS `web.config`**:
   The `web.config` file inside `publish_final` should look like this:
   ```xml
   <?xml version="1.0" encoding="utf-8"?>
   <configuration>
     <location path="." inheritInChildApplications="false">
       <system.webServer>
         <handlers>
           <add name="aspNetCore" path="*" verb="*" modules="AspNetCoreModuleV2" resourceType="Unspecified" />
         </handlers>
         <aspNetCore processPath="dotnet" arguments=".\WebAPI.dll" stdoutLogEnabled="true" stdoutLogFile=".\logs\stdout" hostingModel="inprocess" />
       </system.webServer>
     </location>
   </configuration>
   ```

---

## 5. Running the Application: IIS vs Standalone `WebAPI.exe`

You have two ways to run the hosted system:

### Option A: Hosted inside IIS (Recommended for Production)
- **You do NOT need to launch `WebAPI.exe` manually.**
- IIS runs as a Windows background service (`w3wp.exe`).
- Whenever traffic hits port `5060`, IIS automatically loads `WebAPI.dll` via the `AspNetCoreModuleV2` in-process handler.
- The port `5060` is bound and managed by IIS (`inetmgr` > Site Bindings).
- The application remains online 24/7 without needing a terminal or console window open.

### Option B: Running Standalone (`WebAPI.exe`) without IIS
If you want to run the application directly from the console or double-click `WebAPI.exe`:
- **Default Port Configured**: `WebAPI.exe` has now been configured to automatically bind to `http://localhost:5060` (or the URL specified by `--urls` or `ASPNETCORE_URLS`).
- **Command Line**:
  ```powershell
  cd "D:\Internal Proj\Timesheet Tracking System\publish_final"
  .\WebAPI.exe
  # Or explicitly:
  .\WebAPI.exe --urls "http://localhost:5060"
  ```
- **Important**: Do not run `WebAPI.exe` on port `5060` if the IIS website is already running on port `5060`, as two programs cannot listen on the same port simultaneously. If hosting via IIS, leave `WebAPI.exe` closed and let IIS handle traffic.

---

## 6. Verifying Local Access

Open your web browser and navigate to:

- **Integrated Application (Frontend + Backend)**:
  `http://localhost:5050/` (or your chosen port such as `5060`)
- **Swagger API Documentation**:
  `http://localhost:5050/swagger`

Log in using `Admin` / `Test@123` to verify that employees, projects, and timesheets load successfully.

---

## 7. Exposing via Cloudflare Tunnel

To expose the application securely over the internet:

1. Open a PowerShell terminal.
2. Run Cloudflare Tunnel:
   ```powershell
   cloudflared tunnel --url http://localhost:5050
   ```
   *(Replace 5050 with 5060 if your binding uses 5060)*
3. Cloudflare will output an HTTPS URL (for example: `https://your-random-subdomain.trycloudflare.com`).
4. Share or open that URL in any browser. Both the React UI and the backend API will be served securely over HTTPS.

---

## 8. How to Republish / Update Code (Zero Downtime)

When updating the backend or frontend code, ASP.NET Core DLLs are locked by IIS while running. To update cleanly:

```powershell
# 1. Place app_offline.htm to safely release DLL locks in IIS
Set-Content -Path "D:\Internal Proj\Timesheet Tracking System\publish_final\app_offline.htm" -Value "<h1>Updating...</h1>"
Start-Sleep -Seconds 2

# 2. Build and publish WebAPI
dotnet publish "D:\Internal Proj\Timesheet Tracking System\WebAPI\WebAPI.csproj" -c Release -o "D:\Internal Proj\Timesheet Tracking System\publish_final"

# 3. Build React frontend and copy to publish_final
Set-Location "D:\Internal Proj\Timesheet Tracking System\timesheet-frontend"
npm run build
Copy-Item -Path "build\*" -Destination "D:\Internal Proj\Timesheet Tracking System\publish_final" -Recurse -Force

# 4. Remove app_offline.htm to bring site back online
Remove-Item -Path "D:\Internal Proj\Timesheet Tracking System\publish_final\app_offline.htm" -Force
```

---

## 9. Diagnostic Logs

If any runtime error occurs, inspect the stdout log files at:
`D:\Internal Proj\Timesheet Tracking System\publish_final\logs\stdout_*.log`
