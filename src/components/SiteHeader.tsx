import { PlusOutlined, UserOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import { usePathname } from "../hooks/usePathname";
import { useAuthStore } from "../lib/auth-store";
import { appBrandTitle } from "../lib/deploy-profile";
import { t } from "../lib/i18n";
import { useLocaleStore } from "../lib/locale-store";
import { isProjectsPath, isSamplesListPath, navigate } from "../lib/navigate";
import { coursePlatformUrl, openMembership } from "../lib/site-links";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { LogoMark } from "./Logo";
import styles from "./SiteHeader.module.scss";
import { UserAvatarMenu } from "./UserAvatarMenu";

interface SiteHeaderProps {
  onNewProject: () => void;
}

export function SiteHeader({ onNewProject }: SiteHeaderProps) {
  const path = usePathname();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const openLoginPrompt = useAuthStore((s) => s.openLoginPrompt);
  useLocaleStore((s) => s.locale);

  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <button type="button" className={styles.brand} onClick={() => navigate("/")}>
          <LogoMark size={28} />
          <span>{appBrandTitle()}</span>
        </button>
        <nav className={styles.nav} aria-label={t("site.navSamples")}>
          <button
            type="button"
            className={`${styles.navBtn} ${isSamplesListPath(path) ? styles.navBtnActive : ""}`}
            onClick={() => navigate("/samples")}
          >
            {t("site.navSamples")}
          </button>
          <button
            type="button"
            className={`${styles.navBtn} ${isProjectsPath(path) ? styles.navBtnActive : ""}`}
            onClick={() => navigate("/projects")}
          >
            {t("site.navProjects")}
          </button>
          <a className={styles.navBtn} href={coursePlatformUrl()} target="_blank" rel="noreferrer">
            {t("site.navCourses")}
          </a>
          <button
            type="button"
            className={`${styles.navBtn} ${path === "/membership" ? styles.navBtnActive : ""}`}
            onClick={() => openMembership()}
          >
            {t("site.navMembership")}
          </button>
        </nav>
        <div className={styles.actions}>
          <Button type="primary" icon={<PlusOutlined />} onClick={onNewProject}>
            {t("site.newProject")}
          </Button>
          <LocaleSwitcher light />
          <span className={styles.divider} aria-hidden />
          {user ? (
            <UserAvatarMenu user={user} light onLogout={logout} logoutLabel={t("hub.logout")} />
          ) : (
            <Tooltip title={t("site.signIn")} placement="bottom">
              <button
                type="button"
                className={styles.iconBtn}
                onClick={openLoginPrompt}
                aria-label={t("site.signIn")}
              >
                <UserOutlined />
              </button>
            </Tooltip>
          )}
        </div>
      </div>
    </header>
  );
}
