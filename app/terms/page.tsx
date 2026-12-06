import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use & License Agreement · TallyBack",
  description: "Terms of Use, End User License notes, and service disclosures for TallyBack and TinkerYard on iOS, Android, and Web.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-ink">
      <div className="mb-8 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">TallyBack · TinkerYard</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">Terms of Use &amp; License</h1>
          <p className="mt-1 text-xs text-muted">Last updated: 5 December 2026</p>
        </div>
        <Link href="/tallyback" className="rounded-full border border-line bg-card px-4 py-2 text-xs font-semibold text-ink hover:bg-paper">
          Open App
        </Link>
      </div>

      <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">1. Acceptance &amp; License Scope</h2>
          <p className="text-muted">
            By accessing or using TallyBack or TinkerYard at{" "}
            <span className="font-medium text-ink">https://www.tinkeryard.dev</span> or through our mobile applications, you agree to be bound by these Terms of Use. When you download TallyBack from the Apple App Store, your use of the iOS app is also governed by Apple&apos;s{" "}
            <a
              href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-ink underline underline-offset-4"
            >
              Standard Licensed Application End User License Agreement (EULA)
            </a>
            , which applies in addition to these Terms.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">2. Ledger &amp; Calculation Tool Only</h2>
          <p className="text-muted">
            TallyBack is an expense-tracking and split-calculation utility. TinkerYard is not a bank, money transmitter, escrow service, or payment processor, does not hold or transfer funds, and is not a party to any financial settlements made externally between group members (such as PayNow, bank transfers, cash, or Wise).
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">3. Accuracy of Splits, FX Rates &amp; Receipts</h2>
          <p className="text-muted">
            Foreign exchange conversions, proportional tax and service-charge allocations, simplified debt suggestions, and optional receipt parsing are provided as assistive estimates. You and your group members are solely responsible for reviewing and verifying all amounts before recording expenses or settling balances.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">4. Offline Demo Mode &amp; Beta Access</h2>
          <p className="text-muted">
            You may explore TallyBack without an account using Offline Demo Mode (including the 5-Friend Bangkok Demo). Demo groups are stored locally on your device and automatically removed <strong className="text-ink">14 days</strong> after creation. Live cloud sync is currently invite-only; beta features, usage limits, or availability may change or be discontinued without prior notice.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">5. Accounts &amp; User Content</h2>
          <p className="text-muted">
            Live Sync uses passwordless authentication (6-digit email OTP or Passkey). You are responsible for maintaining access to your email account and for all group names, expense entries, comments, and receipt images you upload. You retain ownership of your content and confirm that you have permission to share any uploaded receipt media with your group members.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">6. Acceptable Use &amp; Intellectual Property</h2>
          <p className="text-muted">
            You agree not to misuse the service, attempt unauthorized access, scrape or overload APIs, upload unlawful or malicious content, or reverse-engineer or redistribute the software except as permitted by law. The TinkerYard and TallyBack names, interface designs, and codebase remain the property of TinkerYard.
          </p>
        </section>

        <section className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">7. Disclaimers, Liability &amp; Termination</h2>
          <p className="text-muted">
            TallyBack and TinkerYard are provided <strong className="text-ink">&ldquo;AS IS&rdquo;</strong> and <strong className="text-ink">&ldquo;AS AVAILABLE&rdquo;</strong> without warranties of any kind, express or implied, to the fullest extent permitted by law. To the maximum extent permitted by law, TinkerYard shall not be liable for any indirect, incidental, special, or consequential damages, or for disputes between group members. You may stop using the service or delete groups and expenses at any time, and you may request full account deletion as described in our{" "}
            <Link href="/privacy#deletion" className="font-semibold text-ink underline underline-offset-4">
              Privacy Policy
            </Link>
            .
          </p>
        </section>

        <section id="contact" className="rounded-2xl border border-line bg-card p-5 space-y-2 text-sm leading-relaxed">
          <h2 className="text-base font-bold">8. Changes &amp; Contact</h2>
          <p className="text-muted">
            We may update these Terms from time to time by updating the &ldquo;Last updated&rdquo; date above. For questions about these Terms or our{" "}
            <Link href="/privacy" className="font-semibold text-ink underline underline-offset-4">
              Privacy Policy &amp; Support
            </Link>
            , contact{" "}
            <a href="mailto:krishna.nellutla@gmail.com?subject=TallyBack%20Terms%20Inquiry" className="font-semibold text-ink underline underline-offset-4">
              krishna.nellutla@gmail.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
