import type { Metadata } from "next";

export const metadata: Metadata = { title: "Refund Policy — Chèri" };

export default function RefundPolicyPage() {
  return (
    <>
      <p>
        Chèri is currently free to use — there are no paid plans or purchases, so there is nothing to
        refund yet.
      </p>
      <p>
        If paid features are introduced, this page will explain how refunds work before any purchase is
        possible.
      </p>
      <p className="text-sm text-text-6">
        This is placeholder refund text — replace with your real refund policy before launch.
      </p>
    </>
  );
}
