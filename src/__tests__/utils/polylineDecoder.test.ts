import { describe, expect, it } from "vitest";
import {
  decodePolyline,
  extractPolylineFromContent,
  getSamplePolyline,
} from "../../utils/polylineDecoder";

describe("polylineDecoder", () => {
  it("decodes signed coordinate deltas", () => {
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
  });

  it("returns no coordinates for an empty polyline", () => {
    expect(decodePolyline("")).toEqual([]);
  });

  it("extracts polylines from attributes and JSON content", () => {
    expect(extractPolylineFromContent('<div data-polyline="encoded"></div>')).toBe(
      "encoded",
    );
    expect(extractPolylineFromContent('{"polyline" : "encoded"}')).toBe(
      "encoded",
    );
  });

  it("returns null when content has no polyline", () => {
    expect(extractPolylineFromContent(undefined)).toBeNull();
    expect(extractPolylineFromContent("")).toBeNull();
    expect(extractPolylineFromContent("<p>no route</p>")).toBeNull();
  });

  it("provides an encoded sample route", () => {
    const sample = getSamplePolyline();

    expect(sample.length).toBeGreaterThan(0);
    expect(decodePolyline(sample).length).toBeGreaterThan(1);
  });
});
