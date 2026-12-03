# Gitfinder

A fast, responsive GitHub profile search built with vanilla HTML, CSS and JavaScript. Type any GitHub username and get the profile, stats, links and top repositories in one card.

**Live demo:** [git-finder-pmpranta.vercel.app](https://git-finder-pmpranta.vercel.app/)

## Features

- Profile card with avatar, bio, join date, followers, following, repos and gists
- Links to location, website, X (Twitter), company, LinkedIn and public email
- Top four repositories by stars, with language, stars and forks
- Recent searches saved in the browser (`localStorage`)
- Clear messages for unknown users, invalid usernames, network problems and GitHub rate limits
- Stale-request protection: only the latest search updates the page
- Keyboard friendly: `/` focuses the search box, `Enter` searches
- Responsive layout, visible focus states and reduced-motion support
- No frameworks, no build step, no API key

## Tech

- HTML5, CSS3 (Grid, Flexbox, custom properties, backdrop-filter)
- JavaScript (ES2020: async/await, `Promise.all`, `Intl.NumberFormat`)
- [GitHub REST API](https://docs.github.com/en/rest)

## Run locally

```bash
git clone https://github.com/prantamohajan/<your-repo-name>.git
cd <your-repo-name>
```

Open `index.html` in a browser, or serve the folder with any static server.

## Deploy with GitHub Pages

1. Push the files to your repository.
2. Go to **Settings → Pages**.
3. Choose the `main` branch and the `/ (root)` folder, then save.

## Notes

The unauthenticated GitHub API allows 60 requests per hour per IP. Each search uses three requests, so heavy testing can trigger the rate-limit message.

## Author

Pranta Mohajan – [prantamohajan.me](https://prantamohajan.me) · [GitHub](https://github.com/prantamohajan)
