# Shroomies Supabase Setup

## Edge Function: create-client-user

The owner Add Client form calls the Supabase Edge Function:

```text
create-client-user
```

This function creates confirmed Supabase Auth users and writes the matching
`profiles`, `clients`, and `loyalty_cards` rows.

Required Edge Function secret:

```bash
SUPABASE_SERVICE_ROLE_KEY
```

Important:

- Store `SUPABASE_SERVICE_ROLE_KEY` only in Supabase Edge Function secrets.
- Never place the service role key in `.env.local`, Vite variables, GitHub Pages, or React frontend code.
- The frontend should only use `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

Deploy example:

```bash
supabase functions deploy create-client-user
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

After deploying, restart/redeploy the React app so the owner page is using the
new frontend bundle. If clients are still being created as unconfirmed, the site
is still using the old frontend flow or the Edge Function is not deployed.

## Existing Users

The owner Search Client table reads from the `clients` table only.

- Owner/manager users such as Shroomies should not appear in the client table.
- Existing client Auth/profile users such as Mickey appear only after they have a row in `clients`.

Run `repair_existing_users.sql` once if old client profiles need matching client
records and active loyalty cards.

Run `confirm_existing_client_users.sql` once if old client Auth users were
created before the Edge Function and cannot log in because their email is not
confirmed.
