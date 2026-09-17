"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { Profile } from "@/types/database";
import { Avatar } from "@/components/ui/avatar";
import { useSession } from "@/lib/auth/use-session";
import { initialOf } from "@/lib/utils";

export function UserMenu({ profile }: { profile: Profile }) {
  const t = useTranslations("nav");
  const tCommon = useTranslations("common");
  const { signOut } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  function handleSignOut() {
    setOpen(false);
    signOut();
    router.push("/login");
  }

  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} className="block">
        <Avatar initial={initialOf(profile.email)} size={38} ring />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-[calc(100%+10px)] z-20 w-64 origin-top-right animate-scale-in rounded-menu border border-white/12 bg-[rgba(32,20,38,0.94)] p-2 shadow-modal backdrop-blur-2xl">
            <div className="truncate px-4 py-2.5 text-sm text-text-4">{profile.email}</div>
            <div className="my-1 h-px bg-white/8" />
            <Link
              href="/you/settings"
              onClick={() => setOpen(false)}
              className="block rounded-[14px] px-4 py-2.5 text-left text-[15px] font-medium text-[#E8DFEC] hover:bg-white/8"
            >
              {t("settings")}
            </Link>
            <Link
              href="/you"
              onClick={() => setOpen(false)}
              className="block rounded-[14px] px-4 py-2.5 text-left text-[15px] font-medium text-[#E8DFEC] hover:bg-white/8"
            >
              {t("you")}
            </Link>
            <div className="my-1 h-px bg-white/8" />
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full rounded-[14px] px-4 py-2.5 text-left text-[15px] font-semibold text-[#FF6B6B] hover:bg-white/8"
            >
              {tCommon("signOut")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
