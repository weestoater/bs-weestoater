import { beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RouteMap } from "../../../components/strava/RouteMap";

const leafletMocks = vi.hoisted(() => {
  class MockPolyline {}
  class MockMarker {}

  const mapInstance = {
    setView: vi.fn(),
    eachLayer: vi.fn((callback: (layer: object) => void) => {
      callback(new MockPolyline());
      callback(new MockMarker());
      callback({});
    }),
    removeLayer: vi.fn(),
    fitBounds: vi.fn(),
    remove: vi.fn(),
  };
  mapInstance.setView.mockReturnValue(mapInstance);

  const routePolyline = Object.assign(new MockPolyline(), {
    addTo: vi.fn(),
    getBounds: vi.fn(() => "route-bounds"),
  });
  routePolyline.addTo.mockReturnValue(routePolyline);

  const startMarker = Object.assign(new MockMarker(), {
    bindPopup: vi.fn(),
    addTo: vi.fn(),
  });
  startMarker.bindPopup.mockReturnValue(startMarker);
  startMarker.addTo.mockReturnValue(startMarker);

  const finishMarker = Object.assign(new MockMarker(), {
    bindPopup: vi.fn(),
    addTo: vi.fn(),
  });
  finishMarker.bindPopup.mockReturnValue(finishMarker);
  finishMarker.addTo.mockReturnValue(finishMarker);

  const markers = [startMarker, finishMarker];
  const leaflet = {
    Icon: {
      Default: {
        prototype: { _getIconUrl: vi.fn() },
        mergeOptions: vi.fn(),
      },
    },
    map: vi.fn(() => mapInstance),
    tileLayer: vi.fn(() => ({ addTo: vi.fn() })),
    polyline: vi.fn(() => routePolyline),
    marker: vi.fn(() => markers.shift()),
    Polyline: MockPolyline,
    Marker: MockMarker,
  };

  return {
    leaflet,
    mapInstance,
    markers,
    routePolyline,
    startMarker,
    finishMarker,
  };
});

vi.mock("leaflet", () => ({ default: leafletMocks.leaflet }));
vi.mock("leaflet/dist/leaflet.css", () => ({}));

describe("RouteMap", () => {
  beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    leafletMocks.markers.splice(
      0,
      leafletMocks.markers.length,
      leafletMocks.startMarker,
      leafletMocks.finishMarker,
    );
  });

  it("shows a title-aware message when route coordinates are missing", () => {
    render(<RouteMap title="Morning Ride" />);

    expect(screen.getByText("No GPS data available for Morning Ride")).toBeInTheDocument();
    expect(leafletMocks.leaflet.map).not.toHaveBeenCalled();
  });

  it("shows a generic message for an empty coordinate list", () => {
    render(<RouteMap coordinates={[]} />);

    expect(screen.getByText("No GPS data available")).toBeInTheDocument();
  });

  it("draws the route, places endpoints, and removes the map on unmount", () => {
    const coordinates = [
      { lat: 55.86, lng: -4.25 },
      { lat: 55.87, lng: -4.24 },
    ];
    const { container, unmount } = render(
      <RouteMap coordinates={coordinates} height="475px" />,
    );
    const mapElement = container.querySelector(".border");

    expect(mapElement).toHaveStyle({ height: "475px", width: "100%" });
    expect(leafletMocks.leaflet.map).toHaveBeenCalledWith(mapElement);
    expect(leafletMocks.mapInstance.setView).toHaveBeenCalledWith(
      [55.86, -4.25],
      13,
    );
    expect(leafletMocks.mapInstance.removeLayer).toHaveBeenCalledTimes(2);
    expect(leafletMocks.leaflet.polyline).toHaveBeenCalledWith(
      [
        [55.86, -4.25],
        [55.87, -4.24],
      ],
      { color: "#fc4c02", weight: 4, opacity: 0.8 },
    );
    expect(leafletMocks.startMarker.bindPopup).toHaveBeenCalledWith("<b>Start</b>");
    expect(leafletMocks.finishMarker.bindPopup).toHaveBeenCalledWith("<b>Finish</b>");
    expect(leafletMocks.mapInstance.fitBounds).toHaveBeenCalledWith(
      "route-bounds",
      { padding: [20, 20] },
    );

    unmount();
    expect(leafletMocks.mapInstance.remove).toHaveBeenCalledOnce();
  });
});
