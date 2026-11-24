import { StoryIntro } from "@/components/home/sections";
import { OutdoorStory } from "@/components/outdoor/outdoor-story";
import { ShopStory } from "@/components/shop/shop-story";
import { VisualStory } from "@/components/story/visual-story";
import { ENABLE_OOH_STORY } from "@/config/story";

/** "Experience the capabilities": the intro and the scroll stories, shown on the Services page (config/story.ts STORY_PATH). */
export function CapabilitiesStory() {
  return (
    <>
      <StoryIntro />
      {ENABLE_OOH_STORY ? (
        <>
          <OutdoorStory />
          <ShopStory />
        </>
      ) : (
        <VisualStory />
      )}
    </>
  );
}
