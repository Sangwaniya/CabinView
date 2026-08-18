import type { Metadata } from "next";

import LegalShell from "@/components/LegalShell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The terms governing use of the Cabin View Media website and in-cabin DOOH advertising network.",
  robots: { index: true, follow: true },
};

export default function TermsOfService() {
  return (
    <LegalShell title="Terms of Service" updated="August 2026">
      <p>
        Welcome to Cabin View Media. These Terms of Service
        (&ldquo;Terms&rdquo;) govern your use of our website and of our DOOH ad
        network. By accessing or using either, you agree to be bound by them.
      </p>

      <h2>1. Use of services</h2>
      <p>
        Our services are intended for business advertising purposes. You agree to
        use the platform solely for lawful advertising and in compliance with all
        applicable local, state, and international regulations, including those
        governing advertising standards in the markets where your campaign runs.
      </p>

      <h2>2. Content guidelines</h2>
      <p>
        All creative submitted to the network is subject to review and approval.
        We may reject any content that is misleading, offensive, unlawful, or in
        violation of third-party rights. You retain ownership of everything you
        submit and grant us a licence to display it across the fleet for the
        duration of the booked campaign.
      </p>
      <p>
        Because our screens sit inside vehicles with a captive audience, we hold
        creative to a stricter standard than roadside inventory: no strobing or
        rapid-flash sequences, and audio is off by default on every unit.
      </p>

      <h2>3. Payments and billing</h2>
      <p>
        Campaigns are billed at the agreed rate — hourly, daily, or monthly.
        Invoices are payable on receipt unless a separate insertion order
        specifies otherwise. Cancellations made after a campaign has begun are
        billed for delivery up to the cancellation date.
      </p>

      <h2>4. Delivery and availability</h2>
      <p>
        We report delivered impressions from playback logs. Fleet availability
        varies with driver activity, weather, and vehicle servicing, so booked
        inventory is a target rather than a guarantee. Where a campaign
        under-delivers against a committed volume, we make up the shortfall with
        additional playtime or issue a pro-rata credit.
      </p>

      <h2>5. Limitation of liability</h2>
      <p>
        Cabin View Media is not liable for indirect, incidental, special,
        consequential, or punitive damages arising from your use of, or inability
        to use, the service. Nothing in these Terms limits liability that cannot
        be limited under applicable law.
      </p>

      <h2>6. Changes to these Terms</h2>
      <p>
        We may update these Terms from time to time. Material changes will be
        notified to active advertisers by email. For support or questions, write
        to <a href="mailto:contact@cabinview.media">contact@cabinview.media</a>.
      </p>

      <h2>7. Attributions</h2>
      <p>
        <a
          href="https://sketchfab.com/3d-models/low-poly-autorickshaw-aka-tuktuk-c7c87455ad014b3f9fc8c9fb2d164a61"
          target="_blank"
          rel="noopener noreferrer"
        >
          &ldquo;Low Poly Autorickshaw aka TukTuk&rdquo;
        </a>{" "}
        by{" "}
        <a
          href="https://sketchfab.com/Nirmal.Justin"
          target="_blank"
          rel="noopener noreferrer"
        >
          Nirmal.Justin
        </a>
        , licensed{" "}
        <a
          href="http://creativecommons.org/licenses/by/4.0/"
          target="_blank"
          rel="noopener noreferrer"
        >
          CC BY 4.0
        </a>
        . Modified: ad display added, night re-tint.
      </p>
    </LegalShell>
  );
}
