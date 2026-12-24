# CritterCare

CritterCare helps animal owners keep feeding schedules, logs, tanks, and care tasks in one place. Users can add animals, track feedings, and see when each animal was last fed. Tanks can contain any number of animals. Owners can also create vacation-care links for selected animals, lasting up to 90 days; helpers can log feedings and complete eligible tasks without an account.

The tasks page supports care reminders with an optional due date and notes. Tasks can repeat, belong to a tank or an animal, and be assigned to someone or rotated between everyone in the household. Completing a repeating task creates the next one.

Feeding and completion timestamps are stored as UTC instants and shown in the viewer's local time. Task due dates are calendar dates and won't shift across time zones.

Tick "Set up an NFC sticker" when adding an animal, or use its Edit page later, to get a URL that opens a preselected feeding form on iPhone and Android. Write the URL to a sticker as an NDEF URL record using an NFC-writing app. The phone's OS opens the link; the PWA itself does not read NFC tags, and the feeding is only logged after the form is submitted.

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

PocketBase calls the web app every hour, and the app notifies devices whose chosen reminder hour it is. Each person can mute animals or whole tanks on the Household page; tasks assigned to them still come through. Browsers require HTTPS, except on localhost.

## Deploying PocketBase to PocketHost

Install the [PocketHost CLI](https://pockethost.io/docs/cli), then run `pockethost link https://<instance>.pockethost.io` **inside this folder**. Linked from anywhere else, it uploads that folder instead.

1. Back up the instance in its PocketBase admin (Settings > Backups) and download the zip.
2. Add `APP_URL` (the deployed web app) and `PUSH_SECRET` under Secrets in the PocketHost dashboard.
3. Check that the dry run lists `pb_hooks` and `pb_migrations`, then deploy. A deploy removes instance files that aren't in this project.

   ```sh
   pockethost deploy --dry-run --no-node-modules -e package.json
   pockethost deploy --restart --no-node-modules -e package.json
   ```

4. Add a webhook in the dashboard with the schedule `0 * * * *` and the endpoint `/api/animal-log/reminders/run?token=<PUSH_SECRET>`. PocketHost puts idle instances to sleep, so `cronAdd` can't be relied on there.
5. Deploy the web app straight after. It needs the new collections, and the old version can't add animals once they exist.

PocketHost runs hooks on a different JavaScript engine, where `runInTransaction` in a hook freezes the server once requests overlap. Use `atomically` and `run` from `pb_hooks/lib/care.js` instead. To test on that engine locally, start `pockethost serve` in place of `pocketbase serve`.

## Features to come

- Real progress
- Not really a feature, but bug fixes :)
