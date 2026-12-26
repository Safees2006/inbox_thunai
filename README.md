# Inbox Thunai

[தமிழில் முழு வழிகாட்டி](GUIDE_TA.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [MIT license](LICENSE)

A small, self-hosted Gmail organizer for people who want newsletters out of the way while keeping receipts, interviews and other important messages easy to find. Configure rules in a private Google Sheet. Each person runs their own copy on Google Apps Script. No separate server, API key or paid AI service is required.

**Status** — v0.1.0 starter. The local tests use fake Gmail and Sheets services. Test the real Google integration on a separate account before trusting it with your inbox. Scheduling and cleanup start disabled.

## Install on a computer

1. Sign in to the desired Google account. Open [a new Sheet](https://sheets.new/), set sharing to **Restricted** and keep yourself as the sole editor. Use one installation per mailbox. Reserve label names starting with `Thunai - ` for this project.
2. Open **Extensions → Apps Script** and replace the entire default `Code.gs` with this project's `Code.gs`.
3. In **Project Settings** turn on **Show "appsscript.json" manifest file in editor**. Return to **Editor**, replace `appsscript.json` with the included file and save. It enables the Advanced Gmail service. For a standard Cloud project, also enable Gmail API in the linked Cloud project.
4. Review the code and permissions. Select `setupThunai` and click **Run**. Check the account and authorize only if you understand the scopes. Reload the Sheet. No deployment or web app is needed.
5. Inspect the **Thunai Rules** tab. Choose **Inbox Thunai → 2 Preview**. Read **Thunai Report** for sample counts. Preview writes the report and a rules checksum only. It does not change Gmail or stop an existing schedule.
6. Choose **3 Start labels only**, confirm, then **Run active mode now**. Look at the new labels in Gmail. The recurring trigger requests a six-hour interval. It runs with the installing user's permissions. No need to keep the spreadsheet open.

## Rules

Edit plain text in rows **3–102**. Each active rule uses one value. Blank or `OFF` rows are ignored. Leave the last column empty unless the action is `LABEL`. Examples below are fictional where applicable. Setup includes several labeling examples and leaves custom sender rows off.

| Action | Match by | Value | Label |
| --- | --- | --- | --- |
| LABEL | DOMAIN | github.com | GitHub |
| LABEL | SUBJECT | invoice | Finance |
| LABEL | CATEGORY | PROMOTIONS | Promotions |
| KEEP | FROM | manager@example.com | |
| CLEAN_READ | FROM | offers@example.com | |

- `FROM` requires a full address. `DOMAIN` matches an exact domain or its subdomains. `SUBJECT` matches a case-insensitive substring of at least three characters. `CATEGORY` accepts PROMOTIONS, PERSONAL, SOCIAL, FORUMS or UPDATES.
- `LABEL` adds a custom label with the `Thunai - ` prefix. Multiple rules can match. Existing Gmail tabs, user labels and Inbox membership are preserved by classification. Old category labels remain after a rule is changed. Keep and Review are reserved group names.
- `KEEP` blocks cleanup. You can also add **Thunai - Keep** manually or star a message. The KEEP rule itself does not create a tag on the message.
- `CLEAN_READ` covers only read messages Gmail marks as Promotions from that exact address. `CLEAN_ALL` also includes unread promotions from that address. Only one cleanup rule per address is allowed. Avoid senders who also send important mail. A Promotions category rule alone can never authorize cleanup.

## Optional cleanup

1. Choose **Stop automation** before editing. Add a single `CLEAN_READ` sender. Preview again, run labels only and inspect **Thunai - Review** in Gmail. No timers start in labels-only mode.
2. To opt in, choose **4 Start labels + cleanup** and check the exact sender list before confirming. **Run active mode now** processes the first group. The waiting period starts when an eligible message enters the cleanup queue. Time in labels-only mode does not count.
3. Each queued message waits at least **seven full days**. To veto it, add **Thunai - Keep**. The script checks the message, rules and Review label before moving that individual message to Trash. It skips starred, important, non-Inbox, spam, sent, draft and already trashed mail, ambiguous sender addresses, missing subjects and several sensitive subject patterns. These checks are imperfect. Gmail categories and sender headers can be misleading.
4. **Stop automation** removes this script's schedule and clears waiting timers. Gmail labels remain. Starting a mode again resets timers. Changes to active rules detected at the next run pause the schedule. Preview and start again after editing.
5. **Stop + undo last Trash batch** attempts to return the last recorded batch still in Trash to Inbox with Keep. For earlier batches stop automation, open Gmail Trash, move messages to Inbox, and add Keep. Gmail generally purges Trash after 30 days. Emptying Trash earlier can make recovery impossible.

## Coverage and data

- The discovery query covers recent Inbox mail from the last 30 days. Preview inspects up to 40 messages. Active runs inspect the first page plus at most one rotating older page of 40. Due messages are checked separately and may have aged beyond the discovery window. This is not a complete historical mailbox scan.
- Up to 100 pending items, up to 10 Trash moves per run. A busy inbox, Apps Script quotas, expiring cursors or errors may delay or skip mail. Check **Thunai Report** after a run. It shows the latest counts, not message contents or a permanent audit history.
- The Gmail API retrieves message IDs, label IDs and the From and Subject headers. The script requests no bodies or attachments and does not send messages, call external AI or permanently delete mail. Rules and summary counts stay in the private sheet. The account's script properties hold state including waiting IDs, times, mode and the last undo batch. See [security notes](SECURITY.md) before granting access.

## Local development

With Node.js 20+ in this folder, run the following. No npm packages, Gmail login or secrets are necessary.

```sh
npm test
npm run demo
```

The demo advances a simulated clock and prints the effects on a read promotion, a receipt and an unread promotion, then runs Undo. The GitHub workflow runs local checks on pushes and pull requests. Use the [manual test plan](docs/PILOT.md) for the separate Google integration check.

## Official references

[Google Sheets bound scripts](https://developers.google.com/apps-script/guides/bound) · [Manifest](https://developers.google.com/apps-script/concepts/manifests) · [Advanced services](https://developers.google.com/apps-script/guides/services/advanced) · [Installable triggers](https://developers.google.com/apps-script/guides/triggers/installable) · [Gmail labels](https://developers.google.com/workspace/gmail/api/guides/labels) · [Trash and recovery](https://support.google.com/mail/answer/7401?hl=en)
