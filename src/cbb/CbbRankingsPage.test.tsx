import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "./__fixtures__/cbb.json";
import { CbbRankingsPage } from "./CbbRankingsPage";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
const okJson = (data: unknown) => ({ ok: true, status: 200, json: () => Promise.resolve(data) });

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(okJson(fixture));
});

describe("CbbRankingsPage", () => {
  // Must run first: loadCbbSnapshot caches a success for the page's life, but clears a failure.
  it("shows ErrorState when the fetch rejects", async () => {
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    render(<CbbRankingsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("offline");
  });

  it("shows the top five teams, the caption and the Show all button", async () => {
    render(<CbbRankingsPage />);
    expect(await screen.findByText("Duke")).toBeInTheDocument();
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(6); // header + five
    expect(within(rows[5]).getByText("Tennessee")).toBeInTheDocument();
    expect(screen.queryByText("Alabama")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show all 32 teams" })).toBeInTheDocument();
    expect(screen.getByText("Opponent-adjusted points per 100 possessions, fitted through 2026-12-10.")).toBeInTheDocument();
  });

  it("renders Net with a sign", async () => {
    render(<CbbRankingsPage />);
    expect(await screen.findByText("+30.0")).toBeInTheDocument();
    expect(screen.getByText("+26.4")).toBeInTheDocument();
  });

  it("lists all 32 teams in rank order in the full view", async () => {
    render(<CbbRankingsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Show all 32 teams" }));
    const dialog = screen.getByRole("dialog", { name: "All teams" });
    const rows = within(within(dialog).getByRole("table")).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(32);
    expect(rows.map((r) => within(r).getAllByRole("cell")[0].textContent))
      .toEqual(Array.from({ length: 32 }, (_, i) => String(i + 1)));
    expect(within(rows[0]).getByText("Duke")).toBeInTheDocument();
    expect(within(rows[31]).getByText("Mount St. Mary's")).toBeInTheDocument();
    expect(within(dialog).getByText("+24.6")).toBeInTheDocument(); // rank 7
  });

  it("Find team filters the full view by a case-insensitive substring", async () => {
    render(<CbbRankingsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Show all 32 teams" }));
    const dialog = screen.getByRole("dialog", { name: "All teams" });
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Find team" }), { target: { value: "duke" } });
    const rows = within(within(dialog).getByRole("table")).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(1);
    expect(within(rows[0]).getByText("Duke")).toBeInTheDocument();
  });
});

describe("CbbRankingsPage team page", () => {
  it("opens a team's page from its name", async () => {
    render(<CbbRankingsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Duke" }));
    expect(screen.getByRole("dialog", { name: "Duke" })).toHaveTextContent("Next games");
  });

  it("puts each team's logo beside its name", async () => {
    const { container } = render(<CbbRankingsPage />);
    await screen.findByRole("button", { name: "Duke" }); // the logo is decorative: the button keeps the team's name
    expect(container.querySelector('img[alt="Duke logo"]')).not.toBeNull();
  });
});
