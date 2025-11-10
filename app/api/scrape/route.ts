import { NextRequest, NextResponse } from 'next/server';
import type { XPostMetrics, ScrapeRequest, ErrorResponse, BulkScrapeResponse } from '@/app/types';

/**
 * POST /api/scrape
 *
 * Accepts either a single X/Twitter post URL or an array of URLs.
 * For multiple URLs, returns individual metrics plus aggregated totals.
 *
 * Request body:
 * - { "url": "..." } - Single URL
 * - { "urls": ["...", "..."] } - Multiple URLs
 *
 * Environment variables required:
 * - SCRAPER_ENDPOINT: URL of the external scraping/rendering service
 * - SCRAPER_KEY: API key for the scraping service
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as ScrapeRequest;
    const { url, urls } = body;

    // Handle single URL (backward compatible)
    if (url && !urls) {
      return handleSingleUrl(url);
    }

    // Handle multiple URLs
    if (urls && Array.isArray(urls)) {
      return handleMultipleUrls(urls);
    }

    return NextResponse.json(
      { error: 'Please provide either "url" or "urls" parameter' } as ErrorResponse,
      { status: 400 }
    );
  } catch (error) {
    console.error('Scrape API error:', error);
    return NextResponse.json(
      { error: 'Could not fetch metrics' } as ErrorResponse,
      { status: 500 }
    );
  }
}

/**
 * Handles scraping a single URL
 */
async function handleSingleUrl(url: string) {
  // Validate the URL
  if (!isXUrl(url)) {
    return NextResponse.json(
      { error: 'Invalid X/Twitter URL' } as ErrorResponse,
      { status: 400 }
    );
  }

  // Normalize the URL (convert twitter.com to x.com)
  const normalizedUrl = normalizeXUrl(url);

  // Fetch rendered HTML from external scraping service
  const html = await fetchRenderedHtml(normalizedUrl);

  if (!html) {
    return NextResponse.json(
      { error: 'Could not fetch metrics' } as ErrorResponse,
      { status: 500 }
    );
  }

  // Extract metrics from the HTML
  const metrics = extractMetricsFromHtml(html, normalizedUrl);

  return NextResponse.json(metrics);
}

/**
 * Handles scraping multiple URLs sequentially with retry logic
 */
async function handleMultipleUrls(urls: string[]) {
  if (urls.length === 0) {
    return NextResponse.json(
      { error: 'URLs array is empty' } as ErrorResponse,
      { status: 400 }
    );
  }

  if (urls.length > 20) {
    return NextResponse.json(
      { error: 'Maximum 20 URLs allowed per request' } as ErrorResponse,
      { status: 400 }
    );
  }

  // Validate and normalize all URLs
  const validUrls = urls.filter(url => isXUrl(url));

  if (validUrls.length === 0) {
    return NextResponse.json(
      { error: 'No valid X/Twitter URLs provided' } as ErrorResponse,
      { status: 400 }
    );
  }

  const normalizedUrls = validUrls.map(normalizeXUrl);

  // Scrape URLs sequentially with retry logic
  const results: (XPostMetrics | null)[] = [];

  for (const url of normalizedUrls) {
    const result = await scrapeWithRetry(url, 3);
    results.push(result);

    // Small delay between requests to avoid rate limits
    if (result !== null) {
      await sleep(1000); // 1 second delay between successful requests
    }
  }

  // Filter out failed requests
  const successfulResults = results.filter((r): r is XPostMetrics => r !== null);

  // Calculate totals
  const totals = {
    views: 0,
    likes: 0,
    reposts: 0,
    quotes: 0,
    replies: 0,
  };

  successfulResults.forEach(post => {
    totals.views += post.views ?? 0;
    totals.likes += post.likes ?? 0;
    totals.reposts += post.reposts ?? 0;
    totals.quotes += post.quotes ?? 0;
    totals.replies += post.replies ?? 0;
  });

  const response: BulkScrapeResponse = {
    posts: successfulResults,
    totals,
    summary: {
      total: normalizedUrls.length,
      successful: successfulResults.length,
      failed: normalizedUrls.length - successfulResults.length,
    },
  };

  return NextResponse.json(response);
}

