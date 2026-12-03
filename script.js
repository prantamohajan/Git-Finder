const API_URL = "https://api.github.com/users/";
const DEFAULT_USER = "prantamohajan";
const STORAGE_KEY = "gitfinder:recent";
const MAX_RECENT = 5;
const USERNAME_PATTERN = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

const LANGUAGE_COLORS = {
    JavaScript: "#f1e05a",
    TypeScript: "#3178c6",
    Python: "#3572a5",
    Java: "#b07219",
    "C++": "#f34b7d",
    C: "#7a7a7a",
    "C#": "#178600",
    HTML: "#e34c26",
    CSS: "#9b6bff",
    Go: "#00add8",
    Rust: "#dea584",
    Kotlin: "#a97bff",
    Dart: "#00b4ab",
    PHP: "#4f5d95",
    Ruby: "#cc342d",
    Swift: "#f05138",
    Shell: "#89e051",
    "Jupyter Notebook": "#da5b0b"
};

const els = {
    form: document.getElementById("searchForm"),
    input: document.getElementById("userInput"),
    searchBtn: document.getElementById("searchBtn"),
    profileCard: document.getElementById("profileCard"),
    loader: document.getElementById("loader"),
    bgOverlay: document.getElementById("bgOverlay"),
    status: document.getElementById("status"),
    recent: document.getElementById("recent"),
    recentList: document.getElementById("recentList"),
    recentClear: document.getElementById("recentClear"),
    copyBtn: document.getElementById("copyBtn"),
    avatar: document.getElementById("avatar"),
    name: document.getElementById("name"),
    username: document.getElementById("username"),
    date: document.getElementById("date"),
    bio: document.getElementById("bio"),
    repos: document.getElementById("repos"),
    followers: document.getElementById("followers"),
    following: document.getElementById("following"),
    gists: document.getElementById("gists"),
    reposGrid: document.getElementById("reposGrid")
};

const numberFormat = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
let latestRequestId = 0;
let copyTimer = null;

class AppError extends Error {
    constructor(type, detail) {
        super(type);
        this.type = type;
        this.detail = detail;
    }
}

async function request(path) {
    let res;
    try {
        res = await fetch(API_URL + path, { headers: { Accept: "application/vnd.github+json" } });
    } catch {
        throw new AppError("network");
    }

    if (res.status === 404) throw new AppError("notfound");

    if (res.status === 403 || res.status === 429) {
        const remaining = res.headers.get("x-ratelimit-remaining");
        const reset = Number(res.headers.get("x-ratelimit-reset"));
        if (remaining === "0" || res.status === 429) throw new AppError("ratelimit", reset);
        throw new AppError("network");
    }

    if (!res.ok) throw new AppError("network");
    return res.json();
}

function showStatus(message) {
    els.status.textContent = message;
    els.status.hidden = false;
}

function setView(view) {
    els.loader.hidden = view !== "loading";
    els.profileCard.hidden = view !== "profile";
    if (view !== "error") els.status.hidden = true;
    els.searchBtn.disabled = view === "loading";
}

function describeError(err) {
    if (err.type === "notfound") return "No GitHub user found with that username. Check the spelling and try again.";
    if (err.type === "ratelimit") {
        const minutes = err.detail ? Math.max(1, Math.ceil((err.detail * 1000 - Date.now()) / 60000)) : null;
        return minutes
            ? `GitHub’s request limit was reached. Try again in about ${minutes} minute${minutes === 1 ? "" : "s"}.`
            : "GitHub’s request limit was reached. Try again in a few minutes.";
    }
    return "Couldn’t reach GitHub. Check your internet connection and try again.";
}

async function getUser(rawUsername, { remember = true } = {}) {
    const username = rawUsername.trim();

    if (!USERNAME_PATTERN.test(username)) {
        setView("error");
        showStatus("Usernames can only contain letters, numbers and single hyphens, up to 39 characters.");
        return;
    }

    const requestId = ++latestRequestId;
    setView("loading");

    try {
        const [user, socials, repos] = await Promise.all([
            request(username),
            request(`${username}/social_accounts`).catch(() => []),
            request(`${username}/repos?per_page=100&sort=updated`).catch(() => [])
        ]);

        if (requestId !== latestRequestId) return;

        renderProfile(user, Array.isArray(socials) ? socials : []);
        renderRepos(Array.isArray(repos) ? repos : []);
        setView("profile");
        if (remember) saveRecent(user.login);
    } catch (err) {
        if (requestId !== latestRequestId) return;
        setView("error");
        showStatus(describeError(err instanceof AppError ? err : new AppError("network")));
    }
}

function avatarUrl(url, size) {
    try {
        const parsed = new URL(url);
        parsed.searchParams.set("s", String(size));
        return parsed.toString();
    } catch {
        return url;
    }
}

function setText(el, value) {
    el.textContent = value;
}

function setItem(itemId, { text, href }) {
    const item = document.getElementById(itemId);
    const target = item.querySelector("a, span");
    const available = Boolean(text);

    target.textContent = available ? text : "Not available";
    if (target.tagName === "A") {
        if (available) target.setAttribute("href", href);
        else target.setAttribute("href", "#");
    }
    item.classList.toggle("unavailable", !available);
}

