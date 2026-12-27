# Wardrobe Studio

Wardrobe Studio is a personal wardrobe catalog and outfit builder. Browse and filter your clothes, put together outfits, and get suggestions from items you already own.

[Open the live wardrobe on GitHub Pages](https://laushkin1.github.io/Wardrobe/)

## Repository branches

- `main` is the default branch and contains the local Node.js app. Use it to run the wardrobe on your computer, import photos from `Clothing/`, and save catalog and outfit changes locally. [View main](https://github.com/laushkin1/Wardrobe/tree/main)
- `github-pages` contains the version deployed to GitHub Pages. The published site reads a snapshot of the catalog and saved outfits. Each browser stores new outfits, edits, and the current draft on that device. This branch also supports the local Node.js app for preparing updates. [View github-pages](https://github.com/laushkin1/Wardrobe/tree/github-pages)

## Run locally

Install Node.js 18 or later. Run `npm start` from the project directory and open [http://127.0.0.1:4173](http://127.0.0.1:4173). If that port is in use, run `PORT=4180 npm start` and open [http://127.0.0.1:4180](http://127.0.0.1:4180).

To open the local app on your phone, run `npm run phone` and connect both devices to the same trusted private Wi-Fi network. On your computer, select **On your phone** in the footer and open the displayed address on your phone. Select **Check network** if the address has yet to appear. Keep the local server running while you use the link.

## Import clothes

1. Place reference photos in `Clothing/` or one of its subfolders. The importer supports JPEG, PNG, WebP, GIF, and AVIF. On macOS, it also supports HEIC, TIFF, and BMP.
2. Open **Import items** from the header of the local app. If the import screen is already open, select **Scan folder**.
3. Select the files for one item and choose **Continue**. Select **New item** to create a catalog entry or **Existing item** to attach the photos to one.

The import history lists new and previously imported files, with links to every item associated with a source photo. Duplicate detection checks file contents, so moving or renaming a photo preserves its import record.

The local server loads the starting catalog from `data/seed.json`. It stores catalog edits, saved outfits, and the import history in `data/state.json`. Originals stay in `Clothing/`, imported copies go in `data/media/`, and the outfit draft lives in the browser.

## Publish to GitHub Pages

Run these commands from the `github-pages` branch after preparing the updates in the local app.

```sh
npm run export:pages
npm run build:pages
```

The export writes the public catalog and saved outfits to `data/pages.json`. The build writes the static site to `pages-dist/` and includes the studio photos referenced by the catalog. Keep `Clothing/`, `data/state.json`, and imported copies on your computer.

Commit `data/pages.json`, new or updated studio photos, and any changes to their references in `public/studio-photos.js`. Pushing to `github-pages` triggers the deployment workflow in `.github/workflows/pages.yml`. The repository uses **GitHub Actions** as the source under **Settings → Pages**. If a deployment branch rule applies to the `github-pages` environment, it must allow the `github-pages` branch.

## Studio photos and prices

The catalog, item galleries, and outfits use [studio images](public/studio) generated with ImageGen. Approximate views are labeled. When two views are available, either can be selected as the cover while editing the item. An icon appears until a studio image is available.

Prices are shown in euros. For the original catalog entries that needed conversion, the reference rates were taken from December 24–26, 2026. [European Central Bank](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html), [National Bank of Georgia](https://nbg.gov.ge/en/monetary-policy/currency), [National Bank of Serbia](https://webappcenter.nbs.rs/ExchangeRateWebApp/ExchangeRate/CurrentMiddleRate), [Oschadbank (National Bank of Ukraine rates)](https://www.oschadbank.ua/currency-rate)

<details>
<summary>ImageGen prompt examples</summary>

```text
Front: Create one professional studio packshot of the garment in reference image 1, freshly pressed and displayed as new. Preserve its exact observed color, shape, fabric, closures, pockets, stitching, and any original print or embroidery. Single product centered in a vertical 4:5 portrait frame; show the entire product with a margin on every side. Smooth warm light-ivory matte background near #eeebe3 and consistent diffused studio lighting with a soft natural shadow.
Second angle: Create one professional studio product photograph, as new and freshly pressed, for the secondary angle of the exact garment shown in the reference. Match actual construction, silhouette, colors and any confirmed graphic placement. Use the same full-product 4:5 framing and soft studio setup.
Accessories: Recreate the specified item as one photorealistic 4:5 studio packshot from the reference photographs. Preserve its proportions, link pattern, trim, and hardware. Center the complete item in frame on a matte warm ivory background near #efebe4 with a soft contact shadow.
Zara jeans: Render matte near-black washed denim with charcoal grayscale highlights and black/neutral-gray stitching, no blue or indigo tint at all.
```

</details>
