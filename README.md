# Discovery call sheet

Internal to The Codest. **Keep this repository private:** it contains list rates, the sales method and our ICP.

A page that prepares and runs discovery calls. Pick someone from Pipedrive or paste their LinkedIn link, and it fills in a call sheet: who they are, what to ask, what to say about us. During the call it shows the script, a timer, notes and objection answers. Afterwards it writes the recap email and a Pipedrive note.

Live page: https://claude.ai/artifact/J71EMrZ2w87yfkTedXBWnq (private to its owner until shared)

## Files

| File | What it holds |
| --- | --- |
| `page/index.html` | Layout and styles |
| `page/app.js` | Views, saving and syncing, the preparation queue |
| `page/data.js` | Script, questions, timings, objections, roles, rates |
| `page/icp.js` | ICP groups and fit conditions |
| `page/brief.js` | Research and drafting instructions, the pitch, claims it must not make |
| `page/linkedin.js` | LinkedIn lookups through MONID |
| `page/crm.js` | Pipedrive search, read-only |
| `tests/` | Browser tests with fictional data |

## Copied content to keep up to date

These are copies. When the source changes, update the page by hand.

| In the page | Source |
| --- | --- |
| Script, questions, objections, scorecard, rates | The Codest discovery playbook v1.0, 17 December 2026, and the 2027 rate card |
| ICP groups | `codesthq/cody-agent`: `marketing/messaging-guidelines/02-icp.md` |
| Pitch wording and banned claims | `codesthq/cody-agent`: `03-messaging.md`, `04-voice.md`, `05-claims.md` |
| Colours and fonts | `codesthq/cody-agent`: `marketing/visual-identity-and-design-system` |

Still to confirm: the official 60-second introduction, whether the rate card is the client's price, and where scale-up ends and enterprise begins (the page uses 1,000 people).

## What it needs to run

There is no server and there are no keys in the code. The page runs inside Claude and uses the viewer's own access:

- **Claude**, with web search, to research and write. Counts towards the viewer's plan.
- **MONID connector**, to read LinkedIn. About $0.006 a person. Each lookup is capped at two cents or less.
- **Pipedrive connector**, to find people. It never writes to Pipedrive.
- **Page database**, for saved calls. Each person's calls are private to them.

## Changing it

```sh
npm install
npm test
```

Tests start their own local server and take a few seconds. If a browser is missing, run `npx playwright install chromium` once.

Merging here does not update the live page. After the tests pass, ask Claude to publish the changed files in `page/` to the live page above. Keep its declared access as it is: web search, MONID (`monid_run`, `monid_get_run`), Pipedrive (`searchPersons`, `searchOrganization`, `getPersons`, `getOrganization`), the database and the user id.

## Rules

- No real prospects, posts, CRM records or call notes in this repository. Test data is fictional.
- No keys or tokens.
- `page/example.json` holds a real person's details on the live page. It is ignored here on purpose, and must be removed from the live page before that is shared.
- Fonts are under the SIL Open Font Licence. See `page/fonts/`.
