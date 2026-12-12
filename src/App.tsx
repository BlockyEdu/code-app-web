import { useEffect } from "react";
import { usePathname } from "./hooks/usePathname";
import { isAccountPath } from "./lib/account-route";
import {
  type EntitlementRequiredError,
  setEntitlementRequiredHandler,
  setUnauthorizedHandler,
} from "./lib/api";
import { useAuthStore } from "./lib/auth-store";
import { requireLoginOnEntry } from "./lib/deploy-profile";
import { shouldForceEntryLogin } from "./lib/guest-access";
import { t } from "./lib/i18n";
import { useLocaleStore } from "./lib/locale-store";
import { useMembershipStore } from "./lib/membership-store";
import { isAboutPath, isLaunchPath, isSamplePath, isWorkspacePath } from "./lib/navigate";
import { openMembership } from "./lib/site-links";
import { AboutPage } from "./pages/AboutPage";
import { AccountPage } from "./pages/AccountPage";
import { AuthCallbackPage } from "./pages/AuthCallbackPage";
import { HomePage } from "./pages/HomePage";
import { LaunchPage } from "./pages/LaunchPage";
import { LegalPrivacyPage, LegalTermsPage } from "./pages/LegalPages";
import { LoginPage } from "./pages/LoginPage";
import { MembershipPage } from "./pages/MembershipPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { SamplesPage } from "./pages/SamplesPage";
import { CreateWorkspace } from "./workspace/CreateWorkspace";

export default function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const openLoginPrompt = useAuthStore((s) => s.openLoginPrompt);
  const locale = useLocaleStore((s) => s.locale);
  const ensureTrialOnEntry = useMembershipStore((s) => s.ensureTrialOnEntry);
  const fetchMembership = useMembershipStore((s) => s.fetchMembership);
  const path = usePathname();
  const isAuthCallback = path === "/auth/callback";
  const isLogin = path === "/login";
  const isLegalTerms = path === "/legal/terms";
  const isLegalPrivacy = path === "/legal/privacy";
  const isLegalTrialDeletion = path === "/legal/trial-deletion";
  const isWorkspace = isWorkspacePath(path);
  const isSample = isSamplePath(path);
  const isMembership = path === "/membership";
  const isAccount = isAccountPath(path);
  const isLaunch = isLaunchPath(path);
  const isSamples = path === "/samples";
  const isProjects = path === "/projects";
  const isAbout = isAboutPath(path);
  const isCreateTrial = path === "/create";

  useEffect(() => {
    setUnauthorizedHandler(openLoginPrompt);
    setEntitlementRequiredHandler((err: EntitlementRequiredError) => {
      const go = window.confirm(t("membership.upgradeConfirm", { message: err.message }));
      if (go) openMembership();
    });
  }, [openLoginPrompt]);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!initialized || user) return;
    if (
      shouldForceEntryLogin({
        requireLogin: requireLoginOnEntry(),
        hasToken: false,
        path,
      })
    ) {
      openLoginPrompt();
    }
  }, [initialized, openLoginPrompt, path, user]);

  useEffect(() => {
    if (user) void ensureTrialOnEntry();
  }, [user, ensureTrialOnEntry]);

  useEffect(() => {
    if (!user || !locale) return;
    void fetchMembership();
  }, [user, locale, fetchMembership]);

  useEffect(() => {
    if (path !== "/legal/trial-deletion") return;
    window.history.replaceState({}, "", "/legal/terms#trial");
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, [path]);

  if (isAuthCallback) {
    return <AuthCallbackPage />;
  }

  if (isLogin) {
    return <LoginPage />;
  }
  if (isLegalTerms || isLegalTrialDeletion) {
    return <LegalTermsPage product="BlockyEdu 编程工作台" />;
  }
  if (isLegalPrivacy) {
    return <LegalPrivacyPage product="BlockyEdu 编程工作台" />;
  }

  if (isMembership) {
    return <MembershipPage />;
  }

  if (isAccount) {
    return <AccountPage />;
  }

  if (isLaunch) {
    return <LaunchPage />;
  }

  if (isWorkspace || isSample) {
    return <CreateWorkspace />;
  }

  if (isSamples) {
    return <SamplesPage />;
  }

  if (isProjects) {
    return <ProjectsPage />;
  }

  if (isAbout) {
    return <AboutPage />;
  }

  return <HomePage trial={isCreateTrial} />;
}