function normalizeWebUrl(value) {
    if (!value) return null;
    const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    try {
        const parsed = new URL(withProtocol);
        return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
    } catch {
        return null;
    }
}

function renderProfile(data, socials) {
    const photo = avatarUrl(data.avatar_url, 240);
    els.avatar.src = photo;
    els.avatar.alt = `${data.login}’s avatar`;

    const backdrop = `url("${avatarUrl(data.avatar_url, 120)}")`;
    els.bgOverlay.style.backgroundImage = backdrop;
    els.profileCard.style.setProperty("--card-img", backdrop);

    setText(els.name, data.name || data.login);
    setText(els.username, `@${data.login}`);
    els.username.href = data.html_url;
    els.username.dataset.url = data.html_url;

    const joined = new Date(data.created_at);
    setText(
        els.date,
        `Joined ${joined.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
    );

    setText(els.bio, data.bio || "This profile has no bio.");
    setText(els.repos, numberFormat.format(data.public_repos));
    setText(els.followers, numberFormat.format(data.followers));
    setText(els.following, numberFormat.format(data.following));
    setText(els.gists, numberFormat.format(data.public_gists));

    setItem("locationItem", { text: data.location });

    const company = data.company ? data.company.replace(/^@/, "") : "";
    setItem("companyItem", { text: company });

    const website = normalizeWebUrl(data.blog);
    setItem("blogItem", { text: website ? "Visit website" : "", href: website });

    setItem("twitterItem", {
        text: data.twitter_username ? `@${data.twitter_username}` : "",
        href: data.twitter_username ? `https://x.com/${encodeURIComponent(data.twitter_username)}` : "#"
    });

    const linkedinAccount = socials.find(
        (account) =>
            account.provider === "linkedin" ||
            (typeof account.url === "string" && account.url.includes("linkedin.com"))
    );
    setItem("linkedinItem", {
        text: linkedinAccount ? "LinkedIn profile" : "",
        href: linkedinAccount ? linkedinAccount.url : "#"
    });

    setItem("emailItem", {
        text: data.email || "",
        href: data.email ? `mailto:${data.email}` : "#"
    });

    els.copyBtn.textContent = "Copy link";
}

function renderRepos(repos) {
    els.reposGrid.replaceChildren();

    const topRepos = repos
        .filter((repo) => !repo.fork)
        .sort((a, b) => b.stargazers_count - a.stargazers_count || new Date(b.pushed_at) - new Date(a.pushed_at))
        .slice(0, 4);

    if (topRepos.length === 0) {
        const empty = document.createElement("li");
        empty.className = "repos-empty";
        empty.textContent = "No public repositories to show yet.";
        els.reposGrid.append(empty);
        return;
    }

    for (const repo of topRepos) {
        const card = document.createElement("li");
        card.className = "repo-card";

        const link = document.createElement("a");
        link.className = "repo-name";
        link.href = repo.html_url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = repo.name;

        const desc = document.createElement("p");
        desc.className = "repo-desc";
        desc.textContent = repo.description || "No description provided.";

        const meta = document.createElement("div");
        meta.className = "repo-meta";

        if (repo.language) {
            const lang = document.createElement("span");
            const dot = document.createElement("span");
            dot.className = "lang-dot";
            dot.style.backgroundColor = LANGUAGE_COLORS[repo.language] || "#8e9bb3";
            lang.append(dot, repo.language);
            meta.append(lang);
        }

        const stars = document.createElement("span");
        stars.textContent = `★ ${numberFormat.format(repo.stargazers_count)}`;

        const forks = document.createElement("span");
        forks.textContent = `⑂ ${numberFormat.format(repo.forks_count)}`;

        meta.append(stars, forks);
        card.append(link, desc, meta);
        els.reposGrid.append(card);
    }
}

function readRecent() {
    try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(stored) ? stored.filter((item) => typeof item === "string") : [];
    } catch {
        return [];
    }
}

function writeRecent(list) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
        return;
    }
}

function saveRecent(login) {
    const list = readRecent().filter((item) => item.toLowerCase() !== login.toLowerCase());
    list.unshift(login);
    writeRecent(list.slice(0, MAX_RECENT));
    renderRecent();
}

function renderRecent() {
    const list = readRecent();
    els.recent.hidden = list.length === 0;
    els.recentList.replaceChildren();

    for (const login of list) {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "recent-chip";
        chip.textContent = login;
        chip.addEventListener("click", () => {
            els.input.value = login;
            getUser(login);
        });
        els.recentList.append(chip);
    }
}

async function copyProfileLink() {
    const url = els.username.dataset.url;
    if (!url) return;

    try {
        await navigator.clipboard.writeText(url);
        els.copyBtn.textContent = "Copied";
    } catch {
        els.copyBtn.textContent = "Copy failed";
    }

    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
        els.copyBtn.textContent = "Copy link";
    }, 1600);
}

els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const value = els.input.value.trim();
    if (value) getUser(value);
});

els.recentClear.addEventListener("click", () => {
    writeRecent([]);
    renderRecent();
});

els.copyBtn.addEventListener("click", copyProfileLink);

document.addEventListener("keydown", (event) => {
    const typing = ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName);
    if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        els.input.focus();
    }
});

window.addEventListener("DOMContentLoaded", () => {
    renderRecent();
    getUser(DEFAULT_USER, { remember: false });
});
