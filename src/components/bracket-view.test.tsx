// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { playedBracket, T } from "../../test/factories";
import { t } from "@/lib/i18n";
import type { Bracket } from "@/lib/types";
import { BracketView } from "./bracket-view";

const empty = (): Bracket => ({ teams: ["A", "B", "C", "D"].map(T), slots: [0, 1, 2, 3], res: [] });

describe("<BracketView>", () => {
  it("shows a column per round, with placeholders for teams not known yet", () => {
    render(<BracketView b={empty()} lang="en" />);

    expect(screen.getByText(t("en", "rSF"))).toBeInTheDocument();
    expect(screen.getByText(t("en", "rFinal"))).toBeInTheDocument();
    expect(screen.getByText(t("en", "winnerOf", { n: 1 }))).toBeInTheDocument();
    expect(screen.getByText(t("en", "winnerOf", { n: 2 }))).toBeInTheDocument();
    expect(screen.getByText(t("en", "champTbd"))).toBeInTheDocument();
  });

  it("shows scores, the man of the match and the champion once played", () => {
    const b = playedBracket();
    b.res[1][0].motm = T("Player X");
    render(<BracketView b={b} lang="en" />);

    const final = screen.getByText(t("en", "matchNo", { n: 3 })).closest("div.rounded-md") as HTMLElement;
    expect(within(final).getByText("A")).toBeInTheDocument();
    expect(within(final).getByText("D")).toBeInTheDocument();
    expect(within(final).getByText("Player X")).toBeInTheDocument();
    // Winner in bold, loser greyed out.
    expect(within(final).getByText("D").parentElement).toHaveClass("font-bold");
    expect(within(final).getByText("A").parentElement).toHaveClass("text-muted-foreground");

    expect(screen.queryByText(t("en", "champTbd"))).not.toBeInTheDocument();
    expect(screen.getAllByText("D").length).toBeGreaterThanOrEqual(3); // semi, final and champion
  });

  it("marks a bye as going straight through", () => {
    render(<BracketView b={{ teams: ["A", "B", "C"].map(T), slots: [0, null, 1, 2], res: [] }} lang="en" />);
    expect(screen.getByText(t("en", "byeAdv"))).toBeInTheDocument();
    // The bye isn't numbered, so the only real first-round match is match 1.
    expect(screen.getByText(t("en", "matchNo", { n: 1 }))).toBeInTheDocument();
    expect(screen.queryByText(t("en", "matchNo", { n: 3 }))).not.toBeInTheDocument();
  });

  it("uses Nepali text and digits in Nepali", () => {
    render(<BracketView b={playedBracket()} lang="ne" />);
    expect(screen.getByText("खेल ३")).toBeInTheDocument();
    expect(screen.getByText(t("ne", "rFinal"))).toBeInTheDocument();
    expect(screen.getAllByText("२").length).toBeGreaterThan(0); // a score of 2
  });
});
