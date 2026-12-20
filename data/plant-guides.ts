export interface PlantGuide {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  image: string;
  sections: Array<{ heading: string; content: string }>;
}

export const plantGuides: PlantGuide[] = [
  {
    slug: "indoor-plant-care-guide",
    title: "Indoor Plant Care Guide",
    excerpt: "A simple routine for watering, light, soil and plant placement at home.",
    category: "Plant Care",
    readTime: "5 min read",
    image: "/images/garden/indoor-garden-lounge.png",
    sections: [
      { heading: "Choose the right light", content: "Place the plant near suitable natural light, but keep delicate leaves away from harsh afternoon sun. Rotate pots occasionally for even growth." },
      { heading: "Water only when needed", content: "Check the top few centimetres of soil first. Water thoroughly when dry, then allow excess water to drain completely." },
      { heading: "Keep leaves clean", content: "Dust builds up over time and reduces light absorption. Gently wipe broad leaves with a soft damp cloth every few weeks." },
    ],
  },
  {
    slug: "watering-plants-correctly",
    title: "How to Water Plants Correctly",
    excerpt: "Understand soil moisture, drainage and the signs of overwatering.",
    category: "Watering",
    readTime: "4 min read",
    image: "/images/garden/garden-maintenance.png",
    sections: [
      { heading: "Check before watering", content: "The same schedule does not suit every plant or season. Test soil moisture with a finger or moisture meter before watering." },
      { heading: "Water the soil, not leaves", content: "Apply water slowly around the base of the plant. Avoid constantly wet foliage, especially indoors." },
      { heading: "Drainage is essential", content: "Always use a container with drainage and never leave the pot standing in water for long periods." },
    ],
  },
  {
    slug: "choose-plants-for-low-light",
    title: "Best Plants for Low-Light Homes",
    excerpt: "Find practical indoor plant choices for rooms with softer or indirect light.",
    category: "Plant Selection",
    readTime: "6 min read",
    image: "/images/garden/grow-greener-living-room-oasis.png",
    sections: [
      { heading: "Understand your room", content: "Observe where light reaches during the day. Low-light usually means indirect or filtered light rather than a room without windows." },
      { heading: "Start with forgiving varieties", content: "Aglaonema, snake plants, ZZ plants and several pothos varieties are often practical choices for indoor spaces." },
      { heading: "Watch for growth changes", content: "If growth slows sharply or leaves become stretched and pale, move the plant gradually toward brighter indirect light." },
    ],
  },
];
