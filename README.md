# Daly’s portfolio

A scrolling 3D story that ends in a room where every object is a project you can open. The admin publishes validated JSON through GitHub. See [how it works and how to add a project](docs/portfolio-architecture.md) and the [design rules](DESIGN.md).

## Prerequisites

- [Vercel CLI](https://vercel.com/docs/cli) installed globally
- GitHub account with this repo pushed
- Environment variables configured

## GitHub Token Setup

A GitHub token is **required** for the admin panel to save changes and upload resumes.

### Generate a Personal Access Token

1. Open [fine-grained personal access tokens](https://github.com/settings/personal-access-tokens/new).
2. Select the repository owner and limit repository access to this portfolio repository.
3. Grant **Contents: Read and write**; Metadata read access is included automatically.
4. Set an expiration, generate the token, and copy it into your environment configuration.

The portfolio uses GitHub's [repository contents API](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents); it does not require write access to your other repositories.

### Add Token to Environment

```bash
# In .env.local (local development)
GITHUB_TOKEN=ghp_your_token_here
GITHUB_REPO_OWNER=your-username
GITHUB_REPO_NAME=your-repo-name
```

For production, add these to your Vercel dashboard under **Project Settings → Environment Variables**.

---

## Environment Variables

Create `.env.local` using the variables below. Keep its credentials out of Git.

| Variable | Required | Description |
|----------|----------|-------------|
| `ADMIN_PASSWORD` | Yes | Password for `/admin` panel access |
| `GITHUB_TOKEN` | For production admin | Token for reading current content and committing updates |
| `GITHUB_REPO_OWNER` | For production admin | Your GitHub username |
| `GITHUB_REPO_NAME` | For production admin | This repo name |
| `GEMINI_API_KEY` | No | Turns on "Write with AI" and "Improve" in the admin, on Google's free plan. Create it at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |
| `OPENROUTER_API_KEY` | No | The paid backup for the same help, when Google cannot answer |
| `EMAIL_PROVIDER` | No | `mailhog` (dev) / `resend` / `gmail` |
| `CONTACT_EMAIL` | No | Where contact form submissions go |
| `RESEND_API_KEY` | No | Required if `EMAIL_PROVIDER=resend` |
| `GMAIL_USER` | No | Required if `EMAIL_PROVIDER=gmail` |
| `GMAIL_APP_PASSWORD` | No | Required if `EMAIL_PROVIDER=gmail` |

## Local Email Testing (MailHog)

For local development, use MailHog to test the contact form without sending real emails.

### Start MailHog

```bash
# Start the container
docker compose up -d

# Access the web UI to view captured emails
open http://localhost:8025
```

MailHog runs:
- **SMTP Server**: `localhost:1025` (no authentication required)
- **Web UI**: `http://localhost:8025`

Set `EMAIL_PROVIDER=mailhog` in your `.env.local`.

To stop: `docker compose down`

---

## Deploy to Vercel

### Option 1: Vercel Dashboard (Recommended)

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repository
3. Add environment variables from above
4. Deploy

### Option 2: Vercel CLI

```bash
# Install Vercel CLI if not already installed
npm i -g vercel

# Login
vercel login

# Deploy
vercel --prod
```

### Option 3: Git Integration

Push to `main` branch. Vercel auto-deploys on every push.

## Post-Deploy Setup

1. **Update site URL**: After first deploy, update `NEXT_PUBLIC_APP_URL` env var with your Vercel domain
2. **Custom domain** (optional): Add custom domain in Vercel project settings

## Admin

Open `/admin` and sign in with `ADMIN_PASSWORD`. Edit what you like: the live preview shows it at once, and your changes stay in the browser until you publish. **Publish** puts everything into one commit, and Vercel builds the site from it.

- A deployment edits the branch it was built from. The live site edits `main`, a preview edits its own branch. For this, "Automatically expose System Environment Variables" must be on in the Vercel project settings.
- Videos are MP4, up to 4 MB, with demo data only.
- While developing, `bun run dev` writes the changes to the files on your computer.

You can also edit the files in `data/` and push. The [guide](docs/portfolio-architecture.md) explains the content, the admin, and how to add a new 3D object.

Contact notifications are sent as HTML and plain text. `bun run preview:email` writes a sample with made-up content to `/preview/contact-email.html`. It does not send anything.

## Troubleshooting

- **Admin login fails**: Check `ADMIN_PASSWORD` env var is set
- **Publishing fails**: Check that `GITHUB_TOKEN` has not expired and may write to this repository.
- **Contact form fails**: Check email provider config and API keys.

## Development and verification

Maintenance was verified with Node 24 and Bun 1.4.4.

```bash
bun install --frozen-lockfile
bun run test
bun run typecheck
bun run lint
bun run build
bun run test:e2e
bun audit
```

The browser tests start the production server on port 3100, so run the build first. Install their browser with `bunx playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an existing one. Publishing in the tests goes to a throwaway copy of the content.
