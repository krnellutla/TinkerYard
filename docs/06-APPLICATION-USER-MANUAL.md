# 06 — User Manual

How to use Tinkeryard: signing in, Review Scout, inviting friends and, for admins, managing who can get in.

Looking for TallyBack (checking and splitting bills)? It has its own site now: [tallyback.tinkeryard.dev](https://tallyback.tinkeryard.dev). Old TallyBack links on tinkeryard.dev take you there.

---

## Signing in

Tinkeryard is invite-only: your email has to be on the list (an admin adds you, or a friend invites you).

1. Open [tinkeryard.dev/reviewscout](https://tinkeryard.dev/reviewscout), or follow the link in your invite email (it fills in your address).
2. Type your email and choose **Email me a code**. Enter the 6-digit code from the email. It works for 10 minutes; you can also choose **Email me a link instead**.
3. After signing in, you're offered a **passkey**: your face, fingerprint or device PIN. Add one, and next time on this device you just confirm it; there's no email step.

On a new device, sign in with an email code again, then add a passkey for that device too. Your passkeys are listed in the account menu (top right), where you can remove old ones.

You stay signed in for 30 days. **Sign out** is in the account menu.

---

## Review Scout

Deciding on a product? Review Scout reads what YouTube reviewers said and gives you one summary, with every point linked to the moment in the video where it was said.

1. Go to **Review Scout** and type the product, e.g. *Pixel 11 Pro camera vs iPhone 18*.
2. Choose how many **videos to read** (2–8; 5 by default). Tick **Also read top viewer comments** for a wider view; it's slower.
3. Choose **Find reviews**. You'll see which videos were read, and which were skipped and why (for example, no English transcript).
4. The summary follows: a verdict (buy, skip, or "depends on…"), where reviewers agree, where they disagree, deal-breakers, and the videos used. Every claim links to the channel and timestamp, so you can check it.
5. Ask **follow-up questions** in the box underneath ("How's the battery for gaming?") and choose **Ask**. Answers come from the same videos.

Things to know:

- It only uses what's in those videos. If they don't cover something, it says so instead of guessing.
- Your **past searches** are listed on the Review Scout page. Opening one shows the videos and the conversation again.
- If YouTube is limiting downloads, or the summariser is busy, wait a minute and try again.

---

## Inviting friends

Once you've added a passkey, the account menu shows **Invite friends**.

- Type a friend's email and send. They get an email with a link that fills in their address on the sign-in screen.
- Members have 3 invites; an invite you take back before your friend joins is returned to you. Admins have no limit.
- Your friend can use the same apps you can.

---

## Install it on your phone

Tinkeryard can sit on your home screen like an app:

- **iPhone (Safari):** Share → **Add to Home Screen**.
- **Android (Chrome):** **Install Tinkeryard** on the home page (`/home`), or the browser menu's install option.

The home page also shows the iPhone steps when you open it in Safari.

It opens full-screen on a home page with your apps. On phones, a tab bar at the bottom switches between them.

---

## For admins: who can get in

Admins see **Admin dashboard** in the account menu (`/admin`).

- **Add someone:** their email, a role (**Admin**: everything, including this dashboard; **Member**: only the apps you tick) and the apps they can use. They aren't emailed: tell them to open tinkeryard.dev and sign in with that address, or invite them from the account menu instead.
- **Edit role & apps**; **Suspend** (signs them out everywhere at once, and blocks sign-in) or **Reactivate**; and **Remove** (for people added in the dashboard).
- People in `ADMIN_EMAILS` are marked as locked: they can only change in the server settings, so the owner can never be locked out. You also can't demote, suspend or remove yourself, or leave the site with no admin.
- The **Change log** shows who changed what, and **Feedback** collects notes people send (mark each one **Done**, or **Reopen** it).
