import test from "node:test";
import assert from "node:assert/strict";
import { rank, createHandler } from "../api/fallback.js";
const original = {
  id: "h9viOGCwYZU",
  snippet: { title: "NIKI - Backburner (Lyrics)", channelTitle: "Music" },
};
const cand = (id, title) => ({
  id: { videoId: id },
  snippet: { title, channelTitle: "NIKI" },
});
const tracks = [
  cand(original.id, "NIKI - Backburner"),
  cand("11111111111", "Backburner (Live)"),
  cand("22222222222", "Backburner (Slowed)"),
  cand("33333333333", "Backburner (Official Audio)"),
  cand("44444444444", "Backburner Remix"),
  cand("55555555555", "Backburner Cover"),
  cand("66666666666", "Oceans"),
  cand("77777777777", "NIKI - Backburner Lyrics"),
];
test("matches artist and song, excludes the source and variants", () => {
  assert.deepEqual(
    rank(original, tracks).map((x) => x.id),
    ["33333333333", "77777777777", "11111111111"],
  );
});
test("includes a separate live performance after three blocked studio versions", () => {
  const live = cand(
    "E5SFgaCNpIo",
    "50on50: NIKI &quot;Backburner&quot; Live at the Los Angeles Memorial Coliseum",
  );
  live.snippet.channelTitle = "50on50";
  const result = rank(original, [
    live,
    ...tracks,
    cand("88888888888", "NIKI - Backburner (Music Video)"),
  ]);
  assert.equal(result.length, 4);
  assert.equal(result.at(-1).id, "E5SFgaCNpIo");
  assert.equal(result.at(-1).live, true);
  assert.ok(result.at(-1).title.includes('"Backburner"'));
});
const ask = async (h, id = original.id) => {
  let result;
  await h(
    { url: "/?id=" + id, method: "GET", headers: { "x-sonora": "fallback" } },
    {
      setHeader() {},
      end(r) {
        result = JSON.parse(r);
      },
    },
  );
  return result;
};
test("server only, cached and filtered", async () => {
  let calls = 0;
  const h = createHandler(
    () => "test-key",
    async (url, opt) => {
      calls++;
      assert.equal(opt.headers["X-Goog-Api-Key"], "test-key");
      if (calls === 2)
        for (const k of ["videoEmbeddable", "videoSyndicated"])
          assert.equal(url.searchParams.get(k), "true");
      return {
        ok: true,
        json: () => ({ items: calls === 1 ? [original] : tracks }),
      };
    },
  );
  assert.equal((await ask(h, "bad")).error, "invalid");
  assert.equal((await ask(h)).candidates.length, 3);
  assert(!JSON.stringify(await ask(h)).includes("test-key"));
  assert.equal(calls, 2);
  assert.equal((await ask(createHandler(() => null))).error, "setup");
});
