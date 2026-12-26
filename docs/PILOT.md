# Google integration checklist

These are instructions for a future pilot. Local mock tests do not complete these checks. Use a separate test account and disposable mail. Keep the sheet restricted to its owner. Do not share a mailbox or credentials.

- [ ] Record version and date. Install both files. Check that the only requested permissions match SECURITY.md.
- [ ] Run setup. Confirm two new tabs and the Inbox Thunai menu appear. Confirm no trigger yet.
- [ ] With an example GitHub notice or invoice in Inbox, preview once. Confirm only counts appear in the report and no new Gmail labels exist.
- [ ] Start labels only and run now. Check the label in Gmail. Rerun and check for duplicates. Confirm one scheduled trigger exists and a later unattended run updates the report.
- [ ] Stop before editing. Choose one disposable sender whose read promotion Gmail already marks as Promotions. Never weaken the category guard to force a test.
- [ ] Add CLEAN_READ and run Preview, then labels only. Inspect Review. A starred example, an unread promotion and a payment receipt must be excluded from cleanup. Queue size must still be zero.
- [ ] Optional test account only. Activate cleanup, run now and note the queue count and UTC timestamp. Manually Keep one candidate. Confirm no move before seven full days. Check that only an eligible, unprotected message moves on a later run. If there is no eligible message, record this as untested.
- [ ] Use Stop + undo last Trash batch. Check Inbox, Keep and the trigger list. Check other messages in the same conversation remained intact.
- [ ] Share a sanitized result such as “labels-only works, one unexpected label on a fictional receipt”. Record what failed and what was skipped. No real email addresses, screenshots, IDs or secrets.
