import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import fixture from "./__fixtures__/cbb.json";
import { CbbGameView, CbbTeamView } from "./CbbDetail";
import type { CbbSnapshot } from "./types";

const snap = fixture as unknown as CbbSnapshot;
const noop = () => {};

describe("CbbTeamView", () => {
  it("shows rank, record, conference and each rating with its national rank", () => {
    render(<CbbTeamView snapshot={snap} team="Duke" onClose={noop} onGame={noop} />);
    const dialog = screen.getByRole("dialog", { name: "Duke" });
    expect(within(dialog).getByText("#1 · 10-0 · ACC")).toBeInTheDocument();
    const net = within(dialog).getByTestId("rating-Net");
    expect(net).toHaveTextContent("+30.0");
    expect(net).toHaveTextContent("1st");
  });

  it("ranks defence lower-is-better", () => {
    render(<CbbTeamView snapshot={snap} team="Duke" onClose={noop} onGame={noop} />);
    const dfn = [...snap.rankings].sort((a, b) => a.dfn - b.dfn);
    const place = dfn.findIndex((r) => r.team === "Duke") + 1;
    expect(screen.getByTestId("rating-Def")).toHaveTextContent(new RegExp(`${place}(st|nd|rd|th)$`));
  });

  it("shows the tournament path, and the team's games from its side", () => {
    const onGame = vi.fn();
    render(<CbbTeamView snapshot={snap} team="Houston" onClose={noop} onGame={onGame} />);
    expect(screen.getByText(/Makes the field 94% · likely seed 1/)).toBeInTheDocument();
    expect(screen.getByTestId("round-Title")).toHaveTextContent("Title");
    const game = screen.getByRole("button", { name: /vs #1 Duke/ });
    expect(game).toHaveTextContent("41%"); // 1 - 0.587, Houston's side
    fireEvent.click(game);
    expect(onGame).toHaveBeenCalledWith(snap.games[0]);
  });

  it("says when a team has no games and is outside the projected field", () => {
    render(<CbbTeamView snapshot={snap} team="Tennessee" onClose={noop} onGame={noop} />);
    expect(screen.getByText("No games in the next two days.")).toBeInTheDocument();
    expect(screen.getByText("Under 1% to make the field.")).toBeInTheDocument();
  });
});

describe("CbbGameView", () => {
  it("shows both sides' odds, the projected score, line, market and the ratings side by side", () => {
    const onTeam = vi.fn();
    render(<CbbGameView snapshot={snap} game={snap.games[0]} onClose={noop} onTeam={onTeam} />);
    const dialog = screen.getByRole("dialog", { name: "Houston vs Duke" });
    expect(within(dialog).getByText(/Neutral site/)).toBeInTheDocument();
    expect(within(dialog).getByTestId("proj-score")).toHaveTextContent("Duke 66 · Houston 64");
    expect(within(dialog).getByText("Duke −2.5 · total 129.9")).toBeInTheDocument();
    expect(within(dialog).getByText(/Kalshi 52% · edge \+6\.7 pts on Duke/)).toBeInTheDocument();
    const net = within(dialog).getByRole("row", { name: /Net/ });
    expect(net).toHaveTextContent("+29.1");
    expect(net).toHaveTextContent("+30.0");
    fireEvent.click(within(dialog).getByRole("button", { name: "Duke" }));
    expect(onTeam).toHaveBeenCalledWith("Duke");
  });

  it("shows dashes when there is no market", () => {
    const g = snap.games.find((x) => x.kalshi_home_prob == null)!;
    render(<CbbGameView snapshot={snap} game={g} onClose={noop} onTeam={noop} />);
    expect(screen.getByText("Kalshi — · edge —")).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`Home court: ${g.home}`))).toBeInTheDocument();
  });
});