/**
 * Scrapes a URL with retry logic
 * @param url - URL to scrape
 * @param maxRetries - Maximum number of retry attempts (default: 3)
 * @returns XPostMetrics or null if all retries failed
 */
async function scrapeWithRetry(url: string, maxRetries: number = 3): Promise<XPostMetrics | null> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Scraping ${url} (attempt ${attempt}/${maxRetries})`);

      const html = await fetchRenderedHtml(url);

      if (!html) {
        throw new Error('Failed to fetch HTML');
      }

      const metrics = extractMetricsFromHtml(html, url);
      console.log(`✓ Successfully scraped ${url}`);
      return metrics;

    } catch (error) {
      console.error(`✗ Attempt ${attempt}/${maxRetries} failed for ${url}:`, error);

      // If not the last attempt, wait before retrying
      if (attempt < maxRetries) {
        const delay = attempt * 2000; // Exponential backoff: 2s, 4s, 6s
        console.log(`  Retrying in ${delay/1000}s...`);
        await sleep(delay);
      }
    }
  }

  console.error(`Failed to scrape ${url} after ${maxRetries} attempts`);
  return null;
}

/**
 * Sleep utility function
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Validates if a URL is an X/Twitter post URL.
 * Accepts both x.com and twitter.com domains.
 */
function isXUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    const isValidDomain = parsed.hostname === 'x.com' ||
                         parsed.hostname === 'www.x.com' ||
                         parsed.hostname === 'twitter.com' ||
                         parsed.hostname === 'www.twitter.com';

    // Check if it's a status URL (contains /status/)
    const isStatusUrl = parsed.pathname.includes('/status/');

    return isValidDomain && isStatusUrl;
  } catch {
    return false;
  }
}

/**
 * Normalizes X/Twitter URLs to use x.com domain.
 * Converts https://twitter.com/... to https://x.com/...
 */
function normalizeXUrl(url: string): string {
  return url.replace('twitter.com', 'x.com').replace('www.x.com', 'x.com');
}

/**
 * Calls the external scraping service to fetch rendered HTML.
 *
 * This assumes the external service accepts a POST request with JSON body
 * containing the target URL and returns the rendered HTML.
 *
 * Adjust this function based on your specific scraping service's API.
 */
async function fetchRenderedHtml(url: string): Promise<string | null> {
  const scraperEndpoint = process.env.SCRAPER_ENDPOINT;
  const scraperKey = process.env.SCRAPER_KEY;
  const useMockData = process.env.USE_MOCK_DATA === 'true';

  // DEV MODE: Use mock data if environment variables are not set or if explicitly enabled
  if (useMockData || !scraperEndpoint || !scraperKey) {
    if (!useMockData) {
      console.warn('Missing SCRAPER_ENDPOINT or SCRAPER_KEY - using mock data for development');
    }
    return getMockXPostHtml();
  }

  try {
    // Browserless uses query parameter for authentication
    const apiUrl = `${scraperEndpoint}?token=${scraperKey}`;

    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url,
        // Wait for network to be idle and dynamic content to load
        waitForTimeout: 3000,
        gotoOptions: {
          waitUntil: 'networkidle2',
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Scraper API error:', response.status, response.statusText, errorText);
      return null;
    }

    // Browserless /content endpoint returns plain HTML text
    const html = await response.text();
    return html;
  } catch (error) {
    console.error('Error fetching rendered HTML:', error);
    return null;
  }
}

/**
 * Returns mock HTML for development/testing purposes.
 * This simulates the structure of an X post with aria-labels containing metrics.
 */
function getMockXPostHtml(): string {
  return `
    <!DOCTYPE html>
    <html>
      <body>
        <article>
          <div class="post-content">
            <p>This is a mock X post for testing.</p>
          </div>
          <div class="post-stats">
            <button aria-label="12,345 Views">
              <span>12.3K</span>
            </button>
            <button aria-label="Reply. 42 Replies">
              <span>42</span>
            </button>
            <button aria-label="Repost. 89 Reposts">
              <span>89</span>
            </button>
            <button aria-label="Quote. 15 Quotes">
              <span>15</span>
            </button>
            <button aria-label="Like. 567 Likes">
              <span>567</span>
            </button>
          </div>
        </article>
      </body>
    </html>
  `;
}

/**
 * Extracts metrics from the rendered HTML of an X post.
 *
 * IMPORTANT: X's DOM structure is brittle and changes frequently.
 *
 * X uses two patterns for metrics:
 * 1. Combined aria-label: "4 replies, 33 likes, 1003 views" (primary source)
 * 2. Individual button aria-labels: "33 Likes. Like" or "0 reposts. Repost"
 *
 * Current extraction strategy (as of Jan 2025):
 * - First tries to extract from combined aria-label
 * - Falls back to individual button aria-labels
 * - Individual buttons have format: "{number} {MetricName}. {ActionVerb}"
 *
 * HOW TO UPDATE:
 * 1. Run debug-html.js with a test URL to see current HTML structure
 * 2. Update regex patterns below based on actual aria-label formats
 * 3. Test with multiple posts
 */
function extractMetricsFromHtml(html: string, url: string): XPostMetrics {
  // Helper function to extract a number from text
  const extractNumber = (text: string): number | null => {
    // Handle K/M suffixes and commas
    const cleaned = text.replace(/,/g, '').toUpperCase();
    const match = cleaned.match(/([\d.]+)([KM])?/);
    if (!match) return null;

    let value = parseFloat(match[1]);
    if (match[2] === 'K') value *= 1000;
    if (match[2] === 'M') value *= 1000000;

    return Math.round(value);
  };

  // Initialize metrics
  let replies: number | null = null;
  let reposts: number | null = null;
  let likes: number | null = null;
  let quotes: number | null = null;
  let views: number | null = null;

  // Strategy 1: Look for combined aria-label (most reliable)
  // Pattern: aria-label="4 replies, 33 likes, 1003 views"
  const combinedMatch = html.match(/aria-label="([^"]*\breplies,.*\blikes,.*\bviews[^"]*)"/i);
  if (combinedMatch) {
    const combined = combinedMatch[1];

    // Extract replies
    const repliesMatch = combined.match(/(\d+[\d,]*)\s*replies/i);
    if (repliesMatch) replies = extractNumber(repliesMatch[1]);

    // Extract likes
    const likesMatch = combined.match(/(\d+[\d,]*)\s*likes/i);
    if (likesMatch) likes = extractNumber(likesMatch[1]);

    // Extract views
    const viewsMatch = combined.match(/(\d+[\d,]*)\s*views/i);
    if (viewsMatch) views = extractNumber(viewsMatch[1]);
  }

  // Strategy 2: Individual button aria-labels
  // Pattern: aria-label="33 Likes. Like" or aria-label="0 reposts. Repost"

  // Replies
  if (replies === null) {
    const repliesMatch = html.match(/aria-label="(\d+[\d,]*)\s+Replies?\.\s*Reply"/i);
    if (repliesMatch) replies = extractNumber(repliesMatch[1]);
  }

  // Reposts
  const repostsMatch = html.match(/aria-label="(\d+[\d,]*)\s+reposts?\.\s*Repost"/i);
  if (repostsMatch) reposts = extractNumber(repostsMatch[1]);

  // Likes
  if (likes === null) {
    const likesMatch = html.match(/aria-label="(\d+[\d,]*)\s+Likes?\.\s*Like"/i);
    if (likesMatch) likes = extractNumber(likesMatch[1]);
  }

  // Quotes
  const quotesMatch = html.match(/aria-label="(\d+[\d,]*)\s+quotes?\.\s*Quote"/i);
  if (quotesMatch) quotes = extractNumber(quotesMatch[1]);

  // Bookmarks (sometimes present)
  // Not extracting this but noting the pattern exists

  return {
    url,
    likes,
    reposts,
    quotes,
    replies,
    views,
  };
}
