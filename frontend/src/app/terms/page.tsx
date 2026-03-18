import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Service | GhostPlay",
  description: "Terms of Service for using GhostPlay.",
};

export default function TermsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
      <article className="rounded-2xl border border-white/10 bg-black/20 p-5 sm:p-8">
        <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">Terms of Service</h1>
        <p className="mt-3 text-sm text-muted-foreground">Effective Date: March 18, 2026</p>

        <p className="mt-6 text-sm leading-7 text-foreground/95 sm:text-base">
          Welcome to <strong>GHOSTPLAY</strong>, a platform operated by <strong>GHOSTLLC VENTURES</strong>
          (&quotGhost&quot, &quotwe&quot, &quotus&quot, or &quotour&quot).
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          These Terms of Service (&quotTerms&quot) govern your access to and use of the Ghost platform, including all
          services, features, and transactions facilitated through our website.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          By accessing or using Ghost, you agree to be bound by these Terms.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">1. Eligibility</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">You must be at least 18 years old to use Ghost.</p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">By using the platform, you confirm that:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>You are legally capable of entering into binding agreements.</li>
          <li>All information you provide is accurate and truthful.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">2. Platform Role</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost is a technology platform that facilitates transactions between users.
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Ghost is not a buyer or seller.</li>
          <li>Ghost does not own or control listed accounts.</li>
          <li>Ghost does not guarantee the quality, safety, or legitimacy of any account.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          All transactions occur directly between users, subject to the automated systems defined on the platform.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">3. User Responsibilities</h2>
        <h3 className="mt-4 text-base font-semibold text-foreground">Sellers must:</h3>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Provide accurate and complete account credentials.</li>
          <li>Ensure accounts are transferable and accessible.</li>
          <li>Refrain from reclaiming or recovering accounts after sale.</li>
        </ul>
        <h3 className="mt-4 text-base font-semibold text-foreground">Buyers must:</h3>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Secure purchased accounts within the provided time window.</li>
          <li>Verify account details immediately after credential access.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Failure to act within required timeframes may result in loss of rights to dispute.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">4. Transaction Flow & Escrow</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost uses an automated escrow system:</p>
        <ol className="mt-2 list-decimal space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Buyer makes payment.</li>
          <li>Credentials are revealed automatically.</li>
          <li>A security timer begins.</li>
          <li>Buyer must secure the account within this period.</li>
        </ol>
        <h3 className="mt-4 text-base font-semibold text-foreground">Fund Release:</h3>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Funds are released when buyer confirms the transaction.</li>
          <li>Funds are released when the timer expires without dispute.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          All releases are automatic and final, except in limited dispute cases (see Section 6).
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">5. Platform Fees</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost charges a platform fee on transactions.</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Fees may be deducted during withdrawal or transaction completion.</li>
          <li>Fees are non-refundable, except where required by law.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost reserves the right to modify fees at any time.</p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">6. Disputes & Intervention</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost operates primarily on automated enforcement, not manual arbitration.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Limited disputes may be raised when:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>A seller provides invalid or misleading credentials.</li>
          <li>A transaction is clearly fraudulent.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Important:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Buyers must raise disputes within the active transaction window.</li>
          <li>Ghost may request evidence from both parties.</li>
          <li>Decisions made by Ghost are final.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost is not obligated to resolve all disputes and may decline intervention where evidence is insufficient.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">7. Prohibited Activities</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Users agree not to:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Use Ghost for illegal, fraudulent, or deceptive purposes.</li>
          <li>Attempt to bypass platform systems (including off-platform transactions).</li>
          <li>Harass, threaten, or manipulate other users.</li>
          <li>Exploit platform mechanics unfairly.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">8. Account Origin Disclaimer</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost does not verify the origin of accounts listed on the platform.</p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">By using Ghost:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Buyers accept all risks associated with account ownership history.</li>
          <li>Sellers are solely responsible for the legitimacy of listed accounts.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost shall not be held liable for:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Recovered accounts.</li>
          <li>Banned or restricted accounts.</li>
          <li>Prior ownership disputes.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">9. Limitation of Liability</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">To the fullest extent permitted by law:</p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost shall not be liable for:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Loss of accounts after transfer.</li>
          <li>User misconduct or fraud.</li>
          <li>Indirect, incidental, or consequential damages.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">All services are provided &quotas is&quot without warranties of any kind.</p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">10. Termination</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Ghost reserves the right to:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Suspend or terminate accounts at any time.</li>
          <li>Remove listings or restrict access without prior notice.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">Especially in cases involving:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Fraud.</li>
          <li>Abuse of platform systems.</li>
          <li>Violation of these Terms.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">11. Modifications</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">We may update these Terms at any time.</p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Continued use of the platform after changes constitutes acceptance of the updated Terms.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">12. Governing Law</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          These Terms are governed by the laws of the Federal Republic of Nigeria.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">13. Contact</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">For inquiries or support, contact:</p>
        <a href="mailto:support@ghostplay.store" className="mt-2 inline-flex text-sm text-cyan-300 hover:underline">
          support@ghostplay.store
        </a>

        <p className="mt-8 text-sm leading-7 text-foreground/95 sm:text-base">
          By using Ghost, you acknowledge that you understand and agree to these Terms.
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
