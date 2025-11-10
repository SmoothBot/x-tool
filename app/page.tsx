'use client';

import React, { useState } from 'react';
import type { XPostMetrics, ErrorResponse, BulkScrapeResponse } from './types';

export default function HomePage() {
  const [urls, setUrls] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bulkData, setBulkData] = useState<BulkScrapeResponse | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setBulkData(null);

    try {
      // Parse URLs from textarea (one per line)
      const urlList = urls
        .split('\n')
        .map(u => u.trim())
        .filter(u => u.length > 0);

      if (urlList.length === 0) {
        setError('Please enter at least one URL');
        setLoading(false);
        return;
      }

      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls: urlList }),
      });

      const json = await res.json();

      if (!res.ok) {
        const errorData = json as ErrorResponse;
        setError(errorData.error || 'Something went wrong');
      } else {
        setBulkData(json as BulkScrapeResponse);
      }
    } catch (err) {
      setError("Couldn't read those posts. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 gap-6 bg-gradient-to-b from-gray-50 to-gray-100">
      <div className="w-full max-w-4xl space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold text-gray-900">X Post Metrics</h1>
          <p className="text-gray-600">
            Analyze engagement metrics for X (Twitter) posts - one or many at once
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            value={urls}
            onChange={(e) => setUrls(e.target.value)}
            placeholder="Paste X post URLs here (one per line)&#10;https://x.com/username/status/123...&#10;https://x.com/username/status/456..."
            rows={5}
            className="w-full border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-black focus:border-transparent font-mono text-sm"
            disabled={loading}
          />
          <button
            type="submit"
            disabled={loading || !urls.trim()}
            className="w-full bg-black text-white px-6 py-3 rounded-lg font-medium hover:bg-gray-800 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? 'Loading...' : 'Analyze Posts'}
          </button>
        </form>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg">
            {error}
          </div>
        )}

        {bulkData && (
          <div className="space-y-6">
            {/* Totals Card */}
            <div className="bg-gradient-to-br from-blue-500 to-blue-700 text-white rounded-lg shadow-xl p-6">
              <h2 className="text-2xl font-bold mb-4">Total Metrics</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <TotalMetric label="Views" value={bulkData.totals.views} />
                <TotalMetric label="Likes" value={bulkData.totals.likes} />
                <TotalMetric label="Reposts" value={bulkData.totals.reposts} />
                <TotalMetric label="Quotes" value={bulkData.totals.quotes} />
                <TotalMetric label="Replies" value={bulkData.totals.replies} />
              </div>
              <div className="mt-4 pt-4 border-t border-blue-400 text-sm">
                <p>
                  {bulkData.summary.successful} of {bulkData.summary.total} posts analyzed successfully
                  {bulkData.summary.failed > 0 && ` (${bulkData.summary.failed} failed)`}
                </p>
              </div>
            </div>

            {/* Individual Posts */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-gray-900">Individual Posts</h2>
              {bulkData.posts.map((post, index) => (
                <div key={index} className="bg-white rounded-lg shadow p-4 space-y-3">
                  <a
                    href={post.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-sm break-all block"
                  >
                    {post.url}
                  </a>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    <Metric label="Views" value={post.views} />
                    <Metric label="Likes" value={post.likes} />
                    <Metric label="Reposts" value={post.reposts} />
                    <Metric label="Quotes" value={post.quotes} />
                    <Metric label="Replies" value={post.replies} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <footer className="text-center text-sm text-gray-500 mt-8">
        Built with Next.js · Deployed on Vercel
      </footer>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="border border-gray-200 rounded-lg p-3 bg-gray-50 hover:bg-gray-100 transition-colors">
      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">
        {label}
      </p>
      <p className="text-lg font-bold text-gray-900 mt-1">
        {value !== null ? value.toLocaleString() : '—'}
      </p>
    </div>
  );
}

function TotalMetric({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-white bg-opacity-20 rounded-lg p-4">
      <p className="text-xs font-medium text-blue-100 uppercase tracking-wide">
        {label}
      </p>
      <p className="text-3xl font-bold mt-1">
        {value.toLocaleString()}
      </p>
    </div>
  );
}
