import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/ticket-code";

// /robots.txt — let search engines in, keep private pages out.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/t/", "/my-tickets", "/saved", "/login", "/register", "/forgot-password", "/reset-password"],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
