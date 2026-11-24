# Image sources and licences

All photographs come from Wikimedia Commons and were downloaded on 2026-11-12 at ≤1920px wide into `public/images/`. They are used **illustratively**: none shows an Adinn project, and no one pictured is an Adinn employee or client. Captions on the site say so. Crops are applied with CSS only; files are unmodified.

Attribution is shown in the site footer ("Photo credits"). CC BY-SA images must stay under the same licence if the photo is adapted. CC BY and CC BY-SA require credit to the creator and a link to the licence. Licence texts: [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

| Local file | Creator | Licence | Source page | Location per source |
|---|---|---|---|---|
| events-brand-display-chennai.jpg | Aravind Sivaraj | CC BY-SA 3.0 | [File page](https://commons.wikimedia.org/wiki/File:Lotus-Renault_F1_car_in_display_during_an_event.jpg) | Express Avenue mall, Chennai (2012) |
| printing-offset-press-bhubaneswar.jpg | Subhashish Panigrahi | CC BY-SA 4.0 | [File page](https://commons.wikimedia.org/wiki/File:Offset_printers_in_Sambad_Press_in_Bhubaneswar,_Odisha,_India.jpg) | Sambad Press, Bhubaneswar, Odisha (2016) |
| fixtures-store-display-bangalore.jpg | Gpkp | CC BY-SA 4.0 | [File page](https://commons.wikimedia.org/wiki/File:Shoppers_Stop,_Bannerghatta_Road,_Bangalore_(2025)_05.jpg) | Bannerghatta Road, Bangalore (2025) |
| outdoor-anna-salai-chennai.jpg | L.vivian.richard | Public domain | [File page](https://commons.wikimedia.org/wiki/File:Anna_Salai_view.jpg) | Anna Salai, Chennai |
| roadshows-commercial-street-lights-bangalore.jpg | Saad Faruque | CC BY-SA 2.0 | [File page](https://commons.wikimedia.org/wiki/File:Commercial_Street,_Bangalore_(7870991636).jpg) | Commercial Street, Bangalore (2012) |
| signage-brigade-road-bangalore.jpg | Ashwin Kumar | CC BY-SA 2.0 | [File page](https://commons.wikimedia.org/wiki/File:Brigade_Road_on_26_May_2013.jpg) | Brigade Road, Bangalore (2013) |
| production-sign-painter-wayanad.jpg | Ingo Mehling | CC BY-SA 4.0 | [File page](https://commons.wikimedia.org/wiki/File:Wayanad_-_Highway_Sign_Painter.jpg) | Wayanad, Kerala (2023) |
| street-commercial-street-bangalore.jpg | oatsy40 | CC BY 2.0 | [File page](https://commons.wikimedia.org/wiki/File:Commercial_Street_-_Bangalore_(24047126747).jpg) | Commercial Street, Bangalore (2017) |
| office-tidel-park-chennai.jpg | PlaneMad | CC BY-SA 2.5 | [File page](https://commons.wikimedia.org/wiki/File:Tidel_Park.jpg) | Tidel Park, Chennai |
| wall-painted-advertisement-vijayawada.jpg | Saiphani02 | CC BY-SA 4.0 | [File page](https://commons.wikimedia.org/wiki/File:Vijaya_Milk_wall_advertisement.jpg) | Vijayawada (2024) |

## Limitations

- Replaced in the second pass: Amritsar hoardings (Punjab), the Express Avenue atrium and the Shoppers Stop storefront, with Chennai, Bangalore and Kerala images whose locations are stated by the source pages.
- Pexels and Unsplash blocked automated access from this environment, so every image is from Wikimedia Commons. Quality is amateur documentary rather than studio stock; consider replacing with commissioned or licensed professional photography.
- Not every Commons subject is in South India. Locations are as stated by each source page; no regional identity is inferred from people.
- Several photos are 8–16 years old and show older signage and equipment.
- Photos include identifiable members of the public. They are licensed for reuse, but consider replacing the team photo (`about`) and the street market photo (`hero`) before any public launch.
- The "digital" photo shows an older workstation; it is a placeholder for digital marketing.
- Brand names visible in photos (Shoppers Stop, Renault, Aircel and others) belong to their owners. Their appearance does not imply any relationship with Adinn.

## Third pass (photography review)

- Removed the casual group meetup photo, the dense street-market crowd and the dated workstation photo. The site now relies on streets, signage, production and building photography with no prominent identifiable people.
- **Not achieved:** polished photographs of Indian business professionals in offices and meeting rooms. Pexels and Unsplash block automated access here; Wikimedia Commons and Openverse have no suitable licensed images of unnamed professionals, and the Openverse results were named executives at conferences, which would wrongly imply endorsement. Supply licensed or commissioned photos and register them in `lib/images.ts`.

## Captions

Visible image captions were removed. Photographs are general-purpose illustrations: none shows Adinn staff, premises or completed projects. Required CC attribution stays in the footer under "Photo credits". Work records keep the visible "Illustrative example" label because they describe concepts, not real projects.

**Not done:** Freepik and similar sites need an account and per-asset licence terms (many require visible attribution) and cannot be downloaded automatically here; no image-generation tool is available in this environment. The existing Commons photographs were kept.

## Visual story (homepage, `components/story/visual-story.tsx`)

- **Source:** the eight service images published on adinn.com (`service1`-`service8`, 6000x5000 WebP, downloaded 2026-11-13). They are Adinn's own campaign scenes (LED vehicle, billboard, storefront sign, event stage, retail fixtures, printing and POP counter, painted wall, digital desk), each carrying the Adinn logo on a flat panel, which is what lets the transitions match. Resized to 2800px and 1200px WebP in `public/story/`.
- The scenes look like computer-generated illustrations rather than photographs of completed projects. Confirm with Adinn that these may be reused and how they should be described; the page does not present them as specific client work.
- Region coordinates for each cut are in `lib/story.ts`.
- The earlier Wikimedia photographs are still used on the other pages and are not used in the story.
- Known imperfections: logo renderings differ slightly between scenes (aspect and sharpness), so the brief dissolve at each cut shows a faint ghost; the Digital scene's monitor shows a generic analytics dashboard from the source image.

## Story journey update

- Roadshow -> Outdoor -> Signage is now a connected camera journey built from the same adinn.com images: the outdoor image is projected onto the LED screen corners of `roadshow-2800.webp`, and the billboard face of `outdoor-2800.webp` continues as the sign in `signage-2800.webp`. Corner coordinates are in `lib/story.ts` (`journey`).
- The outdoor image shown on the LED is a crop of `outdoor-2800.webp` (modified only by placement).
- Later chapters (Signage -> Fixtures -> Printing -> Events -> Wall -> Digital) still use short match dissolves: the images have no spatial relationship. They need matched assets (a shopfront entrance that opens onto the retail interior, a printed panel visible in the event backdrop, a wall that carries the same campaign as the laptop screen) to be connected the same way.

## Client logos and campaign films (homepage, Our Work)

- `public/clients/*.webp`: official logo files published on adinn.com (downloaded 2026-11-14), trimmed of empty margins only: Havells, Honda, Maruti Suzuki, Royal Enfield, Daikin, Milky Mist, KFC, Burger King, Indian Overseas Bank, plus SPR India, Dalmia Cement and Hatsun (shown on case cards). They are third-party trademarks. Written client permission is still to be recorded; set `confirmed: false` in `lib/clients.ts` to withdraw one.
- Campaign films (`spr`, `dalmia`, `hatsun`, `havells`) are hosted by Adinn at adinn.com/projects/*.mp4 and load only when a visitor presses play. They are not copied into this repo.
- The homepage opening uses `public/story/roadshow-1200.webp`, an image published on adinn.com. It looks computer-generated, not like a photograph of a delivered campaign; replace with real campaign photography.

## Homepage "Eight connected services" carousel (`components/home/services-carousel.tsx`)

- Uses the eight adinn.com service images already in `public/story/*-1200.webp` (see "Visual story" above) as both the thumbnails and the large picture. No new images were downloaded: they are Adinn's own published scenes and match the subjects, whereas web image search results would need per-image licences.
- Copy comes from `lib/services.ts` (`achieves` as the heading, `delivers` as the body) and `lib/verticals.ts` (label and CTA). Same caveat as the story: the scenes look computer-generated and are not presented as specific client work.

## Homepage "Solutions built around your business needs" (`components/home/solution-cards.tsx`)

Downloaded 2026-11-23 into `public/solutions/` and re-encoded as WebP (resized, quality 78; no other edits). Each photograph is used once, in its card and, where listed, in that solution's popup. They are licensed stock / Wikimedia Commons photographs used **illustratively**: none shows an Adinn campaign, and the section says so in its popup captions and its "Photo credits" list (credits with licence links are shown in the section itself, which satisfies the CC BY / CC BY-SA attribution requirement). No images from adinn.com, the old site assets or the design references were used.

| Local file | Used for | Creator / provider | Licence | Source page |
|---|---|---|---|---|
| launch-presenter.webp | Brand launches card + popup | Matheus Bertelli / Pexels | [Pexels License](https://www.pexels.com/license/) | [Pexels 34774346](https://www.pexels.com/photo/speaker-presenting-at-indoor-event-with-audience-34774346/) |
| expansion-ad-van.webp | Market expansion (centre circle) + popup | Andrew Bone / Wikimedia Commons (via Flickr) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [File page](https://commons.wikimedia.org/wiki/File:2006_Piaggio_Porter_in_Swannery_Car_Park,_Weymouth,_UK_(front)_(33496774444).jpg) |
| expansion-town-manali.webp | Market expansion circle | Swapnil Sharma / Pexels | [Pexels License](https://www.pexels.com/license/) | [Pexels 28738431](https://www.pexels.com/photo/bustling-street-market-scene-in-manali-india-28738431/) |
| expansion-town-street.webp | Market expansion circle | Yogendra Singh / Pexels | [Pexels License](https://www.pexels.com/license/) | [Pexels 3444542](https://www.pexels.com/photo/people-walking-on-street-3444542/) |
| expansion-town-market.webp | Market expansion circle | Peter Chirkov / Pexels | [Pexels License](https://www.pexels.com/license/) | [Pexels 10172978](https://www.pexels.com/photo/people-walking-in-the-market-10172978/) |
| lead-conversation.webp | Lead generation card + popup | Antoni Shkraba / Pexels | [Pexels License](https://www.pexels.com/license/) | [Pexels 7144226](https://www.pexels.com/photo/photo-of-a-salesman-talking-to-a-customer-7144226/) |
| retail-storefront.webp | Retail footfall card + popup | YIMING TANG / Pexels | [Pexels License](https://www.pexels.com/license/) | [Pexels 35254056](https://www.pexels.com/photo/35254056/) |
| awareness-billboard.webp | Brand awareness card + popup | T. R. Shankar Raman / Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [File page](https://commons.wikimedia.org/wiki/File:Bangalore_billboard_hoarding_IMG20180910111927.jpg) |
| awareness-wall.webp | Brand awareness card | McKay Savage / Wikimedia Commons (via Flickr) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) | [File page](https://commons.wikimedia.org/wiki/File:India_-_Walls_-_P_James_Magic_Show_Ad_(4010474653).jpg) |
| awareness-truck.webp | Brand awareness card | GT1976 / Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | [File page](https://commons.wikimedia.org/wiki/File:2017-09-14_(102)_MAN_TGL_in_Vienna.jpg) |

Known gaps: no suitably licensed photograph of an Indian roadshow / LED promotional vehicle was found (the vehicles shown are in the UK and Austria and carry their original third-party advertising text); the storefront and the lead-generation photograph are not Indian settings; the painted-wall photograph is authentic but plain. Replace with Adinn's own approved campaign photography when available.

## Homepage "Eight connected services" backgrounds (`components/home/services-showcase.tsx`)

- `public/services/{outdoor,roadshows,events,signage,fixtures,printing,wall,digital}.webp`: eight illustrative service images supplied by the site owner on 2026-11-23 (1672x941), re-encoded as WebP (quality 84, no other edits). They replace the adinn.com scenes previously used here. They are illustrations of each service, not documented client campaigns; the storefront sign mark and on-pack graphics are generic.

## Homepage "Why trust Adinn" (`components/home/why-trust.tsx`)

Illustrative imagery (captioned as such on the page); none shows Adinn's staff, facilities or completed projects.

| Panel | Local file | Source |
|---|---|---|
| 24+ years of experience | `public/services/outdoor.webp` | owner-supplied illustrative image (see above) |
| Reach across cities and towns | `public/services/roadshows.webp` | owner-supplied illustrative image |
| In-house production | `public/images/production-sign-painter-wayanad.jpg` | Ingo Mehling, CC BY-SA 4.0, Wikimedia Commons (credited in the footer) |
| Eight connected services | `public/services/printing.webp` | owner-supplied illustrative image |
| On-ground execution | `public/trust/installation-team.webp` | Darya Sannikova / Pexels, [Pexels License](https://www.pexels.com/license/), [Pexels 2209529](https://www.pexels.com/photo/men-on-brown-scaffolding-2209529/). Downloaded 2026-11-23, resized to 1100px WebP. Shows building work on scaffolding, not sign installation: replace when a suitable installation photograph is available. |
