# MR/RAR Office

## First visit

Sign in and open **MR/RAR Office** on the sidebar or phone dock. A direct link to [the office](https://rar-business-tracker-3mf1.vercel.app/#office) also works. The simulated shift starts in Seremban. The Malaysia clock and all business reporting use actual Malaysia time. Jumping ahead in the office changes only the simulated shift.

- Tap the ground to walk. Tap someone or their name to talk. A monitor opens that desk’s report. **Sekitar saya** lists nearby people and objects.
- Drag to pan, pinch to zoom and use the viewfinder to return to your character. Choose **Skrin penuh** to use native fullscreen where available. The compact in-page layout keeps the controls accessible on browsers that retain their own navigation bars.
- On a keyboard, walk with WASD or arrows. E uses the nearest object. L opens the lift, T opens the team, J opens the meeting panel, M opens music, F toggles fullscreen and ? opens the guide.
- The staff are editable fictional characters representing project workflows. Their routines, conversations and tasks run inside the simulation. No external agent receives instructions from the office.

| Level | Area | Try this |
| --- | --- | --- |
| 1 | Lobi Utama | Start at reception and check your messages. |
| 2 | Bahagian Jualan | Open a desk report and compare two complete reporting windows. |
| 3 | Stok & Bekalan | Check MR set capacity or enter a custom RAR pack. |
| 4 | Studio Sistem | Ask a teammate to prepare a report. |
| 5 | Kafe Selera | Invite a teammate to lunch and try a favourite dish. |
| 6 | Surau | Visit the ablution area and prayer space. Audio pauses here. |
| 7 | Bilik Mesyuarat | Turn a finding into an assigned action. |
| 8 | Pejabat Pengarah | Tap the book on the director’s desk to read in English. |
| 9 | Kelab Santai | Rest on a sofa, play ping-pong or listen to a record. |
| 10 | Taman Bumbung | Visit the garden and tend a plant. |

## A meeting that leads to a decision

Open **Mesyuarat**, choose MR, RAR or both and select a topic. Choose the last 7 or 28 complete days. The office refreshes the underlying records before starting. Compare the proposed actions, look at the supporting figures, choose a teammate and save the decision. Reopen **Tugasan** to check progress, review the current evidence or download the minutes.

The six topics cover sales, stock, platform charges, listings, order value and record checks. A pack calculation can also start a stock meeting. The planner works from the component rows in the current snapshot. Any additional reservations you enter are assumptions for planning. There are no automatic purchases, stock adjustments, price edits or messages to marketplaces. An external change must still be made in the relevant business tool.

The office keeps currencies separate. The tracker wallet can also show estimated USD conversions. The tracker’s FX calculation and data source are described in the [main guide](../README.md#dashboard-fx).

## Reading

**Teroka → Rak buku saya** opens the same shelf as the book on level 8. Select a jacket to open its English edition. Use the page arrows, swipe horizontally or use the contents and search controls. On short screens, scroll inside the page. The ribbon saves a bookmark. The pencil adds a private note. Each chapter ends with three practical steps.

The public bundle includes the eight jacket illustrations, titles and reference links. The manuscripts are separately provisioned for their reader. Account holders can read only rows assigned to their own user ID. The app cannot write manuscripts. A new deployment from source alone does not include personal text. Keep private backups out of Git, static assets, logs and client environment variables.

## What travels with the account

The active office calls `office_read_brief` every 15 seconds, when the tab becomes active and on demand. The server returns its time and a change stamp. When the data has changed, it also sends current active stock, MR recipes, the last 60 days of applicable sales and expense data, and the user’s office saves. The RPC runs with the caller’s permissions. It excludes buyer notes and the book manuscripts. A meeting keeps a fixed snapshot until review.

A failed refresh or an old check marks the evidence stale. New meetings require a fresh reading. Pending changes wait in a per-user queue on this browser until the write succeeds. Confirm the cloud status before changing devices. Clearing site storage before a pending write reaches the server discards the local copy. For concurrent edits to the same saved slot, the last successful write wins.

| Scope | Examples |
| --- | --- |
| Signed-in account | Last floor and shift, character edits, favourites, progress, journal, meeting decisions, reading position, exercises and bookmarks |
| Device | Website appearance, office display preferences, volume, selected track and sound settings |
| Current session | Chat transcripts, active focus timer and current animation |

Switching into the office leaves the current tracker page mounted. When you return, the tracker refreshes. Typed stock counts stay in the current form. A change to that same tracked quantity requires review before the next save. Leaving the form or reloading the whole page can still discard an unsubmitted draft.

## Optional OpenAI chat

The ordinary Malay dialogue, reports, meetings and books work with no provider key.

1. Open **Tetapan pejabat → Sambungan AI** and copy your own account ID.
2. In the Vercel project’s Production environment, set `OFFICE_CHAT_USER_ID` to that ID and `OPENAI_API_KEY` to a server-side project secret. Keep the key out of browser storage, source control and the chat window. The names are listed in [the example environment file](../.env.example).
3. Redeploy, check the connection in the office, then explicitly select AI in a conversation. Removing the key and redeploying disables this option.

The server checks the signed-in user against the allowed ID and limits request sizes. Its burst guard applies to each running function instance. It does not impose a project-wide spending limit. The optional mode uses the Responses API with storage disabled for responses. It can send up to eight recent AI chat messages and an optional set of aggregate counts. Anything you type into those messages is part of that request. The server adds the fictional role and voice. It does not attach raw ledger rows, notebooks or private books. Paid provider calls require separate API access.

## Maintainer checks

Use Node.js 22.12 or newer. Run `npm ci` and `npm run check`. Use `npm run dev` to inspect the UI. Use Vercel for end-to-end checks that require server functions. Test business writes only with disposable accounts and synthetic inventory.

Apply the three office migrations in filename order. The first creates the account-scoped entries table and briefing RPC, the second creates the read-only library for the authenticated reader, and the third adds active set recipes to the snapshot. These migrations leave the existing sale, trade, purchase and adjustment procedures intact.

Before release, verify that unknown paths return 404, signed-out visitors see the login screen, a stale connection blocks new meetings, mixed currencies stay separate, pending notes survive a reload, and a stock change on another device prompts a review. Leave the existing URL and auth project in place when rolling back the frontend. A frontend rollback does not require deleting saved office entries or books.
