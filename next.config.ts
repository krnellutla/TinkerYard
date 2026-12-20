import type { NextConfig } from "next";

// tinkeryard.dev: the landing page at /, Review Scout at /reviewscout. TallyBack moved to its own repo and
// site (https://tallyback.tinkeryard.dev); its old addresses here forward there, paths and ?query intact, so bookmarks, the
// installed app, store listings (privacy, terms) and older mobile builds keep working.
const TALLYBACK = "https://tallyback.tinkeryard.dev";

const nextConfig: NextConfig = {
  // This repo is the root, even if a stray package-lock.json sits in a parent folder.
  outputFileTracingRoot: __dirname,
  // The landing page is plain HTML in public/; serve it at the root.
  async rewrites() {
    return [
      { source: "/", destination: "/index.html" },
      // TallyBack's API is passed through, not redirected: phones still on build 2 call it here, and iOS drops
      // the sign-in header when a request is redirected to another site (so every call came back 401).
      { source: "/api/tallyback/:path*", destination: `${TALLYBACK}/api/tallyback/:path*` },
    ];
  },
  async redirects() {
    return [
      // TallyBack's pages and API now live on its own site. 308 keeps the method and body (API POSTs).
      { source: "/tallyback", destination: `${TALLYBACK}/tallyback`, permanent: true },
      { source: "/tallyback/:path*", destination: `${TALLYBACK}/tallyback/:path*`, permanent: true },
      { source: "/splitbill", destination: `${TALLYBACK}/tallyback?tab=split`, permanent: true },
      // The privacy and terms pages were TallyBack's (the app stores link to them).
      { source: "/privacy", destination: `${TALLYBACK}/privacy`, permanent: true },
      { source: "/terms", destination: `${TALLYBACK}/terms`, permanent: true },
      // Review Scout used to have its own subdomain.
      { source: "/:path*", has: [{ type: "host", value: "reviewscout.tinkeryard.dev" }], destination: "https://tinkeryard.dev/reviewscout", permanent: false },
    ];
  },
};

export default nextConfig;
