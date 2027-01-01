# Operations CRM — interactive prototype

## Run locally
1. Extract this ZIP.
2. Open `index.html` in Chrome, Edge, Firefox or Safari.
3. Use the Demo Role selector to preview Admin, Team Leader and Employee 1–6 views.

## Included
- Responsive dashboard and task register
- Ten operational CRM buckets from the supplied operations sheet
- Task allocation and TAT due dates
- Employee task submission for checker review
- Checker approve / approve-with-error / reject workflow
- Client index, team summary and CSV export
- Browser localStorage persistence

## Important limitations
This is a front-end prototype. Demo role switching is not authentication or security. Data is stored only in the current browser on the current device and is not shared between six employees. It has no server, database, encrypted document storage, audit-grade logs, or real notification service. Do not enter real client personal, financial or identity data.

## Production deployment checklist
Before live use, add secure sign-in and role-based authorization on the server, a shared PostgreSQL database, encrypted storage, immutable audit logs, backups, session controls, access review, and tested TAT/accuracy policies. Deploy to a company-approved hosting environment and configure HTTPS.
