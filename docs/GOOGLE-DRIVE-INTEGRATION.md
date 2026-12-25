# Google Drive Integration

Status: BLOCKED pending Google OAuth and Cloudflare secret configuration.

## Implemented capability
- Per-user Google Drive OAuth connection using authorization-code flow and PKCE.
- OAuth state is bound to the authenticated NEILTzy session and stored in a short-lived HttpOnly cookie.
- Only the Google `drive.file` scope is requested. This limits file access to files created by the app or explicitly opened/shared with it; it is not unrestricted access to the user's entire Drive.
- Access and refresh tokens are encrypted at rest with AES-256-GCM using the Worker secret `INTEGRATION_ENCRYPTION_KEY`.
- Per-user connection status, app-authorized file listing, token refresh, disconnect/revocation request, and audit events.

## Required Cloudflare secrets
Set these with Wrangler secrets (never commit them):
- `GOOGLE_DRIVE_CLIENT_ID` (or reuse existing `GOOGLE_CLIENT_ID`)
- `GOOGLE_DRIVE_CLIENT_SECRET` (or reuse existing `GOOGLE_CLIENT_SECRET`)
- `INTEGRATION_ENCRYPTION_KEY`: 32 random bytes encoded as unpadded base64url.

OAuth redirect URI must exactly equal:
`https://neiltzy-ai-2027.hafiiedwahyu.workers.dev/api/integrations/google-drive/callback`

Enable Google Drive API in the Google Cloud project and configure the OAuth consent screen. If the app is in testing, add intended test users. Review Google's verification requirements before broad release.

## Migration
Apply `database/migrations/0007_external_connections.sql` to the production D1 database after review.

## Limits
The initial `drive.file` scope does not provide full-drive search or unrestricted access. The file listing endpoint returns only files Google makes available under this scope. The current dashboard does not yet include Google Picker or an upload/create flow, so users cannot yet select arbitrary existing Drive files from the dashboard; the first file-list result may therefore be empty. Add Picker or app-created-file workflows in a later reviewed change. Broader scopes require a separate product/security decision and possibly Google verification.

## Lifecycle
- Published after PR review and production migration/deployment.
- Until provider credentials, encryption key, redirect URI, and API enablement are configured: BLOCKED.
