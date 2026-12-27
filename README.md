# TTD Fast-Paste

A small Chrome/Edge extension that makes filling the pilgrim details form on the Tirumala Tirupati Devasthanams booking site quicker and less error-prone. It reads your own Excel or CSV sheet, has the right value ready for whichever box you are in, and checks every box against the sheet.

**You make every entry yourself.** The extension does not type, paste, click, submit or pay for you, and it does not bypass any check on the site.

> Unofficial. Not affiliated with or endorsed by Tirumala Tirupati Devasthanams.

![Choosing travellers](docs/travellers.png)
![Filling the form](docs/filling.png)

*Screenshots show the built-in practice form with made-up people.*

## Features

- Asks who is travelling when the site opens; drag or use the arrows to set the order
- Puts the right value on the clipboard for the box you are in, in any order
- Shows the correct dropdown option over the box, ready for your click
- Small progress bar with boxes filled, time taken and mismatches
- Checks the sheet first: Aadhaar check digit, duplicate IDs, age limits, names, visa dates, pincode
- Works out age from date of birth
- Practice form to rehearse on

## Install

1. Download the zip from [Releases](../../releases/latest) and extract it somewhere permanent.
2. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.
4. On the setup page, load your sheet and save the contact details. A blank template is included.

To update, replace the files in the same folder, click the reload arrow on the extensions page and refresh the TTD tab.

## Use

| Box | What you do |
|---|---|
| Name, age, ID number, contact details | <kbd>Ctrl</kbd> + <kbd>V</kbd> |
| Gender, Photo ID Proof | Click twice in the same spot |
| When everything matches | Check it, then press <kbd>Enter</kbd> to continue |

## Phones

Open **https://sandy-vibecoder.github.io/ttd-fast-paste/** in Chrome on the phone and follow the steps there.

`web/` holds a phone version that runs the same `content.js`. `node web/build.mjs` builds it into `dist/web`, which needs an HTTPS host.

- The web app reads the sheet and keeps it in the phone's browser.
- A bookmark, saved once, opens the helper on TTD's page. It is locked to one exact copy of the script by its fingerprint, so it must be copied again after an update.
- The list goes from the app straight to TTD's page inside the browser, and is held there in memory only.
- You tap the value above the keyboard instead of pressing <kbd>Ctrl</kbd> + <kbd>V</kbd>.

Tested in Chrome on Android 16: the full practice form, and opening on TTD's live homepage. Not tested on an iPhone or on the signed-in pilgrim page.

## Sheet columns

`Name`, `Age` or `Date of Birth`, `Gender`, `Photo ID Proof`, `Photo ID Number`. Passport holders also need `Passport Country`, `Visa/OCI Number`, `Visa Type` and `Visa Valid Until`. Prefer `.xlsx`: Excel can shorten long ID numbers when saving a CSV.

## Privacy

- The extension makes no network requests of its own. Your sheet is read on your computer.
- Details are kept in the browser's extension storage, **unencrypted**, until you click **Delete saved details**.
- Copied values can remain in Windows clipboard history (Win+V) if it is turned on.
- Never commit a filled sheet. `.gitignore` blocks spreadsheets other than the blank template.

## Status

Tested in Chrome and Edge 159 on a local copy of the form. Version 2.2.0 has not been fully checked on the live site. If the site changes its field names, update `MAP` in `extension/content.js`.

## Files

| File | Purpose |
|---|---|
| `content.js` | Finds the boxes, prepares values, shows the traveller list and progress bar |
| `rules.js` | Cleans and checks the sheet |
| `xlsx.js` | Small Excel/CSV reader, no outside libraries |
| `setup.html`, `setup.js` | Load the sheet and contact details |
| `practice.html`, `practice.js` | Practice form |
