const videoId = /^[\w-]{11}$/;
const noise =
  /\b(official|music|video|audio|visuali[sz]er|lyrics?|explicit|hd|4k|hq|mv|topic)\b/gi;
const variant =
  /\b(covers?|remix(?:es)?|slowed|reverb|sped up|speed up|nightcore|karaoke|instrumental|reaction|tutorial|mashup|8d|loop|acoustic|extended|translation|terjemahan|hours?|pitch(?:ed)?)\b/i;
function clean(s) {
  return s
    .replace(/&amp;|&#39;|&quot;|&lt;|&gt;/g, " ")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
const words = (s) => [
  ...new Set(clean(s).replace(noise, "").split(/\s+/).filter(Boolean)),
];
export function identity(snippet) {
  const title = snippet.title
    .replace(
      /\s*[\[(](?:official|music video|audio|visualizer|lyrics?|hd|4k)[^\])]*[\])]/gi,
      " ",
    )
    .trim();
  let tokens = words(title);
  if (!/\s[-–—|]\s/.test(title) && !variant.test(clean(snippet.channelTitle))) {
    const artist = words(snippet.channelTitle.replace(/vevo$/i, ""));
    if (
      artist.length &&
      artist.length <= 4 &&
      !artist.some((w) => tokens.includes(w))
    )
      tokens = [...artist, ...tokens];
  }
  return tokens;
}
export function rank(original, items) {
  const required = identity(original.snippet);
  if (!required.length) return [];
  const results = [];
  for (const t of items) {
    const id = t.id?.videoId,
      s = t.snippet;
    if (
      !videoId.test(id) ||
      id === original.id ||
      !s ||
      s.liveBroadcastContent === "live" ||
      results.some((x) => x.id === id)
    )
      continue;
    const text = clean(s.title),
      channel = clean(s.channelTitle.replace(/vevo$/i, ""));
    const all = new Set(words(text + " " + channel));
    if (variant.test(text) || !required.every((w) => all.has(w))) continue;
    // A live session often includes a series prefix and a long venue name.
    const live = /\blive\b/.test(text);
    const core = live
      ? text.replace(/\blive (at|from|in) .+$/, "").trim()
      : text;
    if (live && !required.every((w) => words(core + " " + channel).includes(w)))
      continue;
    const extra = words(core).filter(
      (w) => !required.includes(w) && w !== "live",
    );
    if (extra.length > 2) continue;
    const score =
      (/\blive\b/.test(text) ? -40 : 0) +
      (s.channelId && s.channelId === original.snippet.channelId ? 6 : 0) +
      (/official audio/.test(text) || / - Topic$/i.test(s.channelTitle)
        ? 20
        : /official music video/.test(text)
          ? 16
          : /lyric/.test(text)
            ? 9
            : 5) -
      extra.length;
    const title = s.title
      .replaceAll("&quot;", '"')
      .replaceAll("&#39;", "'")
      .replaceAll("&amp;", "&");
    results.push({ id, title, channel: s.channelTitle, score, live });
  }
  const choices = results
    .filter((x) => !x.live)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  const performance =
    results.find((x) => x.live && !/ - Topic$/i.test(x.channel)) ||
    results.find((x) => x.live);
  if (performance) choices.push(performance);
  return choices.map(({ score, ...rest }) => rest);
}
export function createHandler(key, request = fetch) {
  const cache = new Map(),
    pending = new Map();
  let start = 0,
    uses = 0;
  async function call(endpoint, params, secret) {
    const url = new URL("https://www.googleapis.com/youtube/v3/" + endpoint);
    url.search = new URLSearchParams(params);
    const response = await request(url, {
      headers: { "X-Goog-Api-Key": secret },
      signal: AbortSignal.timeout(8000),
    });
    const result = await response.json();
    if (!response.ok) {
      const reason = result.error?.errors?.[0]?.reason || "";
      throw new Error(
        /quota|rateLimit|dailyLimit/i.test(reason) || response.status === 429
          ? "quota"
          : response.status === 403 || response.status === 400
            ? "credentials"
            : "unavailable",
      );
    }
    return result.items || [];
  }
  async function find(id, secret) {
    const [source] = await call("videos", { part: "snippet", id }, secret);
    if (!source) return { candidates: [] };
    const query = identity(source.snippet).join(" ");
    if (!query) return { candidates: [] };
    const items = await call(
      "search",
      {
        part: "snippet",
        type: "video",
        q: query,
        maxResults: "25",
        videoEmbeddable: "true",
        videoSyndicated: "true",
      },
      secret,
    );
    return { original: source.snippet.title, candidates: rank(source, items) };
  }
  return async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    const send = (code, data) => {
      res.statusCode = code;
      res.end(JSON.stringify(data));
    };
    if (
      req.method !== "GET" ||
      req.headers["x-sonora"] !== "fallback" ||
      (req.headers["sec-fetch-site"] &&
        req.headers["sec-fetch-site"] !== "same-origin")
    )
      return send(403, { error: "forbidden" });
    const id = new URL(req.url, "http://localhost").searchParams.get("id");
    if (!videoId.test(id)) return send(400, { error: "invalid" });
    const secret = key();
    if (!secret) return send(503, { error: "setup" });
    const now = Date.now(),
      hit = cache.get(id);
    if (hit && hit.expires > now) return send(200, hit.data);
    if (now - start >= 60000) {
      uses = 0;
      start = now;
    }
    if (!pending.has(id)) {
      if (++uses > 6) return send(429, { error: "quota" });
      pending.set(
        id,
        find(id, secret)
          .then((data) => {
            if (cache.size >= 100) cache.delete(cache.keys().next().value);
            cache.set(id, { data, expires: Date.now() + 900000 });
            return data;
          })
          .finally(() => pending.delete(id)),
      );
    }
    try {
      return send(200, await pending.get(id));
    } catch (e) {
      return send(503, {
        error: ["credentials", "quota"].includes(e.message)
          ? e.message
          : "unavailable",
      });
    }
  };
}
export default createHandler(() => process.env.YOUTUBE_API_KEY);
