import type { Metadata } from "next";
import Link from "next/link";
import { ContactUsButton } from "@/components/contact-us-button";

export const metadata: Metadata = {
  title: "Refund Policy | GhostPlay",
  description: "Refund and dispute policy for using GhostPlay.",
};

export default function RefundPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
      <article className="rounded-2xl border border-white/10 bg-black/20 p-5 sm:p-8">
        <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">Refund & Dispute Policy</h1>
        <p className="mt-3 text-sm text-muted-foreground">Effective Date: March 18, 2026</p>

        <p className="mt-6 text-sm leading-7 text-foreground/95 sm:text-base">
          This Refund & Dispute Policy (&quot;Policy&quot;) outlines how refunds, disputes, and transaction reversals are
          handled on <strong>GHOSTPLAY</strong>, operated by <strong>GHOSTLLC VENTURES</strong> (&quot;Ghost&quot;, &quot;we&quot;,
          &quot;us&quot;, or &quot;our&quot;).
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          By using the platform, you agree to this Policy.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">1. General Policy</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          All transactions on Ghost are final once completed.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost operates an automated protected checkout flow, and refunds are only issued under specific, limited conditions
          outlined below.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">2. Eligibility for Refunds</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          A refund may be issued only if all the following conditions are met:
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>The purchaser raises a dispute within the active transaction window.</li>
          <li>The publisher has provided invalid, misleading, or unusable delivery information.</li>
          <li>The purchaser has not materially altered the delivered item in a way that affects verification.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost reserves the right to deny refunds if sufficient evidence is not provided.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">3. Non-Refundable Situations</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Refunds will not be issued in the following cases:
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>The purchaser fails to act within the transaction timer.</li>
          <li>The purchaser accepts delivery and later changes their mind.</li>
          <li>The delivered item is later lost, banned, suspended, restricted, or changed by a third party after the transaction is completed.</li>
          <li>The purchaser provides incorrect claims or insufficient evidence.</li>
          <li>The transaction is completed automatically without dispute.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          All completed transactions are considered accepted and final.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">4. Automatic Fund Release</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Funds are released automatically when:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>The purchaser confirms the transaction.</li>
          <li>The transaction timer expires without dispute.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Once funds are released:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>The transaction is closed.</li>
          <li>No refunds will be issued under normal circumstances.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">5. Dispute Process</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">To initiate a dispute:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>The purchaser must raise the issue before the timer expires.</li>
          <li>
            Ghost may request screenshots, delivery proof, and communication logs.
          </li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost will review the evidence and make a determination.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Important:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>All decisions made by Ghost are final.</li>
          <li>Ghost is not obligated to resolve disputes lacking sufficient proof.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">6. Payment Reversals & Chargebacks</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Users agree not to initiate chargebacks or payment reversals outside the platform.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">If a chargeback is initiated:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Ghost reserves the right to suspend or terminate the user&apos;s account.</li>
          <li>Ghost may restrict access to funds.</li>
          <li>Ghost may provide transaction evidence to payment processors.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Fraudulent chargebacks may result in permanent account bans.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">7. Platform Fees</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Platform fees are non-refundable, except where required by law.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">8. Limitation of Responsibility</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost is not responsible for:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Third-party reversals or prior-access disputes.</li>
          <li>Game publisher actions (bans, suspensions).</li>
          <li>User negligence during the security window.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Users accept the risks associated with user-supplied digital item deliveries.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">9. Policy Updates</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost reserves the right to update this Policy at any time.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Continued use of the platform constitutes acceptance of any updates.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">10. Contact</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">For refund or dispute inquiries, contact:</p>
        <ContactUsButton className="mt-2 inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110" />

        <p className="mt-8 text-sm leading-7 text-foreground/95 sm:text-base">
          By using Ghost, you acknowledge and agree to this Refund & Dispute Policy.
        </p>

        <Link
          href="/"
          className="mt-8 inline-flex rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm text-foreground hover:bg-white/10"
        >
          Back to Home
        </Link>
      </article>
    </main>
  );
}
