import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Prose } from "@/components/marketing/blocks";

export const metadata: Metadata = { title: "Terms of service", description: "The terms for using DreamPulse." };

export default function Terms() {
  return (
    <>
      <PageIntro eyebrow="Legal · Last updated 1 December 2026" title="Terms of service" />
      <Prose>
        <p>These terms apply to companies that subscribe to DreamPulse and to the people they invite. The order form or agreement you sign with us takes precedence where it differs.</p>
        <h2>Using DreamPulse fairly</h2>
        <ul>
          <li>Tell employees that DreamPulse is used, and what it collects, before tracking starts. DreamPulse asks each employee to accept a tracking notice once, before anything is recorded.</li>
          <li>Use it only for working time. Do not use it to monitor people outside their work window, or to collect anything the product is designed not to collect.</li>
          <li>Do not make automatic disciplinary decisions from activity data. DreamPulse shows interaction as a signal for a human to review, not a score.</li>
          <li>Follow the employment, privacy and works council rules that apply to you. Where consultation is required, complete it first.</li>
        </ul>
        <h2>Accounts and security</h2>
        <p>Admins are responsible for who they invite and for keeping credentials safe. Two-step verification can be required for all admins. Tell us promptly about any suspected unauthorised access.</p>
        <h2>Policies and captures</h2>
        <p>Capture policies that turn on screenshots or reduce privacy protections are reviewed by DreamPulse before they take effect. We may decline a policy that does not meet these terms.</p>
        <h2>Fees</h2>
        <p>Plans are billed per active seat per month as shown on <Link href="/pricing">Pricing</Link> or in your order form. Fees are exclusive of taxes.</p>
        <h2>Suspension and ending</h2>
        <p>We may suspend a company for unpaid fees or a serious breach of these terms, with notice where possible. While suspended, nobody in the company can sign in and desktop apps stop recording. When an account ends, you can export your data for 30 days; then we delete it.</p>
        <h2>Liability</h2>
        <p>DreamPulse is provided with reasonable skill and care. To the extent the law allows, our total liability in any year is limited to the fees paid in that year, and neither party is liable for indirect losses.</p>
        <h2>Changes</h2>
        <p>We will give at least 30 days’ notice of material changes to these terms.</p>
      </Prose>
    </>
  );
}
