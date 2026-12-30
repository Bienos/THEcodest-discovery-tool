# Discovery call sheet

Internal to The Codest. **Keep this repository private:** it contains list rates, the sales method and our ICP.

A page that prepares and runs the calls of a deal: discovery, delivery, follow-up and closing. Each call has its own script, and later calls start from the notes of earlier ones. The home page lists everyone you've prepared, sorted by call stage, company type, fit, industry or status, and copies them out for Google Sheets. Type a person's name and their company's website, and it finds them on LinkedIn, reads their profile, posts, company page and recent news, and fills in a call sheet: who they are, a plan for the call, what to ask, likely objections, and what to say about us. A profile is used only when it shows a current job at that company. Otherwise the page lists possible matches for you to pick from. During the call it shows one section at a time, with two or three questions, each with one job (`GUIDE` in `page/calls.js`). The research only changes the wording. It also has the script, a timer and objection answers, and notes are optional. Afterwards it writes the recap email and a Pipedrive note.

Live page: https://claude.ai/artifact/J71EMrZ2w87yfkTedXBWnq (private to its owner until shared)

## Files

| File | What it holds |
| --- | --- |
| `page/index.html` | Layout and styles |
| `page/app.js` | Views, saving and syncing, the preparation queue |
| `page/data.js` | Script, questions, timings, objections, roles, rates |
| `page/icp.js` | ICP groups and fit conditions |
| `page/brief.js` | Research and drafting instructions, the pitch, claims it must not make |
| `page/calls.js` | Scripts, timings and likely answers for the delivery, follow-up and closing calls |
| `page/linkedin.js` | LinkedIn and news lookups through MONID |
| `page/crm.js` | Pipedrive search, read-only |
| `server/` | The website version: login, keys, saved calls. Not used inside Claude |
| `render.yaml` | Hosting set-up for Render |
| `tests/` | Browser and server tests with fictional data |

## Copied content to keep up to date

These are copies. When the source changes, update the page by hand.

| In the page | Source |
| --- | --- |
| Script, questions, objections, scorecard, rates | The Codest discovery playbook v1.0, 17 December 2026, and the 2027 rate card |
| ICP groups | `codesthq/cody-agent`: `marketing/messaging-guidelines/02-icp.md` |
| Pitch wording and banned claims | `codesthq/cody-agent`: `03-messaging.md`, `04-voice.md`, `05-claims.md` |
| Colours and fonts | `codesthq/cody-agent`: `marketing/visual-identity-and-design-system` |

Still to confirm: the official 60-second introduction, whether the rate card is the client's price, and where scale-up ends and enterprise begins (the page uses 1,000 people).

## Two ways to run it

The files in `page/` are the same in both.

**Inside Claude.** No server and no keys. It uses the viewer's own Claude plan, MONID connector and Pipedrive connector (read-only), and saves calls privately to each person.

**As a website.** `server/` holds the keys, asks people to log in, and keeps each person's calls apart. Keys never reach the browser.

### Settings for the website

| Setting | What it is |
| --- | --- |
| `CODE_NAME` | One per person who can log in, such as `CODE_PAT`. 12 or more characters, and Render can generate it. Delete it to log that person out everywhere |
| `ACCESS_CODES` | The same in one setting, as `name:code, name:code` |
| `ANTHROPIC_API_KEY` | From the Claude Console. Pays for research and writing. Without it the script and notes work, but nothing is researched |
| `MONID_API_KEY` | Optional. From app.monid.ai. Finds and reads LinkedIn, about $0.01 a person |
| `PIPEDRIVE_API_TOKEN` | Optional. Everyone who logs in can search what this token's owner can see, so use an account with limited access |
| `SESSION_SECRET` | 12 or more characters. Keeps people logged in and is never typed on the site. Render makes this one |
| `DATABASE_URL` | Optional Postgres. Without it, calls stay in the browser. The site runs even when the database is down |
| `DATABASE_PASSWORD` | Optional. Keeps the password out of `DATABASE_URL`. On first start the log shows its one-way fingerprint, to create the login with: `create role NAME login password 'FINGERPRINT'` |
| `DAILY_AI_CALLS` | Optional. AI calls per person per day, 100 by default. A call sheet uses 2. `0` means no limit |
| `MODEL` | Optional. `claude-opus-5-6` by default |

### Putting it live on Render

1. In Render, choose **New**, then **Blueprint**, and pick this repository.
2. Type the settings it asks for. Never put them in a file here.
3. Check the prices it shows, then approve.
4. Open the address, log in, and prepare one call before sharing it.

**Free option.** Choose `render.free.yaml` as the Blueprint file instead. Render makes up the first login code (`CODE_PAT`), and you add the keys on the service's Environment page. It sleeps when unused, so the first visit takes about a minute, and calls stay in each person's browser. Avoid Render's free database: it is deleted after a trial period.

Later versions don't go live by themselves. Press **Manual Deploy** in Render when the tests have passed. To go back, use **Rollback** on the previous deploy.

The website stores prospects' details and your notes in the database. Agree who may use it and how long calls are kept before the team starts.

## Changing it

```sh
npm install
npm test
```

Tests start their own local server and take a few seconds. If a browser is missing, run `npx playwright install chromium` once.

To include saving in the server test, set `TEST_DATABASE_URL` to an empty Postgres database.

Merging here does not update the page inside Claude. After the tests pass, ask Claude to publish the changed files in `page/` to the live page above. Keep its declared access as it is: web search, MONID (`monid_run`, `monid_get_run`), Pipedrive (`searchPersons`, `searchOrganization`, `getPersons`, `getOrganization`), the database and the user id.

## Rules

- No real prospects, posts, CRM records or call notes in this repository. Test data is fictional.
- No keys or tokens.
- `page/example.json` holds a real person's details on the live page. It is ignored here on purpose, and must be removed from the live page before that is shared.
- Fonts are under the SIL Open Font Licence. See `page/fonts/`.
