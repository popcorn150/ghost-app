import type { Metadata } from "next";
import Link from "next/link";
import { ContactUsButton } from "@/components/contact-us-button";

export const metadata: Metadata = {
  title: "Privacy Policy | GhostPlay",
  description: "Privacy Policy for using GhostPlay.",
};

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
      <article className="rounded-2xl border border-white/10 bg-black/20 p-5 sm:p-8">
        <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">Privacy Policy</h1>
        <p className="mt-3 text-sm text-muted-foreground">Effective Date: March 18, 2026</p>

        <p className="mt-6 text-sm leading-7 text-foreground/95 sm:text-base">
          This Privacy Policy explains how <strong>GHOSTLLC VENTURES</strong> (&quot;Ghost&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;)
          collects, uses, and protects your information when you use <strong>GHOSTPLAY</strong> (the &quot;Platform&quot;).
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          By using the Platform, you agree to the collection and use of information in accordance with this policy.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">1. Information We Collect</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">We collect the following types of information:</p>

        <h3 className="mt-4 text-base font-semibold text-foreground">a. Information You Provide</h3>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Name or username.</li>
          <li>Email address.</li>
          <li>Delivery information submitted for listings.</li>
          <li>Messages exchanged within transactions.</li>
        </ul>

        <h3 className="mt-4 text-base font-semibold text-foreground">b. Transaction Information</h3>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Payment details (processed via third-party providers).</li>
          <li>Transaction history.</li>
          <li>Listing details.</li>
        </ul>

        <h3 className="mt-4 text-base font-semibold text-foreground">c. Technical Data</h3>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>IP address.</li>
          <li>Browser type.</li>
          <li>Device information.</li>
          <li>Usage data (pages visited, actions taken).</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">2. How We Use Your Information</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">We use your information to:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Operate and maintain the platform.</li>
          <li>Facilitate transactions between users.</li>
          <li>Enable protected delivery access and timed transaction flows.</li>
          <li>Communicate with users regarding transactions or support.</li>
          <li>Prevent fraud and abuse.</li>
          <li>Improve platform performance and user experience.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">3. Payments</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Payments on Ghost are processed through third-party payment providers selected by Ghost from time to time.
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Ghost does not store full payment card details.</li>
          <li>Payment processing is subject to the provider&apos;s own privacy policies.</li>
          <li>We may store limited transaction references for record-keeping.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">4. Delivery Information & Sensitive Data</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost may store sensitive delivery information submitted by users for the purpose of enabling transactions.
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Delivery information is stored securely and access is restricted.</li>
          <li>Delivery information is only revealed according to the applicable transaction state.</li>
          <li>Users are responsible for securing any delivered item after access.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost does not guarantee the long-term availability or security of user-delivered digital items.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">5. Information Sharing</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">We do not sell your personal information.</p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">We may share information:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>With service providers (e.g., payment processors).</li>
          <li>When required by law or legal process.</li>
          <li>To enforce our Terms of Service.</li>
          <li>To prevent fraud or security threats.</li>
        </ul>

        <h2 className="mt-8 text-lg font-semibold text-foreground">6. Data Retention</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">We retain your information only as long as necessary to:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Provide our services.</li>
          <li>Comply with legal obligations.</li>
          <li>Resolve disputes.</li>
          <li>Enforce agreements.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          We may retain certain data even after account deletion where required.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">7. Data Security</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          We implement reasonable security measures to protect your data.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">However:</p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>No system is completely secure.</li>
          <li>You use the platform at your own risk.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Users are responsible for maintaining the security of their own accounts.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">8. Your Rights</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Depending on your location, you may have the right to:
        </p>
        <ul className="mt-2 list-disc space-y-2 pl-6 text-sm leading-7 text-foreground/95 sm:text-base">
          <li>Access your personal data.</li>
          <li>Request correction or deletion.</li>
          <li>Object to certain processing activities.</li>
        </ul>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          To make a request, contact us using the details below.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">9. Third-Party Services</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost may contain links or integrations with third-party services.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          We are not responsible for the privacy practices of those services.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">10. Children&apos;s Privacy</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Ghost is not intended for individuals under the age of <strong>18</strong>.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          We do not knowingly collect data from minors.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">11. Policy Updates</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          We may update this Privacy Policy from time to time.
        </p>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">
          Changes will be posted on this page with an updated effective date.
        </p>

        <h2 className="mt-8 text-lg font-semibold text-foreground">12. Contact</h2>
        <p className="mt-3 text-sm leading-7 text-foreground/95 sm:text-base">For privacy-related questions, contact:</p>
        <ContactUsButton className="mt-2 inline-flex rounded-xl bg-primary px-4 py-2 text-xs font-medium text-primary-foreground hover:brightness-110" />

        <p className="mt-8 text-sm leading-7 text-foreground/95 sm:text-base">
          By using Ghost, you acknowledge that you have read and understood this Privacy Policy.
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
