import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/$",
          "/features",
          "/pricing",
          "/about",
          "/faq",
          "/contact",
          "/privacy",
          "/terms",
          "/cookies",
          "/refund",
          "/sign-in",
          "/sign-up",
        ],
        // "/" is shared between the public landing page (signed out) and the private
        // app (signed in) - the app itself has no separate indexable routes to disallow.
        disallow: ["/api/"],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
