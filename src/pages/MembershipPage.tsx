import { MembershipScreen } from "../membership/membership-page";
import { SiteShell } from "./SiteShell";

export function MembershipPage() {
  return (
    <SiteShell bleed>
      <MembershipScreen />
    </SiteShell>
  );
}
