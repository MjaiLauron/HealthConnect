# HealthConnect — Setup Guide

This package is a React + Vite website connected to Supabase for authentication, PostgreSQL data, and file storage.

## Included
- Responsive HealthConnect public website and resource library
- Asia/Manila-aware monthly homepage selection
- Monthly celebration and resource browsing
- Resource details with Canva, image, and PDF links
- Google OAuth sign-in through Supabase
- Admin dashboard UI for celebrations, tarpaulins, brochures, flyers, and articles
- User list and login activity views
- Supabase SQL schema with row-level security and Storage policies

## Requirements
- Node.js 18.18+ (Node 20 LTS recommended)
- A Supabase project
- A Google Cloud OAuth client configured for the Supabase Auth callback

## 1. Install
Unzip the project, open a terminal in the `healthconnect` folder, and run:

```bash
npm install
```

Copy `.env.example` to `.env` and fill in your Supabase project URL and anon/public key:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Never put a Supabase service-role key in a browser `.env` file.

## 2. Configure Supabase database and storage
1. Open your Supabase project → SQL Editor.
2. Run the full contents of `supabase/schema.sql`.
3. This creates the tables, RLS policies, public read-only file buckets, and starter monthly celebrations.
4. Public users can read published content. Only an account whose Supabase Auth `app_metadata.role` equals `admin` can manage content and upload files.

## 3. Enable Google sign-in
1. In Supabase, open Authentication → Providers → Google and enable it.
2. In Google Cloud Console, create/configure an OAuth 2.0 Web Client.
3. Add the Supabase callback URL shown in the Supabase Google provider settings to the Google OAuth client's Authorized redirect URIs.
4. Add your local and deployed website URLs to Supabase Authentication → URL Configuration → Site URL / Redirect URLs. For local development add `http://localhost:5173`.
5. Save and test the Sign in button.

## 4. Assign the primary administrator securely
Do not add an `is_admin` field to the public profile table and do not trust an email address supplied by the browser.

1. Sign in once with the Google account that should own the site.
2. In Supabase Dashboard → Authentication → Users, find that user and copy their UUID.
3. In the Supabase SQL Editor, run this command using that exact UUID:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where id = 'PASTE-YOUR-USER-UUID-HERE';
```

4. Sign out and sign in again so the refreshed JWT contains the admin role.
5. Open `/admin`. Only the designated admin role can pass the frontend check, and database/storage policies independently enforce the same role.

Keep access to the Supabase dashboard and SQL editor restricted. Do not share admin credentials.

## 5. Start the website

```bash
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`). To create a production build:

```bash
npm run build
npm run preview
```

Deploy the Vite build to a static host such as Vercel or Netlify. Add the same environment variables in the hosting dashboard and configure the deployed URL in Supabase Auth redirect settings.

## 6. Uploading resources
After admin sign-in:
- Open Admin → Tarpaulins / Tri-Fold Brochures / Flyers.
- Select Add new.
- Fill in the title, month, celebration, description, Canva URL, and print specifications.
- Upload a preview image, a downloadable PNG/JPG, and/or a print-ready PDF.
- Check Publish this resource, then save.

Uploaded files are stored in Supabase Storage, not just recorded as filenames. Public users can download published files.

## Important implementation notes
- The monthly homepage uses `Intl.DateTimeFormat` with `Asia/Manila` to determine the current month and year. Published resources are selected from the current month's database records.
- If no resources exist for the current month, a friendly empty state appears.
- This is a functional starter implementation, but production hardening and testing are still required before collecting real user information.
- The current admin activity log table and screen are included, but the UI does not yet automatically write a complete audit event for every CRUD operation. Add server-side database triggers or Edge Functions before relying on the log for compliance.
- User deactivation controls, advanced account filtering, admin layout editor, and per-user detail pages are not yet implemented in this starter. The user table is read-only.
- Login activity currently records successful sign-ins from the client after auth state is established. For tamper-resistant audit evidence, move login event creation to a trusted server-side Auth Hook/Edge Function.
- File replacement uploads a new object and updates the resource URL. Old Storage objects should be cleaned up periodically or with a secure Edge Function.
- Health topic descriptions should be reviewed against current WHO/Philippine DOH guidance before publication. This project is not a medical advice service.

## Project structure

```text
healthconnect/
├── src/
│   ├── App.jsx
│   ├── data.js
│   ├── main.jsx
│   ├── styles.css
│   └── lib/supabase.js
├── supabase/schema.sql
├── .env.example
├── index.html
├── package.json
└── SETUP.md
```
