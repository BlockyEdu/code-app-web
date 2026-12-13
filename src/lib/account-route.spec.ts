import { describe, expect, it } from "@rstest/core";
import {
  accountHref,
  isCodePanelEnabled,
  parseAccountPanel,
  parseAccountSettingsTab,
  safeAccountReturnPath,
} from "./account-route";

describe("account route (code)", () => {
  it("falls back to membership for edu-only panels", () => {
    expect(parseAccountPanel("courses")).toBe("membership");
    expect(parseAccountPanel("overview")).toBe("membership");
    expect(parseAccountPanel(null)).toBe("membership");
    expect(parseAccountPanel("settings")).toBe("settings");
    expect(parseAccountPanel("wallet")).toBe("wallet");
    expect(parseAccountPanel("messages")).toBe("messages");
  });

  it("enables the shared panels and keeps learning panels off", () => {
    expect(isCodePanelEnabled("membership")).toBe(true);
    expect(isCodePanelEnabled("settings")).toBe(true);
    expect(isCodePanelEnabled("wallet")).toBe(true);
    expect(isCodePanelEnabled("messages")).toBe(true);
    expect(isCodePanelEnabled("following")).toBe(true);
    expect(isCodePanelEnabled("invite")).toBe(true);
    expect(isCodePanelEnabled("notifications")).toBe(true);
    expect(isCodePanelEnabled("courses")).toBe(false);
  });

  it("drops edu-only settings tabs", () => {
    expect(parseAccountSettingsTab("speech")).toBe("profile");
    expect(parseAccountSettingsTab("security")).toBe("security");
  });

  it("only returns to workspace-style paths on this origin", () => {
    expect(safeAccountReturnPath("/workspace/abc")).toBe("/workspace/abc");
    expect(safeAccountReturnPath("/projects")).toBe("/projects");
    expect(safeAccountReturnPath("/courses/1")).toBe(null);
    expect(safeAccountReturnPath("//evil.example")).toBe(null);
    expect(safeAccountReturnPath("https://evil.example/workspace")).toBe(null);
  });

  it("builds /account links", () => {
    expect(accountHref("membership")).toBe("/account?panel=membership");
    expect(accountHref("settings", { tab: "speech" })).toBe("/account?panel=settings&tab=profile");
    expect(accountHref("membership", { from: "/workspace/1" })).toBe(
      "/account?panel=membership&from=%2Fworkspace%2F1",
    );
  });
});
