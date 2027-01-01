# Outscale Radar dashboard

The static frontend uses Supabase Auth. Sign in with your approved reviewer email and password. Sessions stay in memory and a page reload requires sign-in again.

## GitHub Pages

Choose GitHub Actions as the Pages source. Set repository variables `RADAR_SUPABASE_URL` and `RADAR_SUPABASE_PUBLISHABLE_KEY` to the hosted project URL and its public `sb_publishable_` key. Run **Deploy Radar frontend** from Actions. Its deployment summary provides the verified URL.

Keep all records, contact details, credentials, secret keys and backend code outside this repository. Dashboard access requires database approval even after successful login. Sign out on shared devices.
