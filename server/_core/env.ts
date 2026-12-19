// Platform values are read at use time. See the Webdev service/authentication skills.
export const ENV = {
  get appId() { return process.env.MANUS_PROJECT_ID ?? ""; },
  get cookieSecret() { return process.env.MANUS_JWT_SECRET ?? ""; },
  get databaseUrl() { return process.env.DATABASE_URL ?? ""; },
  get oAuthServerUrl() { return process.env.MANUS_OAUTH_API_URL ?? ""; },
  // Preserve the legacy hint when supplied; otherwise roles remain application data.
  get ownerOpenId() { return process.env.OWNER_OPEN_ID ?? ""; },
  get isProduction() { return process.env.NODE_ENV === "production"; },
  get trustProxy() { return process.env.TRUST_PROXY === "true"; },
  get exposeLocalAuthTokens() {
    return process.env.NODE_ENV !== "production" && process.env.EXPOSE_LOCAL_AUTH_TOKENS === "true";
  },
  get forgeApiUrl() { return process.env.MANUS_API_URL ?? ""; },
  get forgeApiKey() { return process.env.MANUS_API_KEY ?? ""; },
  get allowedOrigins() {
    return (process.env.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map(value => value.trim())
      .filter(value => value.length > 0);
  },
};
