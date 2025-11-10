# X Post Metrics

A Next.js application that extracts and displays engagement metrics from X (Twitter) posts.

## Features

- Extract metrics from any public X/Twitter post
- Display views, likes, reposts, quotes, and replies
- Server-side scraping to protect API keys
- Clean, responsive UI built with Tailwind CSS
- Deployed on Vercel

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- An account with a scraping service (e.g., Browserless, Playwright Cloud, or similar)

### Installation

1. Clone this repository:
   ```bash
   git clone <your-repo-url>
   cd x-tool
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.local.example .env.local
   ```

4. Edit `.env.local` and add your scraping service credentials:
   ```
   SCRAPER_ENDPOINT=https://your-scraper-service.com/api/render
   SCRAPER_KEY=your-api-key-here
   ```

### Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Building for Production

```bash
npm run build
npm start
```

## Deployment on Vercel

1. Push your code to a Git repository (GitHub, GitLab, or Bitbucket)

2. Import your project in Vercel:
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your repository
   - Vercel will auto-detect Next.js

3. Add environment variables in Vercel:
   - Go to your project Settings → Environment Variables
   - Add `SCRAPER_ENDPOINT` and `SCRAPER_KEY`
   - Apply to Production, Preview, and Development environments

4. Deploy!

## How It Works

1. **Frontend** (`app/page.tsx`): User enters an X post URL
2. **API Route** (`app/api/scrape/route.ts`):
   - Validates the URL
   - Calls external scraping service to get rendered HTML
   - Extracts metrics using regex patterns
   - Returns JSON response
3. **Frontend**: Displays the metrics in a card grid

## Important Notes

### Scraping Service Configuration

The app requires an external scraping service to fetch rendered HTML. You'll need to adjust the `fetchRenderedHtml` function in `app/api/scrape/route.ts` based on your service's API:

```typescript
// Example for Browserless
const response = await fetch(scraperEndpoint, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${scraperKey}`,
  },
  body: JSON.stringify({
    url,
    waitFor: 3000,
  }),
});
```

### Updating Metrics Extraction

X/Twitter frequently changes their HTML structure. If metrics stop working:

1. Open an X post in your browser
2. Inspect the HTML structure of metric buttons
3. Update the regex patterns in `extractMetricsFromHtml` function
4. Test with multiple posts

See detailed comments in `app/api/scrape/route.ts` for guidance.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Deployment**: Vercel (serverless)

## Security

- All API keys are stored in environment variables
- Scraping happens server-side only
- No client-side exposure of credentials
- URL validation prevents malicious inputs

## License

MIT
