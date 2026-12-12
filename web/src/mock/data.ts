import type {
  BaseInfo,
  Chat,
  CompareModel,
  CompareModelId,
  Pair,
  PostSource,
  SiteSource,
  Starter,
} from "@/api/types";

/** Fake data for the clickable mock. Every name and line here is invented. */

export const userName = "Jordan";

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export const chats: Chat[] = [
  {
    id: "c1",
    name: "The Group Chat",
    others: 5,
    youSent: 3912,
    pairs: 1643,
    lastActive: daysAgo(0),
  },
  {
    id: "c2",
    name: "Maya",
    handle: "(555) 010-0142",
    others: 1,
    youSent: 6204,
    pairs: 2606,
    lastActive: daysAgo(0),
  },
  { id: "c3", name: "Dev & Priya", others: 2, youSent: 2330, pairs: 979, lastActive: daysAgo(1) },
  {
    id: "c4",
    name: "Theo",
    handle: "(555) 010-0187",
    others: 1,
    youSent: 2981,
    pairs: 1252,
    lastActive: daysAgo(3),
  },
  {
    id: "c5",
    name: "Mom",
    handle: "(555) 010-0119",
    others: 1,
    youSent: 1120,
    pairs: 470,
    lastActive: daysAgo(4),
  },
  { id: "c6", name: "Climbing crew", others: 7, youSent: 812, pairs: 341, lastActive: daysAgo(10) },
  {
    id: "c7",
    name: "Book club (we don't read)",
    others: 6,
    youSent: 455,
    pairs: 191,
    lastActive: daysAgo(14),
  },
  {
    id: "c8",
    name: "Launch war room",
    others: 9,
    youSent: 640,
    pairs: 269,
    lastActive: daysAgo(28),
  },
  { id: "c9", name: "Greg (landlord)", others: 1, youSent: 41, pairs: 17, lastActive: daysAgo(43) },
  {
    id: "c10",
    name: "+1 (415) 555-0134",
    others: 1,
    youSent: 3,
    pairs: 1,
    lastActive: daysAgo(94),
  },
];

export const initialSelectedChats = ["c1", "c3"];

export const posts: PostSource[] = [
  {
    id: "p1",
    title: "The Long Way Round",
    kind: "feed",
    detail: "Newsletter feed",
    pieces: 38,
    words: 61200,
  },
  {
    id: "p2",
    title: "launch-post-final-v3.md",
    kind: "file",
    detail: "Markdown",
    pieces: 1,
    words: 1240,
  },
  {
    id: "p3",
    title: "about-page.txt",
    kind: "file",
    detail: "Plain text",
    pieces: 1,
    words: 410,
  },
];

export const sites: SiteSource[] = [
  { id: "s1", url: "hallowayboatyard.com", status: "ready", pages: 6, words: 2900 },
  { id: "s2", url: "slowbread.club", status: "ready", pages: 4, words: 1750 },
  { id: "s3", url: "tuesdayroasters.co", status: "blocked", pages: 0, words: 0 },
];

/** The human-writing base. Real numbers from Posel's open dataset; no rows are copied here. */
export const base: BaseInfo = {
  pairs: 619,
  writers: 64,
  label: "Human writing base",
  credit: "Jacob Posel, tweet-human-vs-ai-v5",
  license: "MIT",
  url: "https://huggingface.co/datasets/poseljacob/tweet-human-vs-ai-v5",
};

/** Long writing is cut into passages of about 150 words, each with its own brief. */
export function longformPairs(words: number): number {
  return Math.round(words / 150);
}

/** A newly added site resolves to this after a short fake fetch. */
export const fetchedSite = { pages: 5, words: 2200 };

