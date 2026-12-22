import test from "node:test";
import assert from "node:assert/strict";

const {
  cleanSubmissionUrl,
  extractDomain,
  generateSubmissionToken,
  hashSubmissionToken,
  isPlausibleSubmissionToken,
  normalizeEmail,
  normalizeListingTier,
} = await import("../src/lib/directorySubmissionToken.ts");

const { assertPublicHostname } = await import("../src/lib/siteMetadata.ts");
const { persistSubmissionWithRollback } = await import("../src/lib/directorySubmissions.ts");
const { verifyTurnstile } = await import("../src/lib/turnstile.ts");

test("cleanSubmissionUrl prepends https and strips tracking parameters", () => {
  assert.equal(
    cleanSubmissionUrl("stripe.com/?utm_source=twitter&utm_campaign=launch&ref=ph"),
    "https://stripe.com",
  );
  assert.equal(
    cleanSubmissionUrl("https://app.acme.io/pricing?plan=pro&fbclid=12345"),
    "https://app.acme.io/pricing?plan=pro",
  );
  assert.equal(extractDomain("https://www.Stripe.com/docs"), "stripe.com");
});

test("submission tokens are hashed via SHA-256 and validated before lookup", () => {
  const { rawToken, tokenHash, expiresAt } = generateSubmissionToken();
  assert.ok(isPlausibleSubmissionToken(rawToken));
  assert.equal(tokenHash, hashSubmissionToken(rawToken));
  assert.notEqual(tokenHash, rawToken);
  assert.ok(expiresAt.getTime() > Date.now());
  assert.equal(isPlausibleSubmissionToken("short"), false);
});

test("email and listing tier normalization accept guest variants safely", () => {
  assert.equal(normalizeEmail(" Founder@Tool.IO "), "founder@tool.io");
  assert.equal(normalizeEmail("not-an-email"), null);
  assert.equal(normalizeListingTier("paid"), "paid");
  assert.equal(normalizeListingTier("paid_no_badge"), "paid");
  assert.equal(normalizeListingTier("free_badge"), "free");
  assert.equal(normalizeListingTier("anything-else"), "free");
});

test("assertPublicHostname rejects loopback, localhost, and private/metadata IPs", () => {
  for (const blocked of [
    "127.0.0.1",
    "10.0.0.5",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",
    "localhost",
    "::1",
    "api.internal",
  ]) {
    assert.throws(() => assertPublicHostname(blocked), /not reachable/i);
  }
});

test("persistSubmissionWithRollback deletes uploaded R2 URLs when DB insert fails", async () => {
  const cleaned = [];
  const fakePool = {
    async query() {
      throw new Error("simulated db insert failure");
    },
  };

  await assert.rejects(
    () =>
      persistSubmissionWithRollback({
        slug: "broken-tool",
        fields: {
          name: "Broken Tool",
          tagline: "Test",
          description: "Test description",
          category_id: 1,
          subcategory: "Automation",
          pricing_type: "free",
          pricing_summary: "Free",
          website_url: "https://example.com",
          screenshots: ["https://cdn.example.com/directory/screenshots/s1.webp"],
          highlights: ["Fast"],
          who_its_for: ["Founders"],
          limitations: ["Beta"],
          quick_details: [],
        },
        logoUrl: "https://cdn.example.com/directory/logos/logo.webp",
        screenshotAlts: {},
        listingTier: "free",
        submitterEmail: "founder@example.com",
        submitterName: null,
        userId: null,
        tokenHash: "abc123",
        tokenExpiresAt: new Date(Date.now() + 86_400_000),
        uploadedUrls: [
          "https://cdn.example.com/directory/logos/logo.webp",
          "https://cdn.example.com/directory/screenshots/s1.webp",
        ],
        queryRunner: fakePool,
        cleanupAsset: async (url) => {
          cleaned.push(url);
        },
      }),
    /simulated db insert failure/,
  );

  assert.deepEqual(cleaned, [
    "https://cdn.example.com/directory/logos/logo.webp",
    "https://cdn.example.com/directory/screenshots/s1.webp",
  ]);
});

test("verifyTurnstile fails closed in production when key/token are missing", async () => {
  const prevSecret = process.env.TURNSTILE_SECRET_KEY;
  const prevSite = process.env.TURNSTILE_SITE_KEY;
  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    assert.equal(await verifyTurnstile(undefined), false);
    assert.equal(await verifyTurnstile(""), false);

    delete process.env.TURNSTILE_SECRET_KEY;
    process.env.TURNSTILE_SITE_KEY = "test-site-key";
    process.env.NODE_ENV = "production";
    assert.equal(await verifyTurnstile("any-token"), false);
  } finally {
    if (prevSecret === undefined) delete process.env.TURNSTILE_SECRET_KEY;
    else process.env.TURNSTILE_SECRET_KEY = prevSecret;
    if (prevSite === undefined) delete process.env.TURNSTILE_SITE_KEY;
    else process.env.TURNSTILE_SITE_KEY = prevSite;
    process.env.NODE_ENV = prevEnv;
  }
});
