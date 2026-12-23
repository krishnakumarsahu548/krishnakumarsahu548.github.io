# Krishna Kumar Sahu: personal website

## Preview it
Unzip the folder and double-click `index.html`. It needs no internet connection.

## Update the live site
1. Open the `krishnakumarsahu548.github.io` repository on GitHub, signed in to the account that owns it.
2. Choose **Add file > Upload files** and drag in everything inside this folder (not the folder itself).
3. Choose **Commit changes**. Files with the same name are replaced.
4. Wait a minute or two, open https://krishnakumarsahu548.github.io and refresh with Ctrl + Shift + R.

Files in `fonts` whose names start with `alegreya` belong to the old design. They do no harm and can be deleted.

## Change things
| What | Where |
|---|---|
| Text, links, email | `index.html` |
| Photo | Replace `assets/krishna-kumar-sahu.jpg` with a portrait photo of the same name |
| Résumé | Replace `assets/krishna-kumar-sahu-resume.pdf` with a file of the same name. Remove the phone number first |
| Colours | The colours at the top of `styles/site.css` |
| Paper link (DOI) | In `index.html`, search for `Springer conference paper` and add `<a href="https://doi.org/...">DOI</a>` after it |

`scripts/network.js` holds the small network that reads the drawings. It is a demonstration trained on the public MNIST digits, separate from the FPGA work.

The Manrope font is included under the SIL Open Font License (`fonts/OFL-LICENSE.txt`).
