import type { VerticalId } from "@/config/site";

/**
 * Page copy for the redesigned service detail pages (app/verticals/[id]). Short, practical rewrites of what Adinn already
 * publishes (lib/services.ts, lib/vertical-pages.ts, CONTENT-SOURCES.md). Nothing here adds a result, guarantee, statistic,
 * client or coverage claim.
 */
export type ServiceCopy = {
  /** One sentence under the H1. */
  intro: string;
  /** Hero button label. */
  cta: string;
  /** Alt text for the hero photograph. */
  imageAlt: string;
  /** Heading above the scope cards. */
  scopeHeading: string;
  scope: { title: string; text: string }[];
  /** One line beside "Why Adinn". */
  whyLead: string;
  /** Why each connected service pairs with this one (keys are the ids in lib/services.ts `connects`). */
  connected: Partial<Record<VerticalId, string>>;
  banner: { title: string; text: string };
};

export const serviceCopy: Record<VerticalId, ServiceCopy> = {
  outdoor: {
    intro: "Reach people along their everyday routes with outdoor sites, creative production and installation coordinated by one team.",
    cta: "Discuss Outdoor",
    imageAlt: "A large roadside billboard on a steel pole beside a tree-lined road",
    scopeHeading: "From site selection to installation.",
    scope: [
      { title: "Site selection", text: "Choose locations around the audience and areas you want to reach." },
      { title: "Creative production", text: "Prepare campaign artwork and production for the selected sites." },
      { title: "Installation", text: "Coordinate installation so the campaign is ready to go live." },
    ],
    whyLead: "One team plans, produces and installs your outdoor campaign.",
    connected: {
      roadshows: "Extend the campaign into local neighbourhoods.",
      wall: "Keep the message visible between major sites.",
      digital: "Carry the same message online.",
    },
    banner: { title: "Planning an outdoor campaign?", text: "Tell us where you want to be seen." },
  },
  roadshows: {
    intro: "Take your product to the neighbourhoods, malls and markets where your audience is, in GPS-enabled, RTO-approved vehicles.",
    cta: "Discuss Roadshows",
    imageAlt: "A white and red LED roadshow vehicle parked in a courtyard with visitors talking to a presenter",
    scopeHeading: "Vehicles built for the road.",
    scope: [
      { title: "GPS-enabled vehicles", text: "Roadshow vehicles are RTO-approved and GPS-enabled, so the route can be followed." },
      { title: "LED display vehicles", text: "Show your campaign on a screen in the places you visit." },
    ],
    whyLead: "A large vehicle fleet, run by a team with years of advertising behind it.",
    connected: {
      events: "Hold an event where the vehicle stops.",
      outdoor: "Back the route with outdoor sites.",
      wall: "Reach smaller towns along the way.",
    },
    banner: { title: "Planning a roadshow?", text: "Tell us where you want to take your brand." },
  },
  events: {
    intro: "Launches, brand events and activations that let people try the brand, with creative, fabrication and on-ground teams working in-house.",
    cta: "Discuss Events",
    imageAlt: "A branded activation booth in a shopping mall with staff talking to visitors",
    scopeHeading: "From concept to the day itself.",
    scope: [
      { title: "Concept and creative", text: "Shape the idea and the look of the event." },
      { title: "Fabrication", text: "Build the event set-up in-house." },
      { title: "On-ground teams", text: "Trained teams run the event on the day." },
    ],
    whyLead: "One team takes an event from the first idea to the day itself.",
    connected: {
      roadshows: "Bring people to the event with a vehicle.",
      printing: "Support the day with printed material.",
      digital: "Carry the event online.",
    },
    banner: { title: "Planning an event or launch?", text: "Tell us what you want people to experience." },
  },
  signage: {
    intro: "Signage that helps shoppers find a store and recognise the brand at a glance, designed, produced and installed by Adinn.",
    cta: "Discuss Signage",
    imageAlt: "A shopfront with a large red sign above glass doors",
    scopeHeading: "From design to installation.",
    scope: [
      { title: "Signage design", text: "Design signage that suits the store and the brand." },
      { title: "Production", text: "Make the signage ready for each store." },
      { title: "Installation", text: "Install the signage at each store." },
    ],
    whyLead: "Signage is designed, produced and installed by one team.",
    connected: {
      fixtures: "Match the signage with the displays inside.",
      printing: "Add printed point-of-sale material.",
    },
    banner: { title: "Planning store signage?", text: "Tell us about your stores." },
  },
  fixtures: {
    intro: "Display units, including modular shop-in-shop fixtures, that present your range the same way in every store.",
    cta: "Discuss Fixtures",
    imageAlt: "Retail shelving and display units arranged inside a bright store",
    scopeHeading: "Displays made for your range.",
    scope: [
      { title: "Display units", text: "Product display units made on advanced machinery." },
      { title: "Shop-in-shop fixtures", text: "Modular fixtures that repeat across store locations." },
    ],
    whyLead: "Display units are made on advanced machinery, so each store gets the same build.",
    connected: {
      signage: "Match the fixtures with the store signage.",
      printing: "Finish displays with matching printed material.",
    },
    banner: { title: "Planning store displays?", text: "Tell us what you need to show." },
  },
  printing: {
    intro: "Posters, leaflets and point-of-purchase pieces, produced to match the brief and the rest of the campaign.",
    cta: "Discuss Printing",
    imageAlt: "A red and white point-of-purchase display with product bottles beside a counter",
    scopeHeading: "Print that matches the brief.",
    scope: [
      { title: "Posters", text: "Posters for stores, events and campaigns." },
      { title: "Leaflets", text: "Leaflets that carry the same message." },
      { title: "Point-of-purchase pieces", text: "Pieces placed where the purchase happens." },
    ],
    whyLead: "Print is produced to match your stores, events and signage.",
    connected: {
      fixtures: "Match the print to the display units.",
      events: "Support events with matching print.",
      signage: "Carry the artwork through store signage.",
    },
    banner: { title: "Planning printed material?", text: "Tell us what the campaign needs." },
  },
  wall: {
    intro: "Painted and printed walls that reach people close to where they live and shop, with each location recorded.",
    cta: "Discuss Wall Advertising",
    imageAlt: "A painted advertisement across a long roadside wall in a small town",
    scopeHeading: "Walls, painted or printed.",
    scope: [
      { title: "Painted walls", text: "Painted advertising on walls in towns and neighbourhoods." },
      { title: "Printed walls", text: "Printed wall advertising for the places you choose." },
      { title: "Location recording", text: "Each wall is geo-tagged, so delivery is recorded." },
    ],
    whyLead: "Walls in towns and neighbourhoods, planned with the rest of your campaign.",
    connected: {
      roadshows: "Carry the route into smaller towns.",
      outdoor: "Keep the message visible between major sites.",
    },
    banner: { title: "Planning a wall advertising campaign?", text: "Tell us the locations you want to cover. We’ll help you plan the work." },
  },
  digital: {
    intro: "Search, performance marketing, content and websites, planned to stay in step with what people see outdoors and at events.",
    cta: "Discuss Digital",
    imageAlt: "Three colleagues reviewing campaign work on laptops at a shared desk",
    scopeHeading: "Online work that matches the ground campaign.",
    scope: [
      { title: "Search", text: "Reach people who are looking for what you offer." },
      { title: "Performance marketing", text: "Run paid campaigns towards your goals." },
      { title: "Content", text: "Create content that carries your message." },
      { title: "Websites", text: "Build the website your campaign points to." },
    ],
    whyLead: "Online work that stays in step with your on-ground campaign.",
    connected: {
      events: "Carry events online.",
      outdoor: "Match the message on the street.",
      roadshows: "Keep the online message in step with the route.",
    },
    banner: { title: "Planning a digital campaign?", text: "Tell us what you want to achieve online." },
  },
};
