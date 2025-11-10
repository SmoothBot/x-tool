# Scraper Service Setup Guide

This guide shows how to configure different scraping services with this app.

## Option 1: Browserless (Recommended)

**Sign up**: https://browserless.io
**Free trial**: Available
**Pricing**: From $50/month

### Setup:
1. Create account and get API key
2. Add to `.env.local`:
```bash
SCRAPER_ENDPOINT=https://chrome.browserless.io/content
SCRAPER_KEY=your-api-key-here
```

### Update route.ts:
The current code works, but you can optimize it:
```typescript
const response = await fetch(scraperEndpoint, {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${scraperKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ url }),
});
const html = await response.text(); // Browserless returns HTML as text
```

---

## Option 2: ScrapingBee

**Sign up**: https://scrapingbee.com
**Free trial**: 1000 API credits
**Pricing**: From $49/month (150k credits)

### Setup:
1. Get API key from dashboard
2. Add to `.env.local`:
```bash
SCRAPER_ENDPOINT=https://app.scrapingbee.com/api/v1/
SCRAPER_KEY=your-api-key-here
```

### Update route.ts fetchRenderedHtml:
```typescript
async function fetchRenderedHtml(url: string): Promise<string | null> {
  const scraperEndpoint = process.env.SCRAPER_ENDPOINT;
  const scraperKey = process.env.SCRAPER_KEY;
  const useMockData = process.env.USE_MOCK_DATA === 'true';

  if (useMockData || !scraperEndpoint || !scraperKey) {
    if (!useMockData) {
      console.warn('Missing credentials - using mock data');
    }
    return getMockXPostHtml();
  }

  try {
    // ScrapingBee uses GET with query params
    const apiUrl = new URL(scraperEndpoint);
    apiUrl.searchParams.set('api_key', scraperKey);
    apiUrl.searchParams.set('url', url);
    apiUrl.searchParams.set('render_js', 'true');
    apiUrl.searchParams.set('wait', '3000'); // Wait 3 seconds

    const response = await fetch(apiUrl.toString());

    if (!response.ok) {
      console.error('Scraper error:', response.status);
      return null;
    }

    return await response.text();
  } catch (error) {
    console.error('Error:', error);
    return null;
  }
}
```

---

## Option 3: Apify

**Sign up**: https://apify.com
**Free tier**: $5 credits/month
**Pricing**: From $49/month

### Setup:
1. Create an Actor or use Web Scraper actor
2. Get API token
3. Add to `.env.local`:
```bash
SCRAPER_ENDPOINT=https://api.apify.com/v2/acts/apify~web-scraper/run-sync-get-dataset-items
SCRAPER_KEY=your-api-token
```

### Update needed in route.ts for Apify's format

---

## Option 4: Self-Hosted (Free)

Run Browserless in Docker on your own server.

### Setup:
```bash
docker run -p 3001:3000 browserless/chrome
```

### In `.env.local`:
```bash
SCRAPER_ENDPOINT=http://localhost:3001/content
SCRAPER_KEY=any-string-will-work
```

**Note**: Not suitable for Vercel deployment (needs persistent server)

---

## Cost Comparison (per 1,000 requests)

| Service | Monthly Plan | JS Rendering Cost | Per 1k Requests |
|---------|--------------|-------------------|-----------------|
| Browserless | $50 | Included | ~$0.50 |
| ScrapingBee | $49 (150k credits) | 5 credits each | ~$1.63 |
| Apify | $49 | Varies by actor | ~$1-2 |
| Self-hosted | Free (+ server cost) | Free | Server cost only |

---

## Testing Without Scraper Service

No service needed for development! Just run:
```bash
npm run dev
```

The app automatically uses mock data when credentials aren't set.
