import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { defaultFilters, TaskFilters, toSortParams } from "@/components/TaskFilters";

describe("TaskFilters", () => {
  it("hides the Reset button while the defaults are active", () => {
    render(<TaskFilters values={defaultFilters} onChange={() => {}} />);

    expect(screen.queryByRole("button", { name: "Reset filters" })).not.toBeInTheDocument();
  });

  it("shows Reset when a filter is active and restores the defaults when it is clicked", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TaskFilters values={{ ...defaultFilters, status: "InProgress" }} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Reset filters" }));

    expect(onChange).toHaveBeenCalledWith(defaultFilters);
  });

  it("reports a status change and keeps the other values", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TaskFilters values={defaultFilters} onChange={onChange} />);

    await user.selectOptions(screen.getByLabelText("Status"), "InProgress");

    expect(onChange).toHaveBeenCalledWith({ ...defaultFilters, status: "InProgress" });
  });

  it("reports priority and sort changes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TaskFilters values={defaultFilters} onChange={onChange} />);

    await user.selectOptions(screen.getByLabelText("Priority"), "High");
    expect(onChange).toHaveBeenLastCalledWith({ ...defaultFilters, priority: "High" });

    await user.selectOptions(screen.getByLabelText("Sort by"), "priority:desc");
    expect(onChange).toHaveBeenLastCalledWith({ ...defaultFilters, sort: "priority:desc" });
  });

  it("splits a sort choice into the two parameters the API expects", () => {
    expect(toSortParams("dueDate:asc")).toEqual({ sortBy: "dueDate", sortOrder: "asc" });
    expect(toSortParams("priority:desc")).toEqual({ sortBy: "priority", sortOrder: "desc" });
  });
});