import "@fontsource-variable/nunito";
import "@fontsource-variable/fredoka";
import "./style.css";
import {
  Play,
  Pause,
  Layers,
  Heart,
  Plus,
  Search,
  ListMusic,
  AudioLines,
  Shuffle,
  SkipBack,
  SkipForward,
  Repeat,
  Volume2,
  VolumeX,
  ListEnd,
  X,
  Trash2,
  ListPlus,
  createIcons,
} from "lucide";
import { set, get, del, keys } from "idb-keyval";
const icons = {
  Play,
  Pause,
  Layers,
  Heart,
  Plus,
  Search,
  ListMusic,
  AudioLines,
  Shuffle,
  SkipBack,
  SkipForward,
  Repeat,
  Volume2,
  VolumeX,
  ListEnd,
  X,
  Trash2,
  ListPlus,
};
const $ = (s) => document.querySelector(s),
  id = (s) => document.getElementById(s);
const paint = () => createIcons({ icons });
const icon = (name) => '<i data-lucide="' + name + '"></i>';
const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const byId = (k) => songs.find((t) => t.id === k);
const audio = new Audio(),
  dialog = $("dialog"),
  content = id("content");
let stored = {};
try {
  stored = JSON.parse(localStorage.getItem("sonora-v1") || "{}");
} catch {}
const prefs = {
  favorites: [],
  lists: [],
  files: [],
  eq: [0, 0, 0, 0, 0],
  volume: 72,
  ...stored,
};
const persist = () => {
  try {
    localStorage.setItem("sonora-v1", JSON.stringify(prefs));
  } catch {
    toast("Browser storage unavailable");
  }
};
let timer;
function toast(t) {
  const n = id("status");
  (dialog.open ? dialog : document.body).append(n);
  n.textContent = t;
  n.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (n.hidden = true), 3500);
}
const songs = ["Night Drive", "Soft Focus", "Coastline"].map((name, i) => ({
  id: "demo" + i,
  name,
  artist: "Mira Vale",
  src: "/demo" + i + ".mp3",
  tone: [96, 26, 190][i],
}));
let current = songs[0],
  order = songs.map((t) => t.id),
  shuffled = false,
  repeating = false,
  playing = false;
let ctx,
  filters,
  analyser,
  bins,
  frame,
  previousVolume = 72;
