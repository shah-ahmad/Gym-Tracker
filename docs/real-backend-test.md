# Real backend test (Person 3, Step 15)

**Date:** 2026-12-03
**Frontend:** branch `Front_End_Person3`
**Backend:** branch `feature/tracking-backend` (the only branch with the water and weight endpoints), run with `uvicorn app.main:app --port 8000` and the normal `backend/.env`
**Database:** local PostgreSQL (`gymtracker_team`), not SQLite
**Browser:** Chrome, driven through the real UI (forms and buttons, no API shortcuts)
**Test account:** `p3.realtest.20261203@example.com` (first name "P3", last name "Tester")

## What was checked

Every change was made in the UI, then the page was **refreshed** and the value was read back from the screen.

| # | Action | Checked after a page refresh | Result |
|---|--------|------------------------------|--------|
| 1 | Register with the form | "Account created" message on Login | ✅ |
| 2 | Log in with the form | Dashboard greets "Your activity, P3" | ✅ |
| 3 | Create workout "Real test: Push day" (today, 50 min): Bench Press 4×8 @ 60 kg, Overhead Press 3×10 @ 35 kg | Listed as Planned, 50 min, 2 exercises | ✅ |
| 4 | Open its detail page | Both exercises with sets, reps, weight and volume | ✅ |
| 5 | Edit: Bench Press sets 4 → 5 | Detail shows 5 sets (2,400 kg) | ✅ |
| 6 | Mark complete with 52 min | Detail shows Completed, 52 min; it appears in Workout history | ✅ |
| 7 | Water: +250 ml quick add, 400 ml custom amount | Today 650 ml, 2 entries | ✅ |
| 8 | Weight: 72.5 kg for today | Latest weight 72.5 kg | ✅ |
| 9 | Dashboard | Today's workout, water 650 ml, weight 72.5 kg, recent workouts | ✅ |
| 10 | Log out, log back in | Token removed on logout; all data still shown after login | ✅ |
| 11 | **Restart the backend process**, clear the browser, log in again | Water, weight, workout and every exercise value read back from PostgreSQL | ✅ |

22 of 22 checks passed, with no browser errors.

## Not stored on the server yet

- **Daily water goal:** saved in the browser (per account), so it resets on another browser or device. The backend needs an endpoint for it (see the README, "Backend endpoints still needed").
