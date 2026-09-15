export const marketingImages = {
  hero: "/images/Hero Sections.webp",
  gallery: "/images/Event photo sharing made easy.webp",
  createEvent: "/images/Create your event.webp",
  shareWithGuests: "/images/share with your guest.webp",
  liveSlideshow: "/images/Display it all on a live slideshow.webp",
  enjoyMoments: "/images/Enjoy all captured moments.webp",
  socialProof: "/images/social proof.webp",
  comparison: "/images/We take event photo sharing seriously.webp",
  guestPhone: "/images/guest holding phone at the event.webp",
} as const;

export const marketingHowItWorksImages = [
  marketingImages.createEvent,
  marketingImages.shareWithGuests,
  marketingImages.liveSlideshow,
  marketingImages.enjoyMoments,
] as const;
