import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  // /scan needs login, so Google can only see the home page
  return [
    { url: SITE_URL, changeFrequency: "weekly", priority: 1 },
  ];
}
