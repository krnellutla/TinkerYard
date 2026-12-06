import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy & Support · TallyBack",
  description: "Privacy Policy, Data Safety disclosures, and account deletion details for TallyBack on iOS, Android, and Web.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-ink">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">TallyBack · TinkerYard</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Privacy Policy &amp; Support</h1>
          <p className="mt-1 text-xs text-muted">Last updated: 29 November 2026</p>
        </div>
        <Link href="/tallyback" className="rounded-full border border-line bg-card px-4 py-2 text-xs font-semibold text-ink hover:bg-paper">
          Open App
        </Link>
      </div>

      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">1. Data We Collect</h2>
          <p className="text-muted">
            TallyBack is an invite-only bill-splitting and receipt auditing tool. When you sign in or use Live Sync mode, we store only what is required to run your groups:
          </p>
          <ul className="list-disc space-y-1.5 pl-5 text-muted">
            <li><strong className="text-ink">Account Identifier:</strong> Your email address and optional WebAuthn passkey metadata for passwordless authentication (6-digit email OTP or Passkey).</li>
            <li><strong className="text-ink">Group &amp; Expense Ledger:</strong> Group names, member display names, expenses, settlement transfers, currency conversions, and group comments you create.</li>
            <li><strong className="text-ink">Receipt Media (Optional):</strong> Receipt images attached to expenses are served exclusively to verified current members of that group and are never publicly indexed.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">2. Offline Demo Mode &amp; 14-Day Auto-Removal</h2>
          <p className="text-muted">
            You can preview TallyBack on iOS, Android, and Web using sample trip data (such as the 5-friend Bangkok Demo) without creating an account. Demo groups stored offline remain strictly on your device in local storage, and all seeded demo groups are automatically removed <strong className="text-ink">14 days</strong> after creation on both web and mobile.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">3. No Ad Tracking or Data Selling</h2>
          <p className="text-muted">
            TallyBack contains zero third-party advertising SDKs, zero cross-app tracking, and never sells or rents personal data to third parties. Authentication sessions on iOS and Android are encrypted using Apple Keychain / Android Keystore (<code className="rounded bg-paper px-1.5 py-0.5 text-xs">expo-secure-store</code>).
          </p>
        </section>

        <section id="deletion" className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">4. Account &amp; Data Deletion</h2>
          <p className="text-muted">
            You may leave any group, delete any expense or receipt, or delete an entire group directly inside the app under <strong className="text-ink">Group Settings</strong>. To request permanent deletion of your account email, passkeys, and associated records, contact us using the support email below from your registered address — requests are completed within 7 days.
          </p>
        </section>

        <section id="support" className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">5. Support &amp; Contact</h2>
          <p className="text-muted">
            For Apple App Store / Google Play inquiries, account access requests, or bug reports, contact the TinkerYard maintainer at{" "}
            <a href="mailto:krishna.nellutla@gmail.com?subject=TallyBack%20Mobile%20Support" className="font-semibold text-ink underline underline-offset-4">
              krishna.nellutla@gmail.com
            </a>
            . See also our{" "}
            <Link href="/terms" className="font-semibold text-ink underline underline-offset-4">
              Terms of Use &amp; License Agreement
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
