export default defineNuxtConfig({
  ssr: false,
  devtools: { enabled: false },
  experimental: { appManifest: false },
  app: {
    head: {
      title: "chobo | 帳簿を、見やすく。",
      htmlAttrs: { lang: "ja" },
      meta: [
        {
          "http-equiv": "Content-Security-Policy",
          content:
            "default-src 'self'; connect-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
        },
      ],
    },
  },
  modules: ["@nuxt/ui"],
  css: [
    "~/assets/css/main.css",
    "~/assets/css/color-schemes.css",
    "~/assets/css/design-tokens.css",
    "~/assets/css/design-system.css",
  ],
  ui: {
    fonts: false,
  },
  icon: {
    fallbackToApi: false,
    clientBundle: {
      scan: true,
    },
  },
  compatibilityDate: "2026-12-26",
});
