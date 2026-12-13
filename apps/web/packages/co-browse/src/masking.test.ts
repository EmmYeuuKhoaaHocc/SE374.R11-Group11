import { describe, expect, it } from "vitest";

import { REPLAY_STYLE_RULES } from "./fit";
import { DEFAULT_EXCLUDED_PATHS, MASK, MASK_ALL_TEXT_SELECTOR, isExcludedPath, maskNodeText, maskText } from "./masking";

describe("maskText", () => {
  it.each([
    ["NRIC", "My NRIC is S1234567A today", "My NRIC is *** today"],
    ["a lower case NRIC", "f7654321k", "***"],
    ["an e-mail", "Write to pat.tan@example.com please", "Write to *** please"],
    ["a phone number", "Call 9123 4567 now", "Call *** now"],
    ["a phone number with the country code", "+65 6123 4567", "***"],
    ["a postal code", "Singapore 123456", "Singapore ***"],
    ["a card number", "Card 4111 1111 1111 1111 on file", "Card *** on file"],
    ["a bank account", "Account 123-456-789-0", "Account ***"],
  ])("masks %s", (_name, input, expected) => {
    expect(maskText(input)).toBe(expected);
  });

  it("masks several values in one text", () => {
    expect(maskText("S1234567A / pat@x.com / 91234567")).toBe(`${MASK} / ${MASK} / ${MASK}`);
  });

  it("leaves ordinary text and short numbers alone", () => {
    const text = "Balance $120.50 for Term 3, class 4B, 2026";
    expect(maskText(text)).toBe(text);
  });

  it("returns empty text unchanged", () => {
    expect(maskText("")).toBe("");
  });
});

describe("maskNodeText", () => {
  function element(html: string, selector: string): Element {
    const host = document.createElement("div");
    host.innerHTML = html;
    return host.querySelector(selector)!;
  }

  it("masks everything inside a data-sensitive element, including its children", () => {
    const inner = element('<div data-sensitive><p><span>Income $3,200 per month</span></p></div>', "span");

    expect(maskNodeText("Income $3,200 per month", inner)).toBe("****** ****** *** *****");
  });

  it("masks everything inside a data-phi medical element", () => {
    const inner = element('<div data-phi><p><span>Tumor volume 42.5cm3</span></p></div>', "span");

    expect(maskNodeText("Tumor volume 42.5cm3", inner)).toBe("***** ****** *******");
  });

  it("masks only what looks sensitive elsewhere", () => {
    const span = element("<p><span>Mobile +6591234567, postal 550418</span></p>", "span");

    expect(maskNodeText("Mobile +6591234567, postal 550418", span)).toBe(`Mobile ${MASK}, postal ${MASK}`);
    expect(maskNodeText("Balance $120.50", span)).toBe("Balance $120.50");
  });

  it("copes with text that has no parent element", () => {
    expect(maskNodeText("S1234567A", null)).toBe(MASK);
  });

  it("is applied to every element, because rrweb only calls it for selected nodes", () => {
    expect(MASK_ALL_TEXT_SELECTOR).toBe("*");
  });
});

describe("isExcludedPath", () => {
  it.each(["/payment", "/payment/result", "/checkout", "/login", "/login/singpass", "/singpass/callback", "/Payment/Review"])(
    "excludes %s",
    (path) => expect(isExcludedPath(path)).toBe(true),
  );

  it.each(["/", "/profile", "/education-accounts", "/payments-history", "/fas-applications"])("keeps %s", (path) =>
    expect(isExcludedPath(path)).toBe(false),
  );

  it("takes the list from configuration", () => {
    expect(isExcludedPath("/secret/page", ["/secret"])).toBe(true);
    expect(isExcludedPath("/payment", ["/secret"])).toBe(false);
  });

  it("covers payment and sign-in by default", () => {
    expect(DEFAULT_EXCLUDED_PATHS).toEqual(expect.arrayContaining(["/payment", "/login", "/singpass"]));
  });
});

describe("REPLAY_STYLE_RULES", () => {
  it("forces the live-share banner to sticky positioning in replayed sessions", () => {
    expect(REPLAY_STYLE_RULES).toContain('[data-testid="live-share-banner"] { position: sticky !important; }');
  });
});
