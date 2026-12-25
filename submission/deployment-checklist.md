# Deployment checklist

Public name: Groww Finora. No database, accounts, secrets or environment variables. Vercel's Next.js preset is enough. The build downloads Inter and Manrope, so it needs network access.

## Commands

Record a box only after that command finishes in this workspace. Last run 24 December 2026.

- [x] `npm test` passes
- [x] `npm run lint` passes
- [x] `npm run test:e2e` passes
- [x] `npm run build` passes
- [x] `npm start` serves `/`, `/understand`, `/plan`, `/simulate`, `/protect`, `/decide`, `/decide/practice` and `/progress`

## Release checks

- [x] No `.env`, token or key file is in the project
- [x] `.gitignore` ignores `.env*`
- [x] The app does not read environment variables and makes no `fetch` calls
- [x] No authentication
- [x] Demo people and investment options are labelled fictional
- [x] Header, footer and README say this is not an official Groww product
- [x] No localhost link in the product UI
- [x] App icon is `src/app/icon.svg`; the default `favicon.ico` was removed
- [x] `/starter` redirects to `/understand`
- [x] Browser storage keys are `groww-starter-prototype-v1` and `groww-starter-prototype-events-v1`

## Not done

- Commit and GitHub push of the redesign
- Vercel deployment: the live site still shows the previous version
- Adviser, legal and accessibility review
