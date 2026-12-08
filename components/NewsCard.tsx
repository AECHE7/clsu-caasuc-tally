import type { NewsItem } from "@/lib/sheets";
import { IconExternal } from "./Icons";

export const COLLEGIAN_FB_URL = "https://www.facebook.com/CLSUCollegianOfficial";

function formatStamp(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  });
}

export default function NewsCard({ item }: { item: NewsItem }) {
  const stamp = formatStamp(item.at);
  return (
    <article className="news-card rise-card">
      {item.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={item.imageUrl}
          alt={item.title}
          className="news-thumb"
          loading="lazy"
        />
      )}
      <div className="news-body">
        <div className="news-meta">
          <span className="pill">{item.source}</span>
          {stamp && <span className="muted">{stamp} PHT</span>}
        </div>
        <h3>{item.title}</h3>
        {item.summary && <p>{item.summary}</p>}
        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="news-read-link"
          >
            <span>Read full update</span>
            <IconExternal size={13} />
          </a>
        )}
      </div>
    </article>
  );
}
