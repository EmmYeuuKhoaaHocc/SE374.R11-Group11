import { beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_LANGUAGE, i18n, setLanguage } from "./i18n";
import { createUiLocalizationConfig } from "./ui-localization";

const translate = (key: string, options?: Record<string, unknown>) => i18n.t(key, options);

describe("UI localization adapter", () => {
  beforeEach(async () => {
    await setLanguage(DEFAULT_LANGUAGE);
  });

  it("maps the application English resources to shared UI messages", () => {
    const config = createUiLocalizationConfig(translate, "en-US");

    expect(config.messages?.spinner?.loading).toBe("Loading");
    expect(config.messages?.pagination?.page?.(4)).toBe("Go to page 4");
    expect(config.messages?.dataTable?.total?.(12)).toBe("12 total");
  });

  it("maps the application Vietnamese resources without a second i18n engine", async () => {
    await setLanguage("vi-VN");
    const config = createUiLocalizationConfig(translate, "vi-VN");

    expect(config.messages?.spinner?.loading).toBe("Đang tải");
    expect(config.messages?.pagination?.navigation).toBe("Phân trang");
    expect(config.messages?.dialog?.close).toBe("Đóng");
  });
});
