# Krishna Kumar Sahu: personal website

## Preview it
Unzip the folder and double-click `index.html`. It opens in your browser and needs no internet connection.

## Change things
Open the files in any text editor, change the words between the tags, save, and refresh the browser.

| What | Where |
|---|---|
| Text, links, email | `index.html` |
| Photo | Replace `assets/krishna-kumar-sahu.jpg` with a portrait photo of the same name |
| Résumé | Replace `assets/krishna-kumar-sahu-resume.pdf` with a file of the same name. Remove the phone number first |
| Colours | The five colours at the top of `styles/site.css`. `--both` is the colour where pink and green overlap. It is also written directly in a few diagrams in `index.html` as `#004756` |
| Paper link (DOI) | In `index.html`, search for `Springer conference paper` and add `<a href="https://doi.org/...">DOI</a>` after it |

`scripts/network.js` holds the small network that reads the drawings. Leave it as it is. It is a demonstration trained on the public MNIST digits, separate from the FPGA work. It gets 98.7% of the MNIST test digits right.

## Publish it free on GitHub Pages
1. Create a public repository named exactly `username.github.io`, using your real GitHub username.
2. Choose **Add file > Upload files** and drag in everything inside this folder, so that `index.html` is at the top level of the repository. Commit the changes.
3. Open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`, and save.
4. After a minute or two the site is live at `https://username.github.io`.

## Once it is live
Link previews need a full address. In `index.html`, find `og:image` and change `assets/share.png` to `https://username.github.io/assets/share.png`.

The Alegreya Sans font is included under the SIL Open Font License (`fonts/OFL-LICENSE.txt`).