const hz = [60, 250, 1000, 4000, 12000];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const bars = Array.from({ length: 40 }, (_, i) => {
  const b = document.createElement("i");
  b.rest = 20 + Math.sin(i * 0.56) ** 2 * 42 + Math.sin(i * 0.15) ** 2 * 32;
  b.style.height = b.rest + "%";
  id("wave").append(b);
  return b;
});
function graph() {
  if (!ctx) {
    ctx = new AudioContext();
    let node = ctx.createMediaElementSource(audio);
    filters = hz.map((f, i) => {
      const n = ctx.createBiquadFilter();
      n.type = i === 0 ? "lowshelf" : i === 4 ? "highshelf" : "peaking";
      n.frequency.value = f;
      n.gain.value = prefs.eq[i];
      node.connect(n);
      node = n;
      return n;
    });
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.8;
    bins = new Uint8Array(analyser.frequencyBinCount);
    node.connect(analyser);
    analyser.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
}
let last = 0;
function visualize(time) {
  if (!playing || document.hidden || reduced.matches || !analyser) return;
  frame = requestAnimationFrame(visualize);
  if (time - last < 33) return;
  last = time;
  analyser.getByteFrequencyData(bins);
  bars.forEach(
    (bar, i) =>
      (bar.style.height =
        14 +
        85 * (bins[Math.floor(2 * Math.pow(305, i / 40))] / 255) ** 1.5 +
        "%"),
  );
}
function syncVisual() {
  cancelAnimationFrame(frame);
  if (playing && !reduced.matches) frame = requestAnimationFrame(visualize);
  else bars.forEach((b) => (b.style.height = b.rest + "%"));
}
document.addEventListener("visibilitychange", syncVisual);
reduced.onchange = syncVisual;
function flip(on) {
  playing = on;
  document.body.classList.toggle("playing", on);
  id("play").innerHTML = icon(on ? "pause" : "play");
  id("play").setAttribute("aria-label", on ? "Pause" : "Play");
  paint();
  syncVisual();
}
audio.onplaying = () => flip(true);
audio.onpause = () => flip(false);
audio.onended = () => (repeating ? start() : move(1));
function clock(n) {
  return Number.isFinite(n)
    ? Math.floor(n / 60) + ":" + String(Math.floor(n % 60)).padStart(2, "0")
    : "0:00";
}
function fill(input) {
  input.style.setProperty("--fill", input.value + "%");
}
function progress() {
  const ratio = audio.duration ? audio.currentTime / audio.duration : 0;
  id("seek").value = ratio * 100;
  fill(id("seek"));
  id("elapsed").textContent = clock(audio.currentTime);
  id("duration").textContent = clock(audio.duration);
  id("arm").style.setProperty("--angle", ratio * 7 + "deg");
  bars.forEach((b, i) => b.classList.toggle("past", i < ratio * 40));
}
audio.ontimeupdate = audio.ondurationchange = progress;
id("seek").oninput = (e) => {
  if (Number.isFinite(audio.duration))
    audio.currentTime = (audio.duration * e.target.value) / 100;
  progress();
};
function volume(n) {
  if (n) previousVolume = n;
  prefs.volume = n;
  audio.volume = n / 100;
  id("vol").value = n;
  fill(id("vol"));
  id("mute").innerHTML = icon(n ? "volume-2" : "volume-x");
  id("mute").setAttribute("aria-label", n ? "Mute" : "Unmute");
  paint();
}
volume(prefs.volume);
id("vol").oninput = (e) => volume(+e.target.value);
id("vol").onchange = persist;
id("mute").onclick = () => {
  volume(audio.volume ? 0 : previousVolume);
  persist();
};
id("max").onclick = () => {
  volume(100);
  persist();
};
async function start() {
  if (current.yt) return;
  try {
    graph();
    await audio.play();
  } catch (e) {
    if (e.name !== "AbortError")
      toast("Cannot play this file. Try MP3, WAV or M4A.");
  }
}
function toggle() {
  if (!current.yt) audio.paused ? start() : audio.pause();
}
id("power").onclick = id("play").onclick = toggle;
const offset = (n) =>
  byId(order[(order.indexOf(current.id) + n + order.length) % order.length]);
function art(img, t) {
  img.src = t.cover || "/cover.svg";
  img.style.filter = t.cover ? "none" : "hue-rotate(" + (t.tone - 96) + "deg)";
}
function up() {
  const t = repeating && !current.yt ? current : offset(1);
  art($("#up img"), t);
  $("#up strong").textContent = t.name;
  $("#up small").textContent = t.artist;
}
function fav() {
  id("heart").setAttribute(
    "aria-pressed",
    prefs.favorites.includes(current.id),
  );
}
const frameTemplate = $("#video iframe").cloneNode(false);
let player,
  api,
  loadTimer,
  session = 0;
function youtubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!api)
    api = new Promise((resolve, reject) => {
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.onerror = () => {
        api = null;
        reject(new Error("YouTube API unavailable"));
      };
      document.head.append(script);
    });
  return api;
}
let searchController;
function mountVideo(t, alternatives = null, index = 0) {
  const ticket = ++session;
  searchController?.abort();
  const alt = alternatives?.[index];
  id("alternative").hidden = !alt;
  id("another").hidden = !alternatives?.[index + 1];
  id("another").onclick = () => mountVideo(t, alternatives, index + 1);
  if (alt)
    id("alternative").textContent =
      "Alternative " + (index + 1) + " · " + alt.title + " — " + alt.channel;
  clearTimeout(loadTimer);
  player?.destroy();
  player = null;
  id("video").replaceChildren();
  if (!t.yt) return;
  const message = (text, retry = false) => {
    if (ticket !== session) return;
    clearTimeout(loadTimer);
    id("ytMessage").textContent = text;
    id("retry").hidden = !retry;
  };
  const source = youtube(
    alt ? "https://www.youtube.com/watch?v=" + alt.id : t.url,
  );
  const originalId = new URL(t.url).searchParams.get("v");
  async function recover(code) {
    if (ticket !== session) return;
    if (alternatives) {
      if (alternatives[index + 1])
        return mountVideo(t, alternatives, index + 1);
      message("No more matching versions. Open the original on YouTube.", true);
      id("watch").href = "https://www.youtube.com/watch?v=" + originalId;
      id("music").href = t.url;
      return;
    }
    const prefix = "YouTube blocked embedded playback (" + code + "). ";
    message("Searching YouTube for another version…");
    searchController = new AbortController();
    try {
      const response = await fetch(
        "/api/fallback?id=" + encodeURIComponent(originalId),
        {
          headers: { "X-Sonora": "fallback" },
          signal: searchController.signal,
        },
      );
      const result = await response.json();
      if (ticket !== session) return;
      if (!response.ok) {
        const reasons = {
          setup: "Smart search needs a YouTube API key.",
          quota: "Search limit reached. Try again later.",
          credentials: "Check the YouTube Data API key and its restrictions.",
        };
        message(
          prefix +
            (reasons[result.error] || "Search is temporarily unavailable."),
          true,
        );
        return;
      }
      if (!result.candidates.length)
        return message(prefix + "No matching version found.", true);
      mountVideo(t, result.candidates, 0);
    } catch {
      message(prefix + "Could not reach search. Try again.", true);
    }
  }
  id("watch").href = source.url.replace("music.youtube.com", "www.youtube.com");
  id("music").href = source.url;
  id("retry").onclick = () => mountVideo(t);
  const frame = frameTemplate.cloneNode(false);
  const url = new URL(source.yt);
  url.searchParams.set("playsinline", "1");
  if (alt) url.searchParams.set("autoplay", "1");
  url.searchParams.set("enablejsapi", "1");
  url.searchParams.set("origin", location.origin);
  frame.src = url.href;
  message("Loading YouTube…");
  const fallback =
    "If playback fails, retry or open this video directly on YouTube.";
  loadTimer = setTimeout(() => message(fallback, true), 12000);
  youtubeAPI()
    .then((YT) => {
      if (ticket !== session) return;
      id("video").append(frame);
      let failed = false;
      player = new YT.Player(frame, {
        events: {
          onReady: () => {
            if (!failed)
              message(
                alt
                  ? "Alternative loaded. Press play if needed."
                  : "Press play in the YouTube player.",
              );
          },
          onAutoplayBlocked: () => {
            if (!failed) message("Press play to hear this version.");
          },
          onStateChange: ({ data }) => {
            if (data === 1) {
              failed = false;
              message("Playing on YouTube. Use the video controls.");
            }
            if (!failed && data === 2)
              message("Paused. Press play in the YouTube player.");
          },
          onError: ({ data }) => {
            if (ticket !== session || failed) return;
            failed = true;
            if (originalId && ([101, 150].includes(data) || alt)) {
              recover(data);
              return;
            }
            const errors = {
              2: "YouTube could not read this video link.",
              5: "This browser could not play the video.",
              100: "YouTube could not find the video. It may be private or removed.",
              101: "YouTube does not allow this video to play in Sonora.",
              150: "YouTube does not allow this video to play in Sonora.",
              153: "YouTube could not verify this site's identity.",
            };
            message(
              (errors[data] || "This video is unavailable in Sonora.") +
                " (" +
                data +
                ") Try opening it on YouTube.",
              true,
            );
          },
        },
      });
    })
    .catch(() => {
      if (ticket !== session) return;
      id("video").replaceChildren(frame);
      message(fallback, true);
    });
  // Keep the native player available even when the optional JS API stalls.
  setTimeout(() => {
    if (ticket === session && !frame.isConnected && !player)
      id("video").append(frame);
  }, 3000);
}
function select(t, auto = true) {
  audio.pause();
  flip(false);
  current = t;
  if (!order.includes(t.id)) order = songs.map((s) => s.id);
  id("title").textContent = t.name;
  id("title").classList.toggle("long", t.name.length > 14);
  id("artist").textContent = t.artist;
  id("now").textContent = t.yt ? "YouTube Music" : "Now playing";
  document.title = t.name + " · Sonora";
  document.documentElement.style.setProperty("--accent", t.tone ?? 96);
  art(id("label"), t);
  fav();
  up();
  const yt = !!t.yt;
  document.body.classList.toggle("youtube", yt);
  id("deck").hidden = yt;
  id("video").hidden = id("ytInfo").hidden = !yt;
  mountVideo(t);
  if (yt) {
    audio.removeAttribute("src");
    audio.load();
  } else {
    audio.src = t.src;
    audio.load();
    if (auto) start();
  }
  progress();
}
function move(n) {
  select(offset(n));
}
id("next").onclick = () => move(1);
id("up").onclick = () => select(repeating && !current.yt ? current : offset(1));
id("prev").onclick = () => {
  if (!current.yt && audio.currentTime > 3) audio.currentTime = 0;
  else move(-1);
};
function resetOrder(ids) {
  order = [...ids];
  if (shuffled) {
    order = order.filter((k) => k !== current.id);
    for (let i = order.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    order.unshift(current.id);
  }
  up();
}
let base = null;
id("shuffle").onclick = () => {
  shuffled = !shuffled;
  id("shuffle").setAttribute("aria-pressed", shuffled);
  resetOrder(base || songs.map((t) => t.id));
};
id("repeat").onclick = () => {
  repeating = !repeating;
  id("repeat").setAttribute("aria-pressed", repeating);
  up();
};
id("heart").onclick = () => {
  const s = new Set(prefs.favorites);
  if (s.has(current.id)) s.delete(current.id);
  else s.add(current.id);
  prefs.favorites = [...s];
  persist();
  fav();
};
function open(title, html) {
  $("h2").textContent = title;
  content.innerHTML = html;
  id("status").hidden = true;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  paint();
}
id("close").onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX < dialog.getBoundingClientRect().left)
    dialog.close();
};
id("home").onclick = () => window.scrollTo(0, 0);
const safeId = () =>
  crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
