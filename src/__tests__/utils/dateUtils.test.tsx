import { describe, it, expect } from "vitest";
import {
  convertDDMMYYYYtoISO,
  formatDateMedium,
  formatDateMediumPadded,
  formatDateToDDMMM,
  formatDateWithWeekday,
  toISODateString,
} from "../../utils/dateUtils";

describe("dateUtils", () => {
  describe("formatDateToDDMMM", () => {
    it("formats date string correctly", () => {
      expect(formatDateToDDMMM("25/12/2023")).toBe("25 Dec");
      expect(formatDateToDDMMM("01/01/2024")).toBe("01 Jan");
      expect(formatDateToDDMMM("31/03/2024")).toBe("31 Mar");
    });

    it("handles single digit days and months", () => {
      expect(formatDateToDDMMM("1/1/2024")).toBe("01 Jan");
      expect(formatDateToDDMMM("9/8/2024")).toBe("09 Aug");
    });

    it("handles edge cases", () => {
      expect(formatDateToDDMMM("31/12/2023")).toBe("31 Dec");
      expect(formatDateToDDMMM("29/02/2024")).toBe("29 Feb"); // Leap year
    });
  });

  it("formats dates with medium and padded date styles", () => {
    const date = "2024-01-02T12:00:00.000Z";

    expect(formatDateMedium(date)).toBe("2 Jan 2024");
    expect(formatDateMediumPadded(date)).toBe("02 Jan 2024");
    expect(formatDateWithWeekday(date)).toBe("Tue, Jan 2");
  });

  it("converts Date objects and padded day/month values to ISO dates", () => {
    expect(toISODateString(new Date("2024-01-02T12:00:00.000Z"))).toBe(
      "2024-01-02",
    );
    expect(convertDDMMYYYYtoISO("2/1/2024")).toBe("2024-01-02");
    expect(convertDDMMYYYYtoISO("02/11/2024")).toBe("2024-11-02");
  });
});
