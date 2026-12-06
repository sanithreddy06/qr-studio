import { isHttpUrl, normalizeWebUrl } from "@/lib/security/url";

/**
 * Resolves what someone typed — a handle, "@handle", or a pasted profile
 * link — into a canonical profile URL for a given network.
 */
export interface SocialNetwork {
  id: string;
  hosts: string[];
  handle: RegExp;
  build: (handle: string) => string;
}

export const SOCIAL: Record<string, SocialNetwork> = {
  youtube: {
    id: "youtube",
    hosts: ["youtube.com", "youtu.be", "m.youtube.com", "music.youtube.com"],
    handle: /^@?[A-Za-z0-9._-]{3,30}$/,
    build: (h) => `https://www.youtube.com/@${h.replace(/^@/, "")}`,
  },
  instagram: {
    id: "instagram",
    hosts: ["instagram.com", "instagr.am"],
    handle: /^@?[A-Za-z0-9._]{1,30}$/,
    build: (h) => `https://www.instagram.com/${h.replace(/^@/, "")}/`,
  },
  linkedin: {
    id: "linkedin",
    hosts: ["linkedin.com", "lnkd.in"],
    handle: /^@?[A-Za-z0-9-]{3,100}$/,
    build: (h) => `https://www.linkedin.com/in/${h.replace(/^@/, "")}/`,
  },
  github: {
    id: "github",
    hosts: ["github.com", "gist.github.com"],
    handle: /^@?[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})(?:\/[A-Za-z0-9._-]{1,100})?$/,
    build: (h) => `https://github.com/${h.replace(/^@/, "")}`,
  },
  facebook: {
    id: "facebook",
    hosts: ["facebook.com", "fb.com", "fb.me", "m.facebook.com"],
    handle: /^@?[A-Za-z0-9.]{5,50}$/,
    build: (h) => `https://www.facebook.com/${h.replace(/^@/, "")}`,
  },
};

function hostMatches(hostname: string, hosts: string[]): boolean {
  const h = hostname.toLowerCase().replace(/^www\./, "");
  return hosts.some((allowed) => h === allowed || h.endsWith(`.${allowed}`));
}

export function resolveSocial(network: SocialNetwork, input: string): string | null {
  const value = (input ?? "").trim();
  if (!value) return null;
  if (network.handle.test(value) && !value.includes(".com")) {
    return network.build(value);
  }
  const url = normalizeWebUrl(value);
  if (!isHttpUrl(url)) return null;
  const parsed = new URL(url);
  if (!hostMatches(parsed.hostname, network.hosts)) return null;
  if (parsed.protocol === "http:") parsed.protocol = "https:";
  return parsed.toString();
}
