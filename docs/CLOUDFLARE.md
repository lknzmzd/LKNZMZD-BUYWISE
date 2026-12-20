# Deploy BuyWise 1.1 on Cloudflare

[View the repository](https://github.com/lknzmzd/LKNZMZD-BUYWISE) · [Open Cloudflare](https://dash.cloudflare.com/?to=/:account/workers-and-pages) · [View the build workflow](https://github.com/lknzmzd/LKNZMZD-BUYWISE/actions)

## Keep a temporary deployment and connect it

If the Worker was deployed as a temporary preview, complete the private claim link from your chat within 60 minutes of deployment. Keep the link private. Unclaimed resources expire. If the claim has expired, use the new Worker steps below.

Once you have claimed the Worker, open **Workers & Pages → lknzmzd-buywise → Settings → Builds → Connect**. Authorize the GitHub connection for this repository. Use the settings table below. Check that the selected Worker and account are the ones you claimed. Follow this path for an existing Worker without creating a second project.

[Claiming deployments](https://developers.cloudflare.com/workers/platform/claim-deployments/) · [Connect an existing Worker](https://developers.cloudflare.com/workers/ci-cd/builds/#connect-an-existing-worker)

## Create a new Worker with Workers Builds

Connect the existing GitHub repository so that each new push to main rebuilds the site. No API token is needed in the repository for this method.

1. Sign in to your Cloudflare account. In **Workers & Pages**, select **Create application**, then **GitHub**. Authorize Cloudflare to read the BuyWise repository if asked.
2. Select **lknzmzd/LKNZMZD-BUYWISE**. Choose the production branch and enter the values below.
3. Choose **Save and Deploy**. Open the production URL from the successful deployment. Keep the assigned account subdomain in the address. The name in this table is the project name, not a confirmed live URL.
4. To update the site later, push a tested commit to main. Check the deployment log for that commit.

| Setting | Value |
|---|---|
| Worker name | `lknzmzd-buywise` |
| Production branch | `main` |
| Root | Repository root |
| Build command | `npm run build:web` |
| Deploy command | `npx --yes wrangler@4.176.0 deploy` |
| Build environment | `NODE_VERSION=24` |
| Static assets | `./site` in `wrangler.jsonc` |

Only the generated site folder should be published. It contains the homepage, an interactive demo, a versioned Chrome download, icons, fonts, security headers and a 404 page. No web database or API is required. The extension build in dist has a different purpose.

## Alternative with Cloudflare Pages

In **Workers & Pages**, create an application, continue to Pages and choose **Import an existing Git repository**. Select the same repository and main branch. Choose no framework preset. Set the project name to `lknzmzd-buywise`, the build command to `npm run build:web`, output to `site`, and `NODE_VERSION` to `24`. Keep the root at repository level. Deploy and verify the resulting hostname. The project includes a Workers config for the Workers route. In Pages use the output field above.

For a separate manual Pages project, choose Direct Upload and upload the Cloudflare ZIP containing index.html at its root. Future manual uploads need fresh builds. Cloudflare treats Git integration and Direct Upload as separate project types. Start with Git integration if you want automatic updates.

## Optional custom domain

The extension supports `buywise.lknzmzd.com`. Before adding it in Cloudflare, confirm that you control that zone and the subdomain is unused. Open the Worker’s Settings and select Domains & Routes, or use the Pages project's Custom domains tab. Add the subdomain and wait for HTTPS to become active. Leave the existing main website and its DNS records in place.

## Alternative automation with GitHub Actions

Use only one automation path per deployment. The included workflow verifies the build on Linux. For deployments via Actions, save an appropriately scoped Worker deployment token as `CLOUDFLARE_API_TOKEN` and your account ID as `CLOUDFLARE_ACCOUNT_ID` in [repository secrets](https://github.com/lknzmzd/LKNZMZD-BUYWISE/settings/secrets/actions). Then run the BuyWise workflow on main. The deploy step skips publication when either secret is absent. A passing build alone does not confirm publication. Never put tokens in source files or the website. Do not configure this extra path when Workers Builds already publishes the same Worker.

## Connect the website buttons

1. On the deployed homepage, select **Get BuyWise** and **Download Chrome ZIP**. Extract the archive. Open `chrome://extensions`, enable Developer mode and use Load unpacked on the folder containing manifest.json. Pin the extension. When updating a local installation, back up your boards, replace the files in the same folder and reload the extension.
2. On the production homepage select **Connect extension**. Click the pinned BuyWise toolbar icon, check the exact address and select **Connect website**. Close the popup.
3. Try **Open dashboard**, **Saved products** and **New comparison**. Each opens a fixed extension view. Product capture still starts from the toolbar on the actual shopping page. Disconnect from the website menu or extension settings.
4. Check the demo in a fresh browser profile. Sample offers and extension data stay separate.

The extension accepts exactly one approved HTTPS origin at a time. Supported hosts are `buywise.lknzmzd.com`, `lknzmzd-buywise.pages.dev` and `lknzmzd-buywise.<account>.workers.dev`. A preview branch, a local HTML file or a different project name cannot pair. To change the hostname, update both `src/origins.js` and `public/manifest.json`, rebuild, and reload the Chrome package. The extension ID is learned during pairing. It does not need to be hardcoded.

## Checks and recovery

- A blank site or missing download usually means the wrong directory was published. Confirm that the build generated `site/index.html`, `site/demo/index.html` and `site/downloads/LKNZMZD-BuyWise-1.1.0-Chrome.zip`.
- Check the homepage, the comparison arrows, the downloaded ZIP, the demo and the FAQ on desktop and mobile. Verify the buttons again after refreshing the homepage.
- If pairing fails, confirm that the extension is enabled in the same Chrome profile and on the matching production hostname. Reconnect after clearing site data or changing the installed extension ID.
- To roll back, choose the last working production version in Cloudflare Deployments. Revert the corresponding change in GitHub before the next automatic build. A website rollback does not change installed extension files. Back up boards before changing an installed version.

## Official references

[Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) · [Static assets](https://developers.cloudflare.com/workers/static-assets/get-started/) · [Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/) · [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) · [GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) · [Chrome web messaging](https://developer.chrome.com/docs/extensions/develop/concepts/messaging/#external-webpage)