function collection(title, ids, list = null) {
  open(
    title,
    (title === "Library"
      ? '<input type="search" placeholder="Search songs or artists" aria-label="Search songs"><button class="clay" id="lists">Playlists</button>'
      : "") +
      '<div id="rows"></div>' +
      (list ? '<button id="deleteList">Delete playlist</button>' : ""),
  );
  function draw(q = "") {
    const tracks = ids
      .map(byId)
      .filter(
        (t) =>
          t &&
          (t.name + " " + t.artist).toLowerCase().includes(q.toLowerCase()),
      );
    id("rows").innerHTML =
      tracks
        .map(
          (t, i) =>
            '<div class="row"><button data-start="' +
            i +
            '"><img alt=""><span><strong>' +
            esc(t.name) +
            "</strong><small>" +
            esc(t.artist) +
            '</small></span></button><button aria-label="Add to playlist" data-list="' +
            i +
            '">' +
            icon("list-plus") +
            "</button>" +
            (list || t.local || t.yt
              ? '<button aria-label="Remove track" data-remove="' +
                i +
                '">' +
                icon("trash-2") +
                "</button>"
              : "") +
            "</div>",
        )
        .join("") ||
      "<p>" +
        (title === "Favorites"
          ? "Tap the heart on the player to save a favorite."
          : "No tracks here yet.") +
        "</p>";
    id("rows")
      .querySelectorAll("img")
      .forEach((img, i) => art(img, tracks[i]));
    paint();
    id("rows").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const a = b.dataset,
        t = tracks[a.start ?? a.list ?? a.remove];
      if (a.start != null) {
        dialog.close();
        base = title === "Library" ? null : tracks.map((x) => x.id);
        select(t);
        resetOrder(base || songs.map((x) => x.id));
        window.scrollTo(0, 0);
      } else if (a.list != null) lists(t);
      else if (list) {
        list.ids = list.ids.filter((k) => k !== t.id);
        persist();
        collection(title, list.ids, list);
      } else removeTrack(t);
    };
  }
  draw();
  if (id("lists")) {
    id("lists").onclick = () => lists();
    $("#content input").oninput = (e) => draw(e.target.value);
  }
  if (list)
    id("deleteList").onclick = () => {
      if (confirm("Delete this playlist? Your songs will stay in Library.")) {
        prefs.lists = prefs.lists.filter((x) => x !== list);
        persist();
        lists();
      }
    };
}
function lists(t) {
  open(
    t ? "Add to playlist" : "Playlists",
    '<form><input maxlength="40" placeholder="Playlist name" aria-label="Playlist name" required><button class="green">Create playlist</button></form>' +
      prefs.lists
        .map(
          (l, i) =>
            '<button class="clay" data-index="' +
            i +
            '">' +
            esc(l.name) +
            " (" +
            l.ids.length +
            ")</button>",
        )
        .join(""),
  );
  function choose(l) {
    if (!t) return collection(l.name, l.ids, l);
    if (!l.ids.includes(t.id)) l.ids.push(t.id);
    persist();
    dialog.close();
    toast("Saved to " + l.name);
  }
  content
    .querySelectorAll("[data-index]")
    .forEach((b) => (b.onclick = () => choose(prefs.lists[b.dataset.index])));
  $("#content form").onsubmit = (e) => {
    e.preventDefault();
    const name = $("#content input").value.trim();
    if (!name) return;
    const l = { name, ids: [] };
    prefs.lists.push(l);
    persist();
    choose(l);
  };
}
function removeTrack(t) {
  if (!confirm("Remove this track from Sonora and all playlists?")) return;
  songs.splice(songs.indexOf(t), 1);
  prefs.lists.forEach((l) => (l.ids = l.ids.filter((k) => k !== t.id)));
  prefs.favorites = prefs.favorites.filter((k) => k !== t.id);
  prefs.files = prefs.files.filter((x) => x.id !== t.id);
  if (t.local) {
    del(t.id).catch(() => toast("Unable to clear file"));
    URL.revokeObjectURL(t.src);
    if (t.cover) URL.revokeObjectURL(t.cover);
  }
  base = null;
  order = songs.map((x) => x.id);
  if (t === current) select(songs[0], false);
  resetOrder(order);
  persist();
  library();
}
function library() {
  collection(
    "Library",
    songs.map((t) => t.id),
  );
}
id("library").onclick = library;
id("search").onclick = () => {
  library();
  $("#content input").focus();
};
id("favorites").onclick = () => collection("Favorites", prefs.favorites);
id("menu").onclick = id("queue").onclick = () =>
  collection(
    "Play queue",
    Array.from(order, (_, i) => offset(i).id),
  );
