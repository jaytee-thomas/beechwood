# Beacon server

Sends Beacon's texts, phone calls and emails with no Send button. It stores nothing.

**For private testing only.** One secret key opens it, and whoever holds the key can send texts on your bill.
Before customers use it, it needs accounts, limits for each person, and a way for contacts to agree to get texts.

## What you need

| What | Why | Cost (checked Dec 31, 2026) |
| --- | --- | --- |
| Paid Twilio account | Free trials can only send Twilio's own sample texts | You add a starting balance |
| Toll-free number | Alerts come from it | $2.15 a month |
| Toll-free verification | US texts are blocked until it is approved | Free |
| Each text | An alert is usually 2 or 3 parts | About 1.3 cents a part |
| Each phone call | Reads the alert out loud, twice | 1.4 cents a minute |
| Resend account (optional) | Sends the emails | See resend.com/pricing |

## Put it online

Run these in Terminal from this folder. Type each value only when Vercel asks for it. Never put one in a file or a chat.

```bash
npx vercel login
npx vercel link
openssl rand -hex 24                          # makes your secret key: save it in your password manager
npx vercel env add BEACON_KEY production      # paste that key
npx vercel env add TWILIO_ACCOUNT_SID production
npx vercel env add TWILIO_AUTH_TOKEN production
npx vercel env add TWILIO_FROM production     # your number, like +18885550100
npx vercel --prod
```

For emails, also add `RESEND_API_KEY` and `EMAIL_FROM`.

Then in Beacon: **Posts by itself > Beacon texting > Connect**. Type the web address Vercel gave you and your secret key.

In Twilio, set Geo Permissions to the United States only, and turn off auto-recharge, so a mistake can't run up a bill.

## Check the code

```bash
npm test
```
