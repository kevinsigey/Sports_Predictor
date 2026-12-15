import { useState } from "react";
import { TeamChip } from "../predictor-ui";
import { teamCode } from "../components/TeamName";

const SIZES = { xs: "h-5 w-5", sm: "h-7 w-7", md: "h-10 w-10", lg: "h-14 w-14" } as const;

/** ESPN's logo for a D-I team by its ESPN id; the initials chip when there is no id or the image fails. */
export function CbbLogo({ team, espnId, size = "md" }: { team: string; espnId: string | null | undefined; size?: keyof typeof SIZES }) {
  const [failed, setFailed] = useState(false);
  if (!espnId || failed) return <TeamChip code={teamCode(team)} name={team} />;
  return (
    <img
      src={`https://a.espncdn.com/i/teamlogos/ncaa/500/${espnId}.png`}
      alt={`${team} logo`}
      title={team}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${SIZES[size]}`}
    />
  );
}
