# Hosting & Running on GitHub Pages

Give your coding agent both `SPEC.md` and the GitHub Actions workflow below (tell it to create `.github/workflows/deploy.yml`). Once pushed to GitHub, your game will build and publish automatically—and whenever you replace your photos/videos in `public/media/` later and push, GitHub will update the live link within ~45 seconds.

---

## 1. Folder Structure Before You Run Your Coding Agent

Place `SPEC.md` and the 3 reference images we generated into your empty project folder:

```text
weihnachts-geschenk/
├── SPEC.md
├── ref_landing.jpg             <-- Save the "Für Mama / Für Papa" landing mockup here
├── ref_turntable_4views.jpg    <-- Save the 4-angle (0°, 90°, 180°, 270°) diorama image here
└── ref_wrong_gift_open.jpg     <-- Save the portrait opened decoy gift mockup here
```

*(Note: After your coding agent finishes building the app, remember to delete or `.gitignore` your real gift card files only if the repo is public and your parents browse your GitHub profile—otherwise GitHub Pages works great on public repos, or private repos if you have GitHub Pro).*

---

## 2. Automatic GitHub Pages Workflow (`.github/workflows/deploy.yml`)

Have your coding agent save this exact file at **`.github/workflows/deploy.yml`**:

```yaml
name: Deploy Three.js Gift Game to GitHub Pages

on:
  push:
    branches: ["main"]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: "pages"
  cancel-in-progress: false

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Build static site
        run: npm run build

      - name: Upload artifact
        uses: actions/upload-pages-artifact@v3
        with:
          path: ./dist

  deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    needs: build
    steps:
      - name: Deploy to GitHub Pages
        id: deployment
        uses: actions/deploy-pages@v4
```

---

## 3. One-Time GitHub Repo Switch (Takes 30 Seconds)

1. Create a new repository on GitHub (e.g., `frohe-weihnachten-2026`) and push the agent's code to the `main` branch.
2. On GitHub, open your repository **Settings** → **Pages** (left sidebar).
3. Under **Build and deployment → Source**, change `"Deploy from a branch"` to **`GitHub Actions`**.
4. Wait ~1 minute for the Action to turn green—your link (`https://<your-username>.github.io/frohe-weihnachten-2026/`) is live!

---

## 4. Swapping in Your Real Photos, Videos & Gift Cards on Dec 24th

Because `SPEC.md` instructs the agent to read everything dynamically from `public/media/config.json`:
1. Drop your funny 2026 photos (`.jpg`, `.png`, `.webp`) and short phone videos (`.mp4` — keep videos compressed to ~5–15 MB each so mobile data loads fast!) into `public/media/memories/`.
2. Drop Mama's and Papa's real `1024x1024` gift card PNGs into `public/media/final/`.
3. Update the filenames in `public/media/config.json`.
4. `git add . && git commit -m "Add real presents" && git push` — done!