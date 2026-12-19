# G3 preview checklist

Built from the acceptance criteria at step 10. Items are added as tasks find things that only
a real device can check (SPEC section 9: WebKit in CI is close to Safari but not the same).

## Real device (owner, iPhone Safari)

- [ ] /plan, "Add to calendar" on a due date (T-014): the .ics file downloads. Expected on iPhone
  Safari: it opens in Files (or a share sheet), not straight in Calendar; opening it from Files
  offers "Add to Calendar". The event is all-day on the due date, with a reminder at 09:00 the day
  before (the phone's time). Note what happens.

## Share preview (PRD F10)

- [ ] Previews sit behind Vercel Authentication, so share validators cannot fetch them. Check
  share previews on production after G4 (see below).

## After release (G4)

- [ ] On the production URL, `og:image` and `og:url` on `/` use the production domain (not a
  preview host). If release promotes a preview deployment, confirm it was rebuilt for production.
- [ ] An Open Graph validator shows title, description, image and URL for `/`, `/case-study`
  and `/funnel`.
