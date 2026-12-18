# Create a PRD

Interview the owner, at most 5 questions per message. For each question, offer a sensible default. Cover:
- Problem, users, roles, success measure
- Must-have features, later features, out of scope
- Content, design, languages, devices
- Integrations, payments, notifications
- Data collected, privacy, security
- Budget, deadline, hosting, maintenance, final approver

Add questions for the industry:

| Industry | Also ask about |
|---|---|
| E-commerce | Catalog, stock, tax, shipping, returns, refunds, cash on delivery |
| Bookings | Slots, double booking, cancellation, no-shows, time zone |
| Health | Patient data, consent, access log, emergencies |
| Finance | KYC, audit trail, reconciliation, fraud, licences |
| Education | Children's data, parental consent, progress, certificates |
| Food | Menu, delivery area, order states, allergens |
| SaaS | Tenants, plans, billing, roles, data export |
| Marketplace | Seller checks, commission, payouts, disputes |
| Other | Research what is usual in that industry and say where it came from |

Check current laws and store rules in official sources. Name the source and date. If you cannot check, mark it `[VERIFY]`. Suggest a lawyer for legal decisions.

Write `docs/PRD.md`: version, problem, success measure, users, features, out of scope, quality needs, data and privacy, integrations, assumptions, open questions. Give every feature an ID (F1, F2) and testable criteria in Given / When / Then form.
