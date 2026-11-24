import type { VerticalId } from "@/config/site";

/**
 * Service detail for the eight verticals. Names, order and ids come from lib/verticals.ts, the
 * approved taxonomy. Facts follow the adinn.com service descriptions (CONTENT-SOURCES.md).
 * "Media Planning and Buying" and "Exhibition Solutions" are not in that taxonomy and are not shown.
 */
export type ServiceDetail = {
  id: VerticalId;
  achieves: string;
  delivers: string;
  connects: VerticalId[];
  connectNote: string;
  /** Homepage "Eight connected services" panel. Rewrites the facts above for clarity; adds nothing new. */
  showcase: {
    /** Large heading over the photograph. */
    hero: string;
    /** Content-card heading. */
    heading: string;
    body: string;
    /** "What we take care of": three concise lines. */
    care: [string, string, string];
    /** One sentence on how the related services connect. */
    connection: string;
  };
};

export const serviceDetails: ServiceDetail[] = [
  {
    id: "outdoor",
    achieves: "Put your brand in front of a whole city.",
    delivers: "Hoardings and out-of-home media: site selection, creative production and installation.",
    connects: ["roadshows", "wall", "digital"],
    connectNote: "Pairs with roadshows and walls to reach people between the main sites.",
    showcase: {
      hero: "Put your brand where people already look.",
      heading: "City visibility, planned properly.",
      body: "Reach people on the routes they use every day. We help you choose the sites that fit your audience and handle production and installation.",
      care: ["Site selection and campaign planning", "Artwork production", "Installation across your chosen locations"],
      connection: "Pair outdoor sites with roadshows and local walls, then carry the same message online.",
    },
  },
  {
    id: "roadshows",
    achieves: "Take your product to the neighbourhoods, malls and markets where people are.",
    delivers: "GPS-enabled, RTO-approved roadshow vehicles, including LED display vehicles.",
    connects: ["events", "outdoor", "wall"],
    connectNote: "Works with events at the destination and outdoor media along the route.",
    showcase: {
      hero: "Take your brand into the neighbourhoods.",
      heading: "Your campaign, on a planned route.",
      body: "Roadshow vehicles carry your message to the neighbourhoods, malls and markets where your audience is. Every vehicle is GPS-enabled and RTO-approved, and LED display vehicles are available.",
      care: ["Route planning across your target areas", "GPS-enabled, RTO-approved vehicles", "LED display vehicles for screen-based campaigns"],
      connection: "Hold events where the vehicle stops, and back the route with outdoor sites and painted walls.",
    },
  },
  {
    id: "events",
    achieves: "Let people try the brand, not just see it.",
    delivers: "Launches, brand events and activations with creative, fabrication and trained on-ground teams in-house.",
    connects: ["roadshows", "printing", "digital"],
    connectNote: "Uses printed material and roadshow vehicles, and feeds digital campaigns.",
    showcase: {
      hero: "Let people try the brand, not just see it.",
      heading: "Launches and activations, run end to end.",
      body: "Product launches, brand events and activations, with creative, fabrication and trained on-ground teams in-house.",
      care: ["Concept and creative", "Fabrication of the event set-up", "Trained on-ground teams on the day"],
      connection: "Roadshow vehicles bring people in, printed material supports the day and digital campaigns carry it online.",
    },
  },
  {
    id: "signage",
    achieves: "Make a store easy to find and recognise.",
    delivers: "Signage design, production and installation.",
    connects: ["fixtures", "printing"],
    connectNote: "Completes the store with fixtures and printed point-of-sale material.",
    showcase: {
      hero: "Make every store easy to find.",
      heading: "Signage, from design to installation.",
      body: "We design, produce and install signage that helps shoppers find a store and recognise the brand at a glance.",
      care: ["Signage design", "Production", "Installation at each store"],
      connection: "Complete the store with matching fixtures and printed point-of-sale material.",
    },
  },
  {
    id: "fixtures",
    achieves: "Show your products well, store after store.",
    delivers: "Display units, including modular shop-in-shop fixtures, made on advanced machinery.",
    connects: ["signage", "printing"],
    connectNote: "Matches store signage and printed display material.",
    showcase: {
      hero: "Show your products well, store after store.",
      heading: "Displays that stay consistent across locations.",
      body: "Product display units, including modular shop-in-shop fixtures, made on advanced machinery so every store presents your range the same way.",
      care: ["Product display units", "Modular shop-in-shop fixtures", "Consistent displays across store locations"],
      connection: "Fixtures match the store signage and the printed display material around them.",
    },
  },
  {
    id: "printing",
    achieves: "Finish a campaign with material that matches the brief.",
    delivers: "Posters, leaflets and point-of-purchase pieces.",
    connects: ["fixtures", "events", "signage"],
    connectNote: "Supports stores, events and signage with matching print.",
    showcase: {
      hero: "Finish every campaign with matching print.",
      heading: "Print that matches the brief.",
      body: "Posters, leaflets and point-of-purchase material, produced to match your stores, events and campaigns.",
      care: ["Posters and leaflets", "Point-of-purchase material", "Matching print for stores, events and campaigns"],
      connection: "The same artwork carries through store displays, event material and signage.",
    },
  },
  {
    id: "wall",
    achieves: "Reach people close to where they live and shop.",
    delivers: "Painted and printed wall advertising with geo-tagged recording of each location.",
    connects: ["roadshows", "outdoor"],
    connectNote: "Extends roadshow and outdoor coverage into smaller towns.",
    showcase: {
      hero: "Reach people close to where they live and shop.",
      heading: "Walls that extend your coverage.",
      body: "Painted and printed wall advertising in towns and neighbourhoods, with each location recorded.",
      care: ["Painted wall advertising", "Printed wall advertising", "Location recording and geo-tagging"],
      connection: "Walls carry roadshow and outdoor campaigns into smaller towns.",
    },
  },
  {
    id: "digital",
    achieves: "Carry your message beyond the street.",
    delivers: "Search, performance marketing, content and websites.",
    connects: ["events", "outdoor", "roadshows"],
    connectNote: "Keeps online messages in step with outdoor, roadshow and event campaigns.",
    showcase: {
      hero: "Carry your message beyond the street.",
      heading: "Online work that matches the ground campaign.",
      body: "Search, performance marketing, content and websites, planned to stay in step with what people see outdoors and at events.",
      care: ["Search and performance marketing", "Content", "Websites"],
      connection: "Keep online messages aligned with your outdoor, roadshow and event campaigns.",
    },
  },
];
