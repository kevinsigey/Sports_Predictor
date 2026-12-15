import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "./__fixtures__/cbb.json";
import projected from "./__fixtures__/projected.json";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
const okJson = (data: unknown) => ({ ok: true, status: 200, json: () => Promise.resolve(data) });
const withBracket = { ...fixture, tournament: { ...fixture.tournament, projected } };

async function renderPage(data: unknown = withBracket) {
  vi.resetModules(); // the snapshot is cached for the page's life
  fetchMock.mockResolvedValue(okJson(data));
  const { CbbBracketPage } = await import("./CbbBracketPage");
  return render(<CbbBracketPage />);
}

beforeEach(() => fetchMock.mockReset());

describe("CbbBracketPage", () => {
  it("opens on the East region: opening round, then four rounds, picks marked", async () => {
    await renderPage();
    const region = await screen.findByRole("region", { name: "East" });
    const opening = within(region).getByRole("list", { name: "Opening round" });
    expect(within(opening).getAllByRole("listitem")).toHaveLength(2);
    const first = within(region).getByRole("list", { name: "Round of 64" });
    expect(within(first).getAllByRole("listitem")).toHaveLength(8);
    expect(within(region).getAllByRole("listitem").length).toBe(2 + 8 + 4 + 2 + 1);
    const top = within(first).getAllByRole("listitem")[0];
    expect(top).toHaveTextContent(/1\s*Illinois/);
    expect(top).toHaveTextContent(/16\s*Florida Gulf Coast/);
    expect(within(top).getByText("Illinois").closest("[data-pick]")).toHaveAttribute("data-pick", "true");
  });

  it("switches region and shows the Final Four with the champion pick", async () => {
    await renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Midwest" }));
    expect(screen.getByRole("region", { name: "Midwest" })).toHaveTextContent("Duke");
    fireEvent.click(screen.getByRole("button", { name: "Final Four" }));
    const ff = screen.getByRole("region", { name: "Final Four" });
    expect(within(ff).getByRole("list", { name: "National semifinals" }).children).toHaveLength(2);
    expect(within(ff).getByTestId("champion")).toHaveTextContent("Illinois");
  });

  it("says the seeds are ours, not the committee's", async () => {
    await renderPage();
    expect(await screen.findByText(/If the season ended today/)).toBeInTheDocument();
    expect(screen.getByText(/seeded by our ratings, not the selection committee/)).toBeInTheDocument();
  });

  it("opens a team page from a team name", async () => {
    await renderPage();
    const region = await screen.findByRole("region", { name: "East" });
    fireEvent.click(within(region).getAllByRole("button", { name: "Illinois" })[0]);
    expect(screen.getByRole("dialog", { name: "Illinois" })).toBeInTheDocument();
  });

  it("points to the Tournament tab once the real bracket is announced", async () => {
    await renderPage({ ...fixture, tournament: { ...fixture.tournament, projected: null, bracket: { year: 2027, semis: [], first_tip: null, teams: [] } } });
    expect(await screen.findByText(/real bracket is out/i)).toHaveTextContent(/Tournament tab/);
  });

  it("explains when there is no projection yet", async () => {
    await renderPage({ ...fixture, tournament: { ...fixture.tournament, projected: null } });
    expect(await screen.findByText(/projected bracket appears with the next update/i)).toBeInTheDocument();
  });
});
