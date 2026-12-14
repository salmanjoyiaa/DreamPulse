import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro, Prose } from "@/components/marketing/blocks";

export const metadata: Metadata = { title: "Privacy policy", description: "How DreamPulse handles personal data." };

export default function PrivacyPolicy() {
  return (
    <>
      <PageIntro eyebrow="Legal · Last updated 1 December 2026" title="Privacy policy" />
      <Prose>
        <p>DreamPulse is a workforce time-tracking service. Companies (our customers) use it to record working time of their employees. This policy explains what we process, why, and the choices people have. For employee data, the company that runs DreamPulse is the controller and we act as its processor under a data processing agreement.</p>
        <h2>What we process</h2>
        <ul>
          <li><strong>Account data:</strong> name, username, work email if given, role, department and shift.</li>
          <li><strong>Time data:</strong> clock-in and clock-out times, breaks, projects, corrections and leave.</li>
          <li><strong>Activity data</strong>, only if the company’s approved policy turns it on: input activity per minute (yes or no, never the content), application names and website domains.</li>
          <li><strong>Screen captures</strong>, only if the company’s approved policy turns them on. Deleted after the company’s retention period, at most seven days.</li>
          <li><strong>Device data:</strong> computer name, operating system and app version.</li>
          <li><strong>Security logs:</strong> sign-in events, audit records of sensitive actions, and hashed IP addresses for rate limiting.</li>
          <li><strong>Demo requests:</strong> name, email, company, team size and message you send us.</li>
        </ul>
        <p>The full list of what is and is not collected by the desktop app is on <Link href="/what-we-collect">What we collect</Link>.</p>
        <h2>Why</h2>
        <p>To provide the service the company contracted: attendance, project time, leave and approvals; to keep the service secure; and to answer demo requests. We do not sell personal data, use it for advertising, or train models on it.</p>
        <h2>Retention</h2>
        <ul>
          <li>Screen captures: the company’s setting, seven days at most.</li>
          <li>Time and attendance records: for the life of the company’s account, then deleted within 30 days of closure unless the law requires longer.</li>
          <li>Audit records: kept for the life of the account so that changes stay accountable.</li>
          <li>Demo requests: 12 months.</li>
        </ul>
        <h2>Your rights</h2>
        <p>Employees can see their own time, activity and captures in DreamPulse, request deletion of a capture, and request an export or deletion of their data from the Privacy page in the app. Requests go to the company, which decides as controller, and to us for review. You may also contact your company directly or your data protection authority.</p>
        <h2>Where data is stored</h2>
        <p>In the region chosen for the company: EU (Frankfurt), US East or Asia Pacific (Singapore). Sub-processors include our database and storage provider and our hosting provider. Transfers outside the region use standard contractual clauses.</p>
        <h2>Contact</h2>
        <p>Use the <Link href="/demo">contact form</Link>. If you are an employee, your company’s admin is usually the fastest route.</p>
      </Prose>
    </>
  );
}
