import { addProjectFontFamilies, collectDistinctFontFamilies, formatProjectFontsMessage } from "utilities/projectFonts";
import { describe, expect, it } from "vitest";

const PROJECT_FONTS = [ { id: "main", name: "Roboto" } ] as ProjectFontData[];

function createIdSequence() {
  let index = 0;
  return () => {
    index += 1;
    return `font${index}`;
  };
}

describe("collectDistinctFontFamilies", () => {
  it("keeps each family once, ignoring case and empty names", () => {
    expect(collectDistinctFontFamilies([ "Inter", "inter ", "", "Franxurter Totally" ])).toEqual([ "Inter", "Franxurter Totally" ]);
  });
});

describe("addProjectFontFamilies", () => {
  it("adds only families the project lacks", () => {
    const update = addProjectFontFamilies(PROJECT_FONTS, [ "Franxurter Totally", "roboto" ], createIdSequence());
    expect(update.fontFamilies).toEqual([ { id: "main", name: "Roboto" }, { id: "font1", name: "Franxurter Totally" } ]);
    expect(update.addedFamilies).toEqual([ "Franxurter Totally" ]);
    expect(update.existingFamilies).toEqual([ "roboto" ]);
  });

  it("does not treat a longer family name as the same font", () => {
    const update = addProjectFontFamilies(PROJECT_FONTS, [ "Roboto Mono" ], createIdSequence());
    expect(update.addedFamilies).toEqual([ "Roboto Mono" ]);
  });
});

describe("formatProjectFontsMessage", () => {
  it("names added and existing fonts", () => {
    const update = addProjectFontFamilies(PROJECT_FONTS, [ "Inter", "Roboto" ], createIdSequence());
    expect(formatProjectFontsMessage(update)).toBe("Added to project fonts: Inter. Already in project fonts: Roboto");
  });

  it("explains an empty selection", () => {
    const update = addProjectFontFamilies(PROJECT_FONTS, [], createIdSequence());
    expect(formatProjectFontsMessage(update)).toBe("No text with a font selected");
  });
});
