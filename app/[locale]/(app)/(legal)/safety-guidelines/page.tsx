import type { Metadata } from "next";

export const metadata: Metadata = { title: "Safety Guidelines — Chèri" };

export default function SafetyGuidelinesPage() {
  return (
    <>
      <p>
        Chèri companions are fictional AI characters. They aren&apos;t real people, and they can&apos;t
        replace professional advice or support.
      </p>
      <h2>Keep it respectful</h2>
      <ul>
        <li>Chèri is for adults only (18+).</li>
        <li>Don&apos;t create companions based on real people without their consent.</li>
        <li>Don&apos;t use Chèri to harass, threaten, or harm anyone.</li>
      </ul>
      <h2>Look after yourself</h2>
      <p>
        If you&apos;re in crisis or thinking about harming yourself, please contact your local emergency
        services or a crisis line right away.
      </p>
      <p className="text-sm text-text-6">
        This is placeholder safety text — replace with your real safety guidelines before launch.
      </p>
    </>
  );
}