export const pairs: Pair[] = [
  {
    id: "pr0",
    kind: "brief",
    ingredient: "base",
    sourceLabel: "Human writing base",
    brief: "Moving cities, packing the kitchen last, finding a lost birthday card",
    text: "packed the kitchen last like an idiot and found a birthday card from 2019 in the cereal cupboard. happy birthday to me i guess",
  },
  {
    id: "pr1",
    kind: "chat",
    chatId: "c2",
    sourceLabel: "Maya",
    context: [
      { from: "Maya", text: "ok be honest is the haircut bad" },
      { from: "Maya", text: "i can take it" },
    ],
    reply: "it's giving 2009 indie band bassist and i mean that as the highest compliment i have",
  },
  {
    id: "pr2",
    kind: "brief",
    ingredient: "posts",
    sourceLabel: "The Long Way Round",
    brief: "Newsletter opener about getting lost on a bike ride in Portugal",
    text: "I meant to ride 40 kilometers. I rode 71, ate two pastéis de nata at a gas station, and learned the Portuguese word for hill from a farmer who laughed at me for a full minute.",
  },
  {
    id: "pr3",
    kind: "chat",
    chatId: "c3",
    sourceLabel: "Dev & Priya",
    context: [
      { from: "Dev", text: "who's in for thursday trivia" },
      { from: "Priya", text: "me if we pick a team name that isn't a pun" },
    ],
    reply: "counterpoint: Quiz Khalifa",
  },
  {
    id: "pr4",
    kind: "brief",
    ingredient: "sites",
    sourceLabel: "hallowayboatyard.com",
    brief: "Homepage hero for a boat repair yard that hates jargon",
    text: "We fix boats. Wood, glass, old, new, the one your uncle left you. Bring it by and we'll tell you what it needs and what it doesn't.",
  },
  {
    id: "pr5",
    kind: "chat",
    chatId: "c1",
    sourceLabel: "The Group Chat",
    context: [
      { from: "Sam", text: "reminder that the cabin deposit is due friday" },
      { from: "Lou", text: "wait how much was it again" },
    ],
    reply:
      "it's $90 each. i made a spreadsheet. nobody open the spreadsheet, it's ugly, just venmo me",
  },
  {
    id: "pr6",
    kind: "brief",
    ingredient: "posts",
    sourceLabel: "launch-post-final-v3.md",
    brief: "Launch post for a calendar app that blocks meetings after 4pm",
    text: "After 4pm your calendar is closed. You can still work, you just can't be summoned. We built this because every good idea we had this year showed up at 4:45 and died in a sync.",
  },
  {
    id: "pr7",
    kind: "chat",
    chatId: "c4",
    sourceLabel: "Theo",
    context: [{ from: "Theo", text: "did you finish the show" }],
    reply:
      "finished it at 2am and now i'm a different person. call me when you're done. bring snacks, and also tissues",
  },
  {
    id: "pr8",
    kind: "brief",
    ingredient: "sites",
    sourceLabel: "slowbread.club",
    brief: "Announce the bakery is closing Sundays so the team can rest",
    text: "Starting in March, we're closed on Sundays. Everyone who bakes your bread has worked six days a week since 2021, and the bread was starting to taste like it. Saturday is the big day now. Come early, the cardamom buns go by ten.",
  },
];

export const compareModels: CompareModel[] = [
  {
    id: "smoothie",
    name: "Your Smoothie",
    detail: "Inkling-2-Mini, trained on you",
    keyProvider: "tinker",
  },
  {
    id: "claude",
    name: "Claude Haiku",
    detail: "Prompted with 20 of your examples",
    keyProvider: "anthropic",
  },
  {
    id: "gpt",
    name: "GPT mini",
    detail: "Prompted with 20 of your examples",
    keyProvider: "openai",
  },
];

export const starters: Starter[] = [
  {
    id: "st1",
    ingredient: "chats",
    sourceLabel: "From your chat with Maya",
    prompt: { from: "Maya", text: "should i text him back or is that desperate" },
    actual:
      "text him back but make it lowercase and slightly unhinged. that's the only way to be cool about it",
    replies: {
      smoothie:
        'text him back. wait like 11 minutes so it looks like you have a life, then keep it short. "haha yes" is a complete sentence',
      claude:
        "Honestly? Texting back isn't desperate — it's just communicating! If you want to hear from him, a short, casual reply is perfect. Something like \"haha yes, we should!\" keeps it light. 😊",
      gpt: "Not desperate at all! 💬 Here's the thing: confidence is attractive. A quick, friendly reply shows you're interested without overthinking it. Keep it short, keep it you. You've got this! ✨",
    },
  },
  {
    id: "st2",
    ingredient: "posts",
    sourceLabel: "From your posts",
    prompt: { brief: "Homepage hero for a tiny coffee roaster that only roasts on Tuesdays" },
    actual:
      "Tuesday is roast day.\nThat's the whole schedule. We roast once a week, in small batches, and ship the next morning. Miss Tuesday and there's always next Tuesday.",
    replies: {
      smoothie:
        "Roasted Tuesday. Gone by Friday.\nWe're two people with one roaster and no plans to get bigger. Order by Monday night and your beans ship the morning after they're roasted.",
      claude:
        "Small Batch. Big Flavor.\nAt our roastery, we believe great coffee is more than a drink — it's a ritual. Every Tuesday, we hand-roast ethically sourced beans to unlock their full potential, so you can taste the freshness in every cup.",
      gpt: "Elevate Your Mornings ☕\nDiscover the art of small-batch roasting. Our beans are lovingly roasted every Tuesday — ensuring unparalleled freshness, rich aromas, and a truly unforgettable coffee experience.",
    },
  },
  {
    id: "st3",
    ingredient: "chats",
    sourceLabel: "From The Group Chat",
    prompt: { from: "Priya", text: "ok who's booking the airbnb, i did it last time" },
    actual: "i'll do it if i get final say on the hot tub situation",
    replies: {
      smoothie:
        'i\'ll book it if we agree right now that a hot tub is non negotiable. i am not doing another "cozy" cabin with one space heater',
      claude:
        "I can take care of it this time! Just send me your dates and budget, and I'll find something that works for everyone. 🏡",
      gpt: "Happy to help! 🙌 Let's keep it fair — since you booked last time, I'll take the lead. Drop your must-haves below and I'll find us the perfect spot! 👇",
    },
  },
];

/** Replies for anything typed that isn't a starter. */
export const freeformReplies: Partial<Record<CompareModelId, string>> = {
  smoothie: "ok wait, say more. i have opinions but i need the whole story first",
  claude:
    "Great question! There are a few ways to look at this — it really depends on what matters most to you. Want me to break down the options?",
  gpt: "Love this! 🌟 Here's a quick take: trust your gut, keep it simple, and don't overthink it. Want a few more ideas? 💡",
};
