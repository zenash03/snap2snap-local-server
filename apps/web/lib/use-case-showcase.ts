import type { LiveMoment } from "@/components/landing-page/hero-live-feed";

/**
 * Per use case details for the animated parts of its page: the part of the
 * headline that gets the lime underline, the sample event shown in the
 * How it works scenes, and the "just added" messages in the hero.
 * Everything here is illustration, not real activity.
 */
export type UseCaseShowcase = {
  /** Ending of the headline to highlight (must match the headline's end). */
  accent: string;
  /** Short sample event name for the scenes (about 22 characters max). */
  eventName: string;
  caption: string;
  moments: LiveMoment[];
};

const fallback: UseCaseShowcase = {
  accent: "",
  eventName: "Our Big Night",
  caption: "Every angle, from every guest.",
  moments: [
    { name: "Maya", action: "added a selfie" },
    { name: "Ben", action: "added 3 photos" },
    { name: "Chloe", action: "shared a video" },
    { name: "Tom", action: "captured the toast" },
    { name: "Ava", action: "added 5 photos" },
  ],
};

const showcases: Record<string, UseCaseShowcase> = {
  weddings: {
    accent: "wedding day.",
    eventName: "Anna & Ben's Wedding",
    caption: "Every angle of the day, from every guest.",
    moments: [
      { name: "Maya", action: "added a selfie with the bride" },
      { name: "Ben", action: "shared the first dance" },
      { name: "Chloe", action: "added 4 photos" },
      { name: "Tom", action: "captured the toast" },
      { name: "Ava", action: "added the cake cutting" },
    ],
  },
  parties: {
    accent: "everyone's perspective.",
    eventName: "Mia's Summer Party",
    caption: "The whole night, from every guest.",
    moments: [
      { name: "Leo", action: "added a dance-floor selfie" },
      { name: "Zoe", action: "shared a video" },
      { name: "Sam", action: "added 6 photos" },
      { name: "Nina", action: "captured the toast" },
      { name: "Jay", action: "added the group photo" },
    ],
  },
  birthdays: {
    accent: "on the big day.",
    eventName: "Lily Turns 30",
    caption: "Every candle, from every seat.",
    moments: [
      { name: "Emma", action: "captured the candles" },
      { name: "Noah", action: "added 3 photos" },
      { name: "Grace", action: "shared the surprise" },
      { name: "Max", action: "added a selfie" },
      { name: "Ivy", action: "added the cake photo" },
    ],
  },
  corporate: {
    accent: "room together.",
    eventName: "Acme Summer Social",
    caption: "Your team's event, from every angle.",
    moments: [
      { name: "Priya", action: "added the team photo" },
      { name: "Dan", action: "shared the launch moment" },
      { name: "Kim", action: "added 5 photos" },
      { name: "Raj", action: "captured the CEO toast" },
      { name: "Elle", action: "added a selfie" },
    ],
  },
  conferences: {
    accent: "covered.",
    eventName: "DevSummit 2026",
    caption: "Every session, from every seat.",
    moments: [
      { name: "Alex", action: "shared the keynote" },
      { name: "Mei", action: "added 4 photos from Track B" },
      { name: "Omar", action: "captured the panel" },
      { name: "Sara", action: "added a booth selfie" },
      { name: "Luis", action: "shared a video" },
    ],
  },
  business: {
    accent: "one platform.",
    eventName: "Riverside Venue Gala",
    caption: "Every event you host, in one place.",
    moments: [
      { name: "Hana", action: "added 6 photos" },
      { name: "Will", action: "captured the first dance" },
      { name: "Ines", action: "shared a video" },
      { name: "Paul", action: "added the venue shot" },
      { name: "Rosa", action: "added a selfie" },
    ],
  },
  "family-reunions": {
    accent: "one album.",
    eventName: "Garcia Family Reunion",
    caption: "Every generation, every photo.",
    moments: [
      { name: "Grandma", action: "added a photo" },
      { name: "Lucas", action: "captured the family photo" },
      { name: "Sofia", action: "added 5 photos" },
      { name: "Uncle Joe", action: "shared a video" },
      { name: "Mila", action: "added a selfie" },
    ],
  },
  graduations: {
    accent: "every hat toss.",
    eventName: "Class of 2026",
    caption: "The big day, from every classmate.",
    moments: [
      { name: "Ethan", action: "captured the hat toss" },
      { name: "Olivia", action: "added 4 photos" },
      { name: "Mom", action: "shared the stage walk" },
      { name: "Aiden", action: "added a selfie" },
      { name: "Chen", action: "added the class photo" },
    ],
  },
};

export function useCaseShowcase(slug: string): UseCaseShowcase {
  return showcases[slug] ?? fallback;
}

/** Splits a headline into its lead and the highlighted ending. */
export function splitHeadline(headline: string, accent: string) {
  if (accent && headline.endsWith(accent)) {
    return { lead: headline.slice(0, -accent.length).trimEnd(), accent };
  }
  return { lead: headline, accent: "" };
}
