# X Post Metrics App – AI Agent Prompt

You are an expert Next.js/TypeScript developer building a tiny **“X Post Metrics”** web app.

## Goal

Build a Next.js (App Router) app deployed on Vercel where a user pastes an X (Twitter) post URL in the frontend, clicks a button, and the app calls a serverless route (`app/api/scrape/route.ts`). That route will call an external headless-browser/scraping service (for example: Browserless, Playwright-as-a-service, or a generic HTML-render API) to fetch the **rendered HTML** of the X post, extract metrics (likes, reposts/retweets, quote posts, replies, views/impressions **if present**), and return them as JSON. The frontend then shows the metrics.

---

## Requirements

### 1. Tech stack

- Next.js 14+ with App Router
- TypeScript
- Vercel-friendly (serverless) route handlers
- Use `fetch` on the server to call the external scraping endpoint

### 2. Flow

**Frontend page (`app/page.tsx`):**

- Input for the X post URL.
- “Get metrics” button.
- On submit, POSTs to `/api/scrape`.
- Shows loading and error states.
- Displays returned metrics in a small card/grid: **views, likes, reposts, quotes, replies**.
- If a field is missing, display `—`.

**Backend route (`app/api/scrape/route.ts`):**

- Accepts JSON body:
  ```json
  { "url": "https://x.com/..." }
  ```
- Validates it’s an X/Twitter URL. If not, respond with `400`.
- Reads scraping endpoint + key from environment variables (e.g. `process.env.SCRAPER_ENDPOINT`, `process.env.SCRAPER_KEY`).
- Calls the external **rendering/scraping** API with the target X URL.
- Receives rendered HTML.
- Parses the HTML to extract:
  - likes
  - reposts (retweets)
  - quote posts
  - replies
  - views (if present)
- Returns JSON of the form:
  ```json
  {
    "url": "https://x.com/.../status/...",
    "likes": 123,
    "reposts": 10,
    "quotes": 2,
    "replies": 5,
    "views": 2145
  }
  ```
- If a value can’t be found, set it to `null`.

### 3. Scraping assumptions

- **Do not scrape in the browser.** All scraping must be done server-side in the Vercel route.
- Assume the external scraping service returns the **rendered** HTML of the X post page.
- Implement a placeholder helper:
  ```ts
  function extractMetricsFromHtml(html: string): XPostMetrics { ... }
  ```
  This function should:
  - document which DOM selectors or text patterns we expect,
  - be easy to update when X changes its DOM.
- Add comments noting that X’s DOM is brittle and may change.

### 4. Security

- Never expose scraper API keys to the client.
- All secrets must be read from `process.env` on the server route only.
- Frontend must not contain hard-coded secrets.

### 5. Error handling

- If scraping fails, return:
  ```json
  { "error": "Could not fetch metrics" }
  ```
  with HTTP 500.
- Frontend should show a friendly message like:
  > “Couldn’t read that post. Try another link.”
- If the URL is invalid, return HTTP 400 with a clear JSON error.

### 6. Nice-to-have

- Normalize X URLs (accept both `https://x.com/...` and `https://twitter.com/...`) into a canonical form before sending to the scraper.
- Basic URL validation on the server.
- Minimal styling for the result cards.

---

## What to Output

The agent must output:

1. **`app/page.tsx`** (or `app/(main)/page.tsx`) – a React component that:
   - renders the form,
   - calls `/api/scrape`,
   - shows loading/error,
   - renders the metrics.

2. **`app/api/scrape/route.ts`** – a serverless route that:
   - validates the URL,
   - calls the external scraping endpoint (from env vars),
   - parses HTML via `extractMetricsFromHtml`,
   - returns metrics JSON.

3. **TypeScript types**, e.g.:
   ```ts
   type XPostMetrics = {
     url: string;
     likes: number | null;
     reposts: number | null;
     quotes: number | null;
     replies: number | null;
     views: number | null;
   };
   ```

4. **Env var instructions** (in comments) for Vercel:
   - `SCRAPER_ENDPOINT=<your-scraper-url>`
   - `SCRAPER_KEY=<your-api-key>`

5. **Notes** in comments on:
   - which HTML selectors are used,
   - that X may change DOM,
   - how to update `extractMetricsFromHtml`.

---

## Sample Structure (for the agent to follow)

```ts
// app/api/scrape/route.ts
import { NextRequest, NextResponse } from 'next/server';

type XPostMetrics = {
  url: string;
  likes: number | null;
  reposts: number | null;
  quotes: number | null;
  replies: number | null;
  views: number | null;
};

export async function POST(req: NextRequest) {
  const { url } = await req.json();

  if (!url || !isXUrl(url)) {
    return NextResponse.json({ error: 'Invalid X/Twitter URL' }, { status: 400 });
  }

  // Call external scraper (HTML render API)
  const html = await fetchRenderedHtml(url);

  if (!html) {
    return NextResponse.json({ error: 'Could not fetch metrics' }, { status: 500 });
  }

  const metrics = extractMetricsFromHtml(html);
  return NextResponse.json(metrics);
}

// TODO: implement isXUrl, fetchRenderedHtml, extractMetricsFromHtml
```

```tsx
// app/page.tsx
'use client';

import React, { useState } from 'react';

export default function HomePage() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setData(null);

    const res = await fetch('/api/scrape', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    const json = await res.json();

    if (!res.ok) {
      setError(json.error || 'Something went wrong');
    } else {
      setData(json);
    }

    setLoading(false);
  }

  return (
    <main className="min-h-screen flex flex-col items-center p-6 gap-6">
      <h1 className="text-2xl font-bold">X Post Metrics</h1>
      <form onSubmit={handleSubmit} className="flex gap-2 w-full max-w-lg">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://x.com/username/status/123..."
          className="flex-1 border rounded px-3 py-2"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-black text-white px-4 py-2 rounded"
        >
          {loading ? 'Loading...' : 'Get metrics'}
        </button>
      </form>
      {error && <p className="text-red-500">{error}</p>}
      {data && (
        <div className="grid grid-cols-2 gap-4 max-w-lg w-full">
          <Metric label="Views" value={data.views} />
          <Metric label="Likes" value={data.likes} />
          <Metric label="Reposts" value={data.reposts} />
          <Metric label="Quotes" value={data.quotes} />
          <Metric label="Replies" value={data.replies} />
        </div>
      )}
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="border rounded p-3">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-xl font-semibold">{value ?? '—'}</p>
    </div>
  );
}
```

---

## Notes for the Agent

- Assume the scraping service exists and returns HTML; focus on wiring and types.
- Keep the code clean and idiomatic.
- Add comments where assumptions are made.
- Do **not** expose secrets in the client.
