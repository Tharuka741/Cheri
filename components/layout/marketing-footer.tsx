import { Link } from "@/lib/i18n/navigation";
import { Logo } from "@/components/ui/logo";
import { LanguageToggle } from "@/components/ui/language-toggle";

export function MarketingFooter() {
  return (
    <footer className="flex flex-col gap-6 border-t border-white/7 bg-footer px-6 py-11 md:flex-row md:items-center md:justify-between md:px-14">
      <div className="flex items-center gap-3">
        <Logo size={32} wordmarkClassName="text-lg" />
        <span className="ml-1 text-[13px] text-text-7">© 2026 · Colombo, Sri Lanka</span>
      </div>
      <div className="flex flex-wrap items-center gap-7 text-sm font-medium text-text-4">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <span>Help</span>
        <LanguageToggle />
      </div>
    </footer>
  );
}
