# Ready — Program preparation

Next.js 15 + React 19 with Supabase email/password authentication. The public read-only monitor is available at `/` and `/monitor`. Sign in at `/login` to manage your programs at `/dashboard`.

## Setup

1. Run `npm install`.
2. Create a Supabase project and run `supabase/schema.sql`, then `supabase/public-program-progress.sql`, in its SQL editor. For an existing project, run `supabase/public-program-progress.sql` before deploying this version of the monitor.
3. Fill in the `.env` file at the project root. If missing, copy `.env.example` to `.env`:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-public-publishable-key
   ```

   The legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted as a fallback. Use only a publishable or anon key; never put a service-role or secret key in a `NEXT_PUBLIC_` variable. `.env` is ignored by Git; `.env.example` is safe to commit.

4. In Supabase Authentication, enable the Email provider and allow new user signups if users should register themselves. Configure the Site URL as `http://localhost:3000` for local development and allow that redirect URL. For deployment, configure the deployed origin as well.
5. Run `npm run dev` and open `http://localhost:3000/login`. Choose **Create an account**, enter your email and password, and confirm your email if required by the project. Then sign in. Alternatively, create a user from Supabase Authentication → Users and use those credentials.

The app starts each new user's workspace empty. Create programs after signing in; changes save to that user's account automatically. Existing cloud programs remain available. Older browser-only programs are not automatically uploaded to any account.

Restart the development server after changing environment values. Public environment values are embedded at build time, so set them before creating a production build. With no configuration, the app shows a setup message instead of making invalid requests. No account is created until the app is connected to your real Supabase project and the signup form is submitted.

## Commands

- `npm run dev`: development server, with assets in `.next-dev/`.
- `npm run build`: production build and static export in `out/`, with build assets in `.next/`.
- `npm test`: regression tests for saved program validation, progress calculations, and UUID generation.

Deployment uses a static export. The workspace requires authentication and Supabase row-level security restricts each user to their own records. The public monitor reads the fields exposed by its dedicated read-only function. Vercel sends an `X-Robots-Tag: noindex` header for the monitor routes.

Supabase references: [email/password authentication](https://supabase.com/docs/guides/auth/passwords), [account creation](https://supabase.com/docs/reference/javascript/auth-signup).
