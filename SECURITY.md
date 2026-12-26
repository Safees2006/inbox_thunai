# Security and privacy

This is a personal, single-user Apps Script bound to a private Google Sheet. Review the two runtime files before installation. Never grant another person edit access to a live sheet. An editor can modify code that later runs under the trigger creator's account. Publish only the clean source repository. Never publish a copy of your configured sheet, Gmail headers, message IDs, addresses, tokens or screenshots containing private data.

## Permissions

| Google scope | Purpose |
| --- | --- |
| `spreadsheets.currentonly` | Read the private rules and update the current spreadsheet. |
| `gmail.modify` | Inspect headers and labels, create labels, modify messages, trash or restore a message. The grant also allows composing and sending email even though this code does neither. It cannot bypass Trash for immediate permanent deletion. |
| `script.scriptapp` | Create and remove this user's scheduled automation. |

Read the [official scope descriptions](https://developers.google.com/workspace/gmail/api/auth/scopes). The runtime uses built-in Google services. There is no remote server, telemetry, external model or third-party data export. Your Google account and Google infrastructure hold your mail, script, labels and settings. If a permission request looks unfamiliar, stop and inspect it before continuing.

## Limits

Rules use From and Subject metadata. A matching address is not proof of the sender's identity. Checks may miss sensitive mail in any language. Keep cleanup off for mailboxes with retention requirements. A concurrent message change between the final API read and the Trash call remains possible. Recovery requires that the message still exists. The last-batch record is bounded and can be replaced by later runs.

## Disable and remove

Choose **Stop automation** and confirm the schedule is OFF. In Apps Script → Triggers check that `scheduledThunai` is gone. If the menu is broken, remove that trigger in the editor directly. Check Gmail Trash before discarding the project. Remove unwanted labels carefully, delete your private project and sheet if desired, and revoke the script's permissions in your Google Account. Removing the trigger does not restore mail.

## Reporting an issue

Use the repository's private vulnerability reporting feature if enabled or a maintainer's published private contact. If neither is available, request a private contact without describing the vulnerability publicly. Reproduce with fictional messages only. Do not attach real headers, message IDs, credentials, or unredacted execution logs.
