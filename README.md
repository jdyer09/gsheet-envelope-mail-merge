# Envelope Merge

Turn a spreadsheet of addresses into printable envelopes. Open the page, drop in a CSV or Excel file, add a return address, pick a font and an envelope size, and print.

**Your addresses never leave your browser.** The page has no server and makes no network requests. Its Content-Security-Policy tells the browser to block any that it tries to make. You can check this in your browser's developer tools (Network tab) while you use it.

US and Canadian addresses are supported.

## Use it

- **Online:** open the GitHub Pages link for this repo.
- **Offline:** download the repo (Code → Download ZIP) and open `index.html` in Chrome, Edge, Firefox or Safari.

1. **Load addresses.** Choose a `.csv`, `.xlsx`, `.xls` or `.ods` file, or paste cells copied from a spreadsheet.
2. **Check the column matching.** Columns are matched automatically. Any that weren't matched are highlighted.
3. **Pick the envelope size** and where you're mailing from.
4. **Add your return address** and choose fonts and sizes. These settings are remembered in this browser. Addresses are never saved.
5. **Review the preview.** Rows with problems, like a missing city or a bad ZIP, are outlined. Untick any envelopes you don't want to print.
6. **Print.** See [Printing tips](#printing-tips).

## Setting up your spreadsheet

Put the column names in the first row and one address per row. Start from [`template.xlsx`](template.xlsx) or [`template.csv`](template.csv), or rename your own columns:

| Column     | Also recognized                               | Required |
|------------|-----------------------------------------------|----------|
| `Name`     | Full Name, Recipient — or `First` + `Last`    | yes*     |
| `Company`  | Organization, Business                        | no       |
| `Address1` | Address, Street, Address Line 1               | yes      |
| `Address2` | Apt, Suite, Unit, Address Line 2              | no       |
| `City`     | Town                                          | yes      |
| `State`    | Province, Prov, Region                        | yes      |
| `Zip`      | ZIP Code, Postal Code, Postcode               | yes      |
| `Country`  | —                                             | no       |

\* Each row needs a name or a company.

- Use two-letter state and province codes, like `CO`, `NY`, `ON` and `QC`.
- **Country** can be blank. A blank country is worked out from the province or postal code, and otherwise taken to be the "Mailing from" country. The country line, `USA` or `CANADA`, is printed only when the address is in a different country from yours.
- **ZIP codes:** spreadsheets often drop leading zeros, turning `02134` into `2134`. These are restored automatically. In your own sheet, setting the ZIP column's format to Plain text avoids the problem. ZIP+4 codes are supported.
- **Canadian postal codes** are cleaned up to `A1A 1A1` format.

## Envelope sizes

A2, A6, A7, A9, #9, #10, 6×9, 9×12, C6, C5, DL, or a custom size.

## Printing tips

- Chrome and Edge handle custom page sizes best.
- In the print dialog:
  - Set **Margins** to *None* and turn off **Headers and footers**.
  - Check that the paper size matches your envelope. On a Mac, if the size isn't listed, choose **Paper Size → Manage Custom Sizes** and add it.
- Look at your printer's envelope-feed diagram to see which way the envelope goes in: flap side, and which edge feeds first.
- **Print one envelope on plain paper first.** Cut the paper to size or hold it against an envelope to check the position. Use **Nudge right / Nudge down** to fix any offset, then print the rest.
- If something misprints, untick everything except those rows with **Select none**, then reprint just those.

## Publishing on GitHub Pages

1. Push this folder to a GitHub repository.
2. Go to **Settings → Pages**, set the source to **Deploy from a branch**, then choose `main` and `/ (root)`.
3. The site appears at `https://<user>.github.io/<repo>/` within a minute or so.

There's no build step. The files are served as they are.

## Project layout

```
index.html        the page
app.js            all of the logic (parsing, formatting, preview, printing)
style.css         styles, including the print stylesheet
vendor/           SheetJS, loaded only when an Excel file is opened
template.csv      blank template
template.xlsx     blank template (ZIP column pre-formatted as text)
sample.csv        example addresses
```

## Updating SheetJS

`vendor/xlsx.mini.min.js` is [SheetJS](https://sheetjs.com) Community Edition. SheetJS publishes current releases on its own CDN, not npm. To update it:

```sh
curl -L -o vendor/xlsx.mini.min.js https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.mini.min.js
```

SheetJS is licensed under Apache 2.0. See `vendor/SHEETJS-LICENSE`.

## License

MIT — see [LICENSE](LICENSE).
