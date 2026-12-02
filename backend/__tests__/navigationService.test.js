import { describe, expect, it, vi } from "vitest";
import { createNavigationService } from "../supabase/navigationService.js";

describe("createNavigationService", () => {
  it("builds a nested tree for admin navigation, including hidden items", async () => {
    const items = [
      { id: "root", label: "Root", parent_id: null },
      { id: "child", label: "Child", parent_id: "root" },
    ];
    const query = {
      select: vi.fn(),
      order: vi.fn(),
      eq: vi.fn(),
      then: (resolve, reject) =>
        Promise.resolve({ data: items, error: null }).then(resolve, reject),
    };
    query.select.mockReturnValue(query);
    query.order.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    const supabaseClient = {
      from: vi.fn().mockReturnValue(query),
    };
    const service = createNavigationService(supabaseClient);

    const tree = await service.getNavigationTree({ includeHidden: true });

    expect(tree).toEqual([
      {
        id: "root",
        label: "Root",
        parent_id: null,
        children: [
          {
            id: "child",
            label: "Child",
            parent_id: "root",
            children: [],
          },
        ],
      },
    ]);
    expect(supabaseClient.from).toHaveBeenCalledWith("navigation_items");
  });
});
