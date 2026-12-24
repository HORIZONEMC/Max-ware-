# Supabase setup

## 1. Apply the initial database migration

The initial schema is in:

`supabase/migrations/202612240001_initial_schema.sql`

Run it **once** against the Supabase project created for this app. Do not run it again after it succeeds: it creates enum types and tables that are intentionally not duplicated.

### Preferred route when the SQL Editor is slow on mobile

1. In Supabase, open **Project Settings → Database → Connection string**.
2. Select **Session pooler** and copy the URI connection string.
3. In GitHub, open this repository's **Settings → Secrets and variables → Actions**.
4. Add a repository secret named `SUPABASE_DB_URL`. Paste the connection URI as the secret value. Never put it in a commit, issue, or chat.
5. Open **Actions → Run Supabase SQL migration → Run workflow** and run it on `main`.
6. Wait for the workflow to finish. A green result means the SQL file executed successfully; a red result means it stopped and should be investigated before trying again.

The workflow uses PostgreSQL's single-transaction mode. If a statement fails, the migration is rolled back instead of leaving a half-created schema.

### SQL Editor route

If using the Supabase SQL Editor, paste the complete contents of the migration file and run it once. If the browser freezes or clears the editor, do not repeatedly paste or run it; use the GitHub Actions route above.

## 2. Verify the database

After a successful migration, open **Table Editor** in Supabase and confirm that tables such as `profiles`, `Chat`, `Message`, `Payment`, and `ModelConfig` exist. Also confirm the private storage bucket `zenx-ai-uploads` exists.

## Security notes

- Keep `SUPABASE_DB_URL`, database passwords, and `SUPABASE_SERVICE_ROLE_KEY` private.
- The browser app should use only the Supabase publishable/anon key.
- Do not commit real `.env` files or secrets.
- The migration is a one-time initial schema, not a repeatable reset script.
