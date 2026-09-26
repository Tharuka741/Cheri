import { AppShell } from "@/components/layout/app-shell";
import { SessionProvider } from "@/lib/auth/session-provider";
import { CompanionsProvider } from "@/lib/chat/companions-provider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  // Both providers wrap AppShell from the OUTSIDE, not from inside its own
  // render — AppShell calls useSession()/useUnreadWatcher() directly in its
  // own function body before returning JSX, so a provider that only wrapped
  // its return value couldn't be consumed by those hooks.
  return (
    <SessionProvider>
      <CompanionsProvider>
        <AppShell>{children}</AppShell>
      </CompanionsProvider>
    </SessionProvider>
  );
}
