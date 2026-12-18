import { beforeEach, describe, expect, it } from "vitest";

import {
  DEFAULT_LANGUAGE,
  getCurrentLanguage,
  i18n,
  resolveLanguage,
  setLanguage,
} from "./i18n";

describe("@neuroscan/i18n", () => {
  beforeEach(async () => {
    await setLanguage(DEFAULT_LANGUAGE);
  });

  it("resolves supported language variants with an English fallback", () => {
    expect(resolveLanguage("vi")).toBe("vi-VN");
    expect(resolveLanguage("en-US")).toBe("en-US");
    expect(resolveLanguage("fr-FR")).toBe(DEFAULT_LANGUAGE);
  });

  it("changes the current language and exposes translated resources", async () => {
    await setLanguage("vi-VN");

    expect(getCurrentLanguage()).toBe("vi-VN");
    expect(i18n.t("common.navigation.home")).toBe("Trang chủ");
  });

});