id("eq").onclick = () => {
  open(
    "Equalizer",
    hz
      .map(
        (f, i) =>
          '<label class="line">' +
          (f >= 1000 ? f / 1000 + "k" : f) +
          ' Hz<input aria-label="' +
          f +
          ' Hz" type="range" min="-10" max="10" value="' +
          prefs.eq[i] +
          '"><output></output></label>',
      )
      .join("") + '<button class="clay" id="flat">Reset to flat</button>',
  );
  const sliders = content.querySelectorAll("input");
  sliders.forEach((s, i) => {
    s.oninput = () => {
      prefs.eq[i] = +s.value;
      if (filters)
        filters[i].gain.setTargetAtTime(+s.value, ctx.currentTime, 0.02);
      s.nextElementSibling.textContent = s.value + " dB";
      s.style.setProperty("--fill", (+s.value + 10) * 5 + "%");
      persist();
    };
    s.oninput();
  });
  id("flat").onclick = () =>
    sliders.forEach((s) => {
      s.value = 0;
      s.oninput();
    });
};
document.addEventListener("keydown", (e) => {
  if (
    !dialog.open &&
    e.code === "Space" &&
    !e.target.closest("button,input,a")
  ) {
    e.preventDefault();
    toggle();
  }
});
select(current, false);
paint();
function youtube(raw) {
  const url = new URL(raw);
  if (
    ![
      "www.youtube.com",
      "youtube.com",
      "music.youtube.com",
      "m.youtube.com",
      "youtu.be",
    ].includes(url.hostname) ||
    !["https:", "http:"].includes(url.protocol)
  )
    throw Error();
  const v =
    url.hostname === "youtu.be"
      ? url.pathname.slice(1)
      : url.searchParams.get("v");
  const list = url.searchParams.get("list");
  if (v && /^[\w-]{11}$/.test(v))
    return {
      yt: "https://www.youtube.com/embed/" + v,
      url: "https://music.youtube.com/watch?v=" + v,
    };
  if (list && /^[\w-]{10,100}$/.test(list))
    return {
      yt: "https://www.youtube.com/embed/videoseries?list=" + list,
      url: "https://music.youtube.com/playlist?list=" + list,
    };
  throw Error();
}
function addTrack(t) {
  songs.push(t);
  prefs.files.push(t.local ? { id: t.id, local: true } : t);
  persist();
}
id("add").onclick = () => {
  open(
    "Add music",
    '<button id="browse" class="green">Choose audio files</button><input hidden type="file" accept="audio/*,.mp3,.m4a,.wav,.flac,.ogg" multiple><small>Local tracks stay in this browser. Clearing site data removes them.</small><hr><form><label for="url">YouTube Music or YouTube</label><input id="url" placeholder="Paste a song or playlist link" required><input id="alias" maxlength="64" placeholder="Title (optional)" aria-label="Title"><button class="clay">Open YouTube player</button><small>Some videos only play on YouTube.</small></form>',
  );
  const file = $("input[type=file]");
  id("browse").onclick = () => file.click();
  file.onchange = async () => {
    if (!file.files.length) return;
    const tracks = [];
    dialog.close();
    for (const f of file.files) {
      const t = { id: safeId(), local: true };
      try {
        await set(t.id, f);
      } catch {
        toast("Storage unavailable. Track added for this session only.");
      }
      await loadFile(t, f);
      addTrack(t);
      tracks.push(t);
    }
    base = null;
    select(tracks[0], false);
    resetOrder(songs.map((t) => t.id));
    toast("Added " + tracks.length + " · Press play to listen");
  };
  $("#content form").onsubmit = (e) => {
    e.preventDefault();
    let yt;
    try {
      yt = youtube(id("url").value.trim());
    } catch {
      return toast("Enter a valid YouTube song or playlist link");
    }
    const t = {
      ...yt,
      id: safeId(),
      name:
        id("alias").value.trim() ||
        "YouTube " + (prefs.files.filter((t) => t.yt).length + 1),
      artist: "YouTube Music",
      tone: 96,
    };
    addTrack(t);
    dialog.close();
    base = null;
    select(t);
    resetOrder(songs.map((t) => t.id));
  };
};
let tags;
function readTags(f) {
  tags ??= new Promise((resolve) => {
    const el = document.createElement("script");
    el.src = "/tags.js";
    el.onload = el.onerror = resolve;
    document.head.append(el);
  });
  return tags.then(
    () =>
      new Promise((resolve) => {
        const done = (v) => resolve(v || {});
        setTimeout(done, 2400);
        try {
          window.jsmediatags.read(f, {
            onSuccess: (r) => done(r.tags),
            onError: () => done(),
          });
        } catch {
          done();
        }
      }),
  );
}
async function loadFile(t, f) {
  const meta = await readTags(f);
  t.src = URL.createObjectURL(f);
  t.name = meta.title || f.name.replace(/\.[^.]+$/, "");
  t.artist = meta.artist || "Local music";
  t.tone = 96;
  const pic = meta.picture;
  if (!pic?.data?.length || pic.data.length > 10000000) return;
  try {
    const blob = new Blob([new Uint8Array(pic.data)], { type: pic.format });
    const bmp = await createImageBitmap(blob);
    t.cover = URL.createObjectURL(blob);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const c = canvas.getContext("2d");
    c.drawImage(bmp, 0, 0, 24, 24);
    bmp.close();
    const data = c.getImageData(0, 0, 24, 24).data;
    let x = 0,
      y = 0;
    for (let i = 0; i < data.length; i += 4) {
      x += 2 * data[i] - data[i + 1] - data[i + 2];
      y += Math.sqrt(3) * (data[i + 1] - data[i + 2]);
    }
    if (Math.hypot(x, y) > 1400)
      t.tone = (360 + (Math.atan2(y, x) * 180) / Math.PI) % 360;
  } catch {}
}
async function restore() {
  for (const t of [...prefs.files]) {
    if (t.local) {
      try {
        const file = await get(t.id);
        if (!file) continue;
        await loadFile(t, file);
      } catch {
        continue;
      }
    }
    songs.push(t);
  }
  if (!base) resetOrder(songs.map((t) => t.id));
}
restore();
