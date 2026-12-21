//

import { Team } from "@/types/team";

export type HeaderBackConfig =
  | {
      type: "history";
    }
  | {
      type: "route";
      href: string;
      replace?: boolean;
    }
  | {
      type: "disabled";
    };

export type RouteConfig = {
  showHeader?: boolean;
  showBackButton: boolean;
  title?: string;
  back?: HeaderBackConfig;
  getTitle?: (ctx: {
    searchParams: URLSearchParams;
    teamA?: Team | null;
    teamB?: Team | null;
  }) => string;
  getBackHref?: (ctx: {
    pathname: string;
    searchParams: URLSearchParams;
  }) => string;
};

function getVolleyballTournamentDetailPath(pathname: string) {
  const match = pathname.match(/^\/volleyball\/tournaments\/([^/]+)/);

  return match
    ? `/volleyball/tournaments/${match[1]}`
    : "/volleyball/my-volleyball?tab=tournaments&filter=all";
}

export const routeConfig: Record<string, RouteConfig> = {
  "/home": {
    title: "Home",
    showBackButton: false,
  },

  "/my-cricket": {
    title: "My Cricket",
    showBackButton: false,
  },

  "/my-cricket/[teamId]/players": {
    title: "Players",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/my-performance": {
    title: "My Performance",
    showBackButton: false,
  },

  "/contact-us": {
    title: "Contact Us",
    showBackButton: false,
  },

  "/terms-of-service": {
    title: "Terms of service",
    showBackButton: false,
  },

  "/about-us": {
    title: "About Us",
    showBackButton: false,
  },

  "/privacy-policy": {
    title: "About Us",
    showBackButton: true,
  },

  "/start-match": {
    showBackButton: true,
    back: {
      type: "route",
      href: "/home",
    },
    getTitle: ({ teamA, teamB }) =>
      teamA && teamB ? "START A MATCH" : "TEAM SELECTION",
  },

  "/start-match/select-team": {
    showBackButton: true,
    back: {
      type: "history",
    },
    getTitle: ({ searchParams }) =>
      `SELECT TEAM ${searchParams.get("team") ?? ""}`,
  },

  "/start-match/select-players": {
    title: "TEAM SETUP",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/start-match/create-player": {
    showBackButton: true,
    back: {
      type: "history",
    },
    getTitle: ({ searchParams }) =>
      `ADD PLAYER TO ${(searchParams.get("team") ?? "").toUpperCase()}`,
  },

  "/start-match/create-team": {
    showBackButton: true,
    back: {
      type: "history",
    },
    getTitle: ({ searchParams }) =>
      `CREATE TEAM ${searchParams.get("team") ?? ""}`,
  },

  "/start-match/line-up": {
    title: "SELECT TEAM LINE-UP",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/start-match/start-innings": {
    title: "Innings",
    showBackButton: true,
    back: {
      type: "route",
      href: "/home",
    },
  },

  "/start-match/toss": {
    title: "TOSS",
    showBackButton: true,
    back: {
      type: "route",
      href: "/home",
    },
  },

  "/scoring": {
    title: "Scoring",
    showBackButton: true,
    back: {
      type: "route",
      href: "/my-cricket",
      replace: true,
    },
  },

  "/profile": {
    title: "Profile",
    showBackButton: false,
  },

  "/cricket-profile": {
    title: "My Cricket Profile",
    showBackButton: false,
  },

  // "/matches/[matchId]/scorecard": {
  //   title: "League Matches",
  //   showBackButton: false,
  // },

  "/matches/[matchId]/scorecard": {
    title: "Matches",
    showBackButton: true,
    back: {
      type: "route",
      href: "/my-cricket",
      replace: true,
    },
  },

  "/start-match/rules": {
    title: "Match Rules",
    showBackButton: true,
    back: { type: "history" },
  },

  "/add-tournaments-series": {
    title: "Add Tournament / Series",
    showBackButton: false,
  },

  "/add-tournaments-series/create-tournament": {
    title: "Add a Tournament",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  // Tournament routes
  "/tournaments/[tournamentId]": {
    title: "Tournament",
    showBackButton: true,
    back: {
      type: "route",
      href: "/my-cricket",
      replace: true,
    },
  },

  "/tournaments/[tournamentId]/edit": {
    title: "Edit Tournament",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/tournaments/[tournamentId]/rules": {
    title: "Match Rules",
    showBackButton: true,
    back: { type: "history" },
  },

  "/tournaments/[tournamentId]/add-teams": {
    title: "Add Teams",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/tournaments/[tournamentId]/players": {
    title: "Players",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/tournaments/[tournamentId]/create-team": {
    title: "Create Team",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/tournaments/[tournamentId]/create-player": {
    title: "Add Players",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/tournaments/[tournamentId]/start-match": {
    title: "Select Round",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/tournaments/[tournamentId]/start-match/round": {
    title: "Add Rounds",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/tournaments/[tournamentId]/start-match/playing-teams": {
    title: "Playing Teams",
    showBackButton: true,
    back: {
      type: "history",
      //  type: "route",
      // href: "/tournaments/[tournamentId]"
    },
  },

  "/tournaments/[tournamentId]/start-match/select-team": {
    title: "Select Teams",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  // =========================================================
  // VOLLEYBALL
  // =========================================================

  "/volleyball/home": {
    title: "Volleyball",
    showBackButton: false,
  },

  "/volleyball/my-volleyball": {
    title: "My Volleyball",
    showBackButton: false,
  },

  "/volleyball/profile": {
    title: "Volleyball Profile",
    showBackButton: true,
    back: {
      type: "route",
      href: "/profile",
    },
  },

  "/volleyball/matches/create": {
    title: "Start a Match",
    showBackButton: true,
    back: {
      type: "route",
      href: "/volleyball/my-volleyball",
    },
  },

  "/volleyball/matches/[matchId]": {
    title: "Match",
    showBackButton: true,
    back: {
      type: "route",
      href: "/volleyball/my-volleyball",
    },
  },

  "/volleyball/matches/[matchId]/rosters": {
    title: "Team Rosters",
    showBackButton: true,
    getBackHref: ({ pathname }) => pathname.replace(/\/rosters$/, ""),
  },

  "/volleyball/matches/[matchId]/sets/setup": {
    title: "Set Setup",
    showBackButton: true,
    getBackHref: ({ pathname }) => pathname.replace(/\/sets\/setup$/, ""),
  },

  "/volleyball/matches/[matchId]/scoring": {
    title: "Scoring",
    showBackButton: true,
    getBackHref: ({ pathname, searchParams }) => {
      const tournamentId = searchParams.get("tournamentId");

      return tournamentId
        ? `/volleyball/tournaments/${encodeURIComponent(tournamentId)}/fixtures`
        : pathname.replace(/\/scoring$/, "");
    },
  },

  "/volleyball/teams/create": {
    title: "Create Team",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/volleyball/tournaments/create": {
    title: "Create Tournament",
    showBackButton: true,
    back: {
      type: "route",
      href: "/volleyball/my-volleyball?tab=tournaments&filter=all",
    },
  },

  "/volleyball/tournaments/[tournamentId]": {
    title: "Tournament Details",
    showBackButton: true,
    back: {
      type: "route",
      href: "/volleyball/my-volleyball?tab=tournaments&filter=all",
      replace: true,
    },
  },

  "/volleyball/tournaments/[tournamentId]/teams": {
    title: "Teams",
    showBackButton: true,
    getBackHref: ({ pathname }) => getVolleyballTournamentDetailPath(pathname),
  },

  "/volleyball/tournaments/[tournamentId]/admins": {
    title: "Manage Admins",
    showBackButton: true,
    getBackHref: ({ pathname, searchParams }) => {
      const tournamentPath = pathname.replace(/\/admins$/, "");
      const returnTo = searchParams.get("returnTo");
      const isAllowedReturnTo =
        returnTo !== null &&
        (/^\/volleyball\/tournaments\/[^/?#]+(?:\/teams)?$/.test(returnTo) ||
          /^\/volleyball\/matches\/[^/?#]+$/.test(returnTo));

      return isAllowedReturnTo ? returnTo : tournamentPath;
    },
  },

  "/volleyball/tournaments/[tournamentId]/fixtures": {
    title: "Fixtures",
    showBackButton: true,
    getBackHref: ({ pathname }) => getVolleyballTournamentDetailPath(pathname),
  },

  "/volleyball/tournaments/[tournamentId]/standings": {
    title: "Standings",
    showBackButton: true,
    getBackHref: ({ pathname }) => getVolleyballTournamentDetailPath(pathname),
  },

  "/volleyball/tournaments/[tournamentId]/bracket": {
    title: "Bracket",
    showBackButton: true,
    getBackHref: ({ pathname }) => getVolleyballTournamentDetailPath(pathname),
  },

  "/volleyball/my-performance": {
    title: "My Performance",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/volleyball/my-awards": {
    title: "My Awards",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/auctions/[auctionId]": {
    title: "Tournament Auction",
    showBackButton: true,
    back: {
      type: "history",
    },
  },

  "/feedback": {
    title: "Feedback & Support",
    showBackButton: false,
  },
} as const;
