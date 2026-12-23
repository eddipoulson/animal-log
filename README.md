# CritterCare

CritterCare helps animal owners keep feeding schedules, logs, tanks, and care tasks in one place. Users can add animal groups, track feedings, and see when each group was last fed. Tanks can contain multiple animal groups, with a quantity for each group. Owners can also create seven-day vacation-care links for selected groups; helpers can log feedings and complete eligible tasks without an account.

The tasks page supports care reminders with an optional due date and notes. Tasks can repeat, belong to a tank or an animal, and be assigned to someone or rotated between everyone in the household. Completing a repeating task creates the next one.

Feeding and completion timestamps are stored as UTC instants and shown in the viewer's local time. Task due dates are calendar dates and won't shift across time zones.

Animal profiles provide NFC sticker URLs that open a preselected feeding form on iPhone and Android. Write the URL to a sticker as an NDEF URL record using an NFC-writing app. The phone's OS opens the link; the PWA itself does not read NFC tags, and the feeding is only logged after the form is submitted.

## Households

Animals, tanks, tasks and food stock belong to a household. Everyone starts with their own, and owners can invite people from the Household page:

- **Owner:** everything, including managing people
- **Member:** everything except managing people
- **Feeder:** logs feedings and readings and completes tasks

PocketBase's access rules and `pb_hooks` enforce the roles. Deploy the app, `pb_migrations` and `pb_hooks` together, and back up `pb_data` first: restarting PocketBase applies the migration.

## Daily reminders

Push reminders are off until they're configured. `npx web-push generate-vapid-keys` prints the two `VAPID_*_KEY` values. `PUSH_SECRET` is a separate long random password you make up. `.env.example` describes each one.

| Where      | Variables                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------- |
| Web app    | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (a `mailto:` address), `PUSH_SECRET` |
| PocketBase | `APP_URL` (the web app's address, reachable from PocketBase), `PUSH_SECRET` (the same value)  |

PocketBase calls the web app every hour, and the app notifies devices whose chosen reminder hour it is. Browsers require HTTPS, except on localhost.

## Features to come

- Real progress
- Not really a feature, but bug fixes :)
