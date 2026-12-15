import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "./__fixtures__/cbb.json";
import { CbbTrackRecordPage } from "./CbbTrackRecordPage";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
const okJson = (data: unknown) => ({ ok: true, status: 200, json: () => Promise.resolve(data) });

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(okJson(fixture));
});

describe("CbbTrackRecordPage", () => {
  it("shows the hit rate by day and the calibration chart, like the football track record", async () => {
    render(<CbbTrackRecordPage />);
    expect(await screen.findByRole("heading", { name: "By day" })).toBeInTheDocument();
    const days = new Set(fixture.results.picks.map((p) => p.date)).size;
    expect(screen.getAllByTestId("week-cell")).toHaveLength(days);
    expect(screen.getByRole("heading", { name: "Does 70% mean 70%?" })).toBeInTheDocument();
  });

  it("shows the counted record, the pre-tip subset, margin error and the Kalshi comparison", async () => {
    render(<CbbTrackRecordPage />);
    expect((await screen.findAllByText(/6 of 7/)).length).toBeGreaterThan(0); // the headline, and the 70-80% bucket
    expect(screen.getByText(/5 of 5/)).toBeInTheDocument();
    expect(screen.getByText(/Margin error 10\.0 points a game/)).toBeInTheDocument();
    expect(screen.getByText(/6 games with a Kalshi price: model Brier 0\.156, Kalshi 0\.153 \(lower is better\)/)).toBeInTheDocument();
  });

  it("lists five picks, labels when each was made, and opens all of them", async () => {
    render(<CbbTrackRecordPage />);
    const list = await screen.findByRole("list", { name: "Latest picks" });
    const rows = within(list).getAllByRole("listitem");
    expect(rows).toHaveLength(5);
    expect(rows[0]).toHaveTextContent("Duke 70% · Kansas 70–80 Duke");
    expect(rows[0]).toHaveTextContent("Right");
    expect(rows[0]).not.toHaveTextContent("made");
    expect(rows[1]).toHaveTextContent("Wrong");
    expect(rows[1]).toHaveTextContent("made after tip-off");
    expect(rows[2]).toHaveTextContent("made on game day, tip time unknown");
    fireEvent.click(screen.getByRole("button", { name: "Show all 7 picks" }));
    const dialog = screen.getByRole("dialog", { name: "All graded picks" });
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(7);
  });
});

describe("CbbTrackRecordPage before any game is graded", () => {
  it("says so", async () => {
    fetchMock.mockResolvedValue(okJson({ ...fixture, results: null }));
    vi.resetModules(); // the snapshot is cached for the page's life
    const { CbbTrackRecordPage: Page } = await import("./CbbTrackRecordPage");
    render(<Page />);
    expect(await screen.findByText(/No graded picks yet/)).toBeInTheDocument();
  });
});
