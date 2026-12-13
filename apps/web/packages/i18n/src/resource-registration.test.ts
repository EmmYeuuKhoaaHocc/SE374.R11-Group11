import { describe, expect, it } from "vitest";

import { i18n } from "./i18n";
import {
  defineResources,
  registerResources,
  type LocalizedResources,
} from "./resource-registration";

describe("feature resource registration", () => {
  it("registers and deep-merges both supported locales", () => {
    const resources = defineResources({
      "en-US": { features: { registrationTest: { title: "Registration test" } } },
      "vi-VN": { features: { registrationTest: { title: "Kiểm tra đăng ký" } } },
    });

    registerResources([{ source: "registration-test", resources }]);

    expect(i18n.t("features.registrationTest.title", { lng: "en-US" })).toBe(
      "Registration test",
    );
    expect(i18n.t("features.registrationTest.title", { lng: "vi-VN" })).toBe(
      "Kiểm tra đăng ký",
    );
    expect(i18n.t("common.navigation.home", { lng: "en-US" })).toBe("Home");
  });

  it("rejects mismatched locale key shapes", () => {
    const resources = {
      "en-US": { features: { mismatchTest: { title: "Title" } } },
      "vi-VN": { features: { mismatchTest: { description: "Mô tả" } } },
    } as unknown as LocalizedResources;

    expect(() => registerResources([{ source: "mismatch-test", resources }])).toThrow(
      /mismatched locale keys/,
    );
  });

  it("rejects duplicate leaf keys and feature-owned common copy", () => {
    const first = defineResources({
      "en-US": { features: { duplicateTest: { title: "First" } } },
      "vi-VN": { features: { duplicateTest: { title: "Một" } } },
    });
    const second = defineResources({
      "en-US": { features: { duplicateTest: { title: "Second" } } },
      "vi-VN": { features: { duplicateTest: { title: "Hai" } } },
    });

    expect(() =>
      registerResources([
        { source: "first", resources: first },
        { source: "second", resources: second },
      ]),
    ).toThrow(/Duplicate translation key/);

    const common = defineResources({
      "en-US": { common: { forbidden: "Forbidden" } },
      "vi-VN": { common: { forbidden: "Không được phép" } },
    });
    expect(() => registerResources([{ source: "feature-common", resources: common }])).toThrow(
      /cannot register common resources/,
    );
  });
});
