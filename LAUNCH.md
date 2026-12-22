# Launch Oshiya at oshiya.xyz

## Deploy from GitHub

1. Create an empty GitHub repository named `oshiyaxyz` under the account or organization that will own the site. Choose visibility with [Pages availability](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) in mind.
2. In the local repository, replace `OWNER` in the remote URL and push the existing main branch.

   ```sh
   git remote add origin https://github.com/OWNER/oshiyaxyz.git
   git push -u origin main
   ```

3. In the repository’s **Settings → Pages → Build and deployment**, choose **GitHub Actions**. If the initial push ran before Pages was enabled, rerun **Test and publish Oshiya** from **Actions** on `main`.
4. Check the URL reported by the deployment. Play a stop, tap the door control, test reload and open the guide on a phone.

The workflow tests pull requests without deploying them. A push or manual run on `main` that passes the checks publishes only `dist/`. The build has read access. Only the deploy job receives Pages and identity token write permissions. No personal token is required.

## Connect the domain

Follow [GitHub’s domain verification instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages) for the owner account. Add and retain its exact TXT record. In the repository’s **Settings → Pages**, set **Custom domain** to `oshiya.xyz` and save before pointing traffic at GitHub. A custom Actions deployment uses this setting and ignores any CNAME file in the repository.

Configure the following records with the DNS provider. Replace `OWNER` with the account or organization name, without a repository path. Keep unrelated records, including any email and verification entries. Replace conflicting parking records for these hosts.

| Host | Type | Value |
| --- | --- | --- |
| @ | A | 185.199.108.153 |
| @ | A | 185.199.109.153 |
| @ | A | 185.199.110.153 |
| @ | A | 185.199.111.153 |
| www | CNAME | OWNER.github.io |

After GitHub verifies the records and issues a certificate, enable **Enforce HTTPS**. Check that the www address redirects to the apex. See [GitHub’s custom domain guide](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) for current DNS values, optional IPv6 and propagation timing.

## Verify the public release

- Check that [the game](https://oshiya.xyz/), [share image](https://oshiya.xyz/share.jpg), [robots file](https://oshiya.xyz/robots.txt) and [sitemap](https://oshiya.xyz/sitemap.xml) load over HTTPS. Confirm that a clean browser session loads the title and starts a round.
- Verify `oshiya.xyz` in [Google Search Console](https://search.google.com/search-console). Submit `https://oshiya.xyz/sitemap.xml` and inspect the home page. Search visibility and indexing are determined by search engines.
- Test keyboard and touch on real hardware. Check that pausing stops the timer, that holding F closes a full car, and that the second stop asks for another shove. Review [Google’s SEO guidance](https://developers.google.com/search/docs/fundamentals/seo-starter-guide) when updating the title, copy or images.
- For a rollback, revert the unwanted change on `main` and let the workflow rebuild and redeploy. Keep the domain settings in place.
