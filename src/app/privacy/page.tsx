import type { Metadata } from "next";

import LegalShell from "@/components/LegalShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Cabin View Media collects, uses, and safeguards information from advertisers and website visitors.",
  robots: { index: true, follow: true },
};

export default function PrivacyPolicy() {
  return (
    <LegalShell title="Privacy Policy" updated="August 2026">
      <p>
        Cabin View Media (&ldquo;we&rdquo;, &ldquo;our&rdquo;, or
        &ldquo;us&rdquo;) is committed to protecting your privacy. This policy
        explains how we collect, use, disclose, and safeguard your information
        when you visit cabinview.media or use our DOOH (Digital Out-of-Home) ad
        network services.
      </p>

      <h2>1. Information we collect</h2>
      <p>
        We collect personal information that you provide voluntarily — when you
        request information about our products and services, submit an enquiry
        through the site, or otherwise contact us. In practice this means names,
        business email addresses, company names, and phone numbers.
      </p>
      <p>
        <strong>Our screens do not identify passengers.</strong> The displays
        installed in vehicles have no camera and no microphone. Playback
        reporting is aggregate and vehicle-level: which creative played, when,
        and on which route. Nothing about an individual rider is recorded.
      </p>

      <h2>2. How we use your information</h2>
      <p>We use the information collected via our website in order to:</p>
      <ul>
        <li>Respond to enquiries and share available inventory.</li>
        <li>Send administrative information relating to your account.</li>
        <li>Fulfil and manage campaign bookings and insertion orders.</li>
        <li>Report on delivery and performance for campaigns you have run.</li>
      </ul>

      <h2>3. Sharing and disclosure</h2>
      <p>
        We do not sell personal information. We share it only with service
        providers who process it on our behalf — payment processors, email and
        scheduling tools, and our hosting provider — and only to the extent
        needed to run the service. We may also disclose information where
        required by law.
      </p>

      <h2>4. Data security</h2>
      <p>
        We use appropriate technical and organisational measures designed to
        protect the personal information we process. No transmission over the
        internet can be guaranteed to be completely secure, and we cannot
        warrant that it is.
      </p>

      <h2>5. Your rights</h2>
      <p>
        You may request access to, correction of, or deletion of the personal
        information we hold about you, and you may ask us to stop sending you
        commercial email at any time. Write to{" "}
        <a href="mailto:contact@cabinview.media">contact@cabinview.media</a> and
        we will respond within thirty days.
      </p>
    </LegalShell>
  );
}
