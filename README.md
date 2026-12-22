# A.Lupin

A 3D heist game for the browser. Pick pockets in modern-day Paris, plan great heists on a blueprint, carry them out, and run. Alone, or with up to eight friends in the same streets.

Inspired by Maurice Leblanc's Arsène Lupin stories. One address, two versions: the game picks the right one for the device.

| | Computer version | Mobile version (phones and tablets) |
| --- | --- | --- |
| Controls | Keyboard and mouse, or a gamepad | Left thumb walks (a gentle push sneaks), right thumb looks, buttons for the rest. A gamepad works too |
| Layout | Keys and slots in the corners | Large buttons, menus and planning table made for fingers |
| Picture | Crisp | Lighter, and it adapts to the speed of the phone |

**Settings → Version** switches by hand, for that device only. Adding `?mobile` or `?computer` to the address does the same for one visit. Players on phones and computers can join the same party.

On a phone, hold it sideways. For the whole screen on an iPhone: **Share → Add to Home Screen** in Safari, then start it from there. The home-screen game keeps its own save, so sign in to bring a career along, with e-mail and password if the Google window does not open there.

* `docs/` is the finished website. Everything else is the source code.
* Without any set-up the whole game works offline and saves in the browser.
* With a free Firebase project it also has logins, careers saved online, daily and weekly world rankings and parties.

## 1. Put the game online with GitHub Pages (about 3 minutes)

1. The repository has to be public: **Settings → General → Danger Zone → Change repository visibility → Change to public**.
2. **Settings → Pages → Build and deployment**: source **Deploy from a branch**, branch **main**, folder **/docs**, **Save**.
3. Wait one or two minutes and reload that page. The address appears at the top. It has the form `https://YOUR-GITHUB-NAME.github.io/REPOSITORY-NAME/`.

## 2. Switch on logins, rankings and multiplayer with Firebase (about 10 minutes, free)

Use the **Spark** plan. It costs nothing and asks for no credit card.

1. Open <https://console.firebase.google.com>, sign in with a Google account and choose **Create a project**. Any name will do. Google Analytics is not needed.
2. **Authentication → Get started → Sign-in method**. Switch on **Email/Password**, **Google** (it asks for a support e-mail) and **Anonymous**.
3. **Authentication → Settings → Authorized domains → Add domain**: the address of your site without `https://` and without anything after the first slash, for example `your-github-name.github.io`.
4. **Realtime Database → Create Database**. Choose the location closest to your players and start in **locked mode**.
5. In the database open the **Rules** tab, delete what is there, paste the whole content of [`database.rules.json`](database.rules.json) and press **Publish**.
6. **Project settings (the gear) → General → Your apps → Web (`</>`)**. Give it a nickname, leave Hosting off, **Register app**. You now see a block called `firebaseConfig`. It must contain a line with `databaseURL`. If it does not, do step 4 first and reload the page.
7. On GitHub open `docs/firebase-config.js`, press the pencil, and copy the five values from Firebase between the quotation marks. **Commit changes**.
8. Wait two minutes, reload the game (Ctrl+F5) and choose **Play with friends**.

These values are not passwords. Every website that uses Firebase shows them. The rules from step 5 are what protects the data: players can only read and change their own career, and only write their own score.

## 3. Play together

**Play with friends → sign in → Open a party.** Press **T** in the streets for the code, the invitation link and the games. Friends open the link, or choose **Play with friends** and type the four letters.

| Game | Players | |
| --- | --- | --- |
| Rooftop race | 1 to 8 | Through every ring over the roofs |
| Steal the crown | 2 to 8 | Every second on your head is a point |
| Hide in the crowd | 2 to 8 | One inspector, everybody else looks like anybody |
| Loot rush | 1 to 8 | Pockets, and treasure from the sky |
| Hot parcel | 2 to 8 | Give it away before it goes off |
| 1, 2, 3, soleil! | 1 to 8 | Freeze when the giant inspector turns round |
| Cabaret duel | 1 to 8 | Follow the steps |

## Keep it stable

* The free plan allows 100 players online at the same time, 1 GB of stored data and 10 GB of traffic a month. That is roughly 100 hours of parties with four players, or 25 hours with eight. **Usage** in the database shows how much is used. When a limit is reached online play stops until the next month; nothing is charged.
* If the host leaves, the next player takes over. Whoever loses the connection comes back by themselves.
* Scores are counted on the players' own computers. The rules refuse impossible scores and other people's names, but they cannot stop every cheat. A score can be deleted by hand in the database under `boards`.
* When something does not work, the game says why in the **Play with friends** window: a missing domain (step 3), a login that is switched off (step 2), or rules that were not published (step 5).

## For developers

```bash
npm install
npm run dev
```

```bash
npx tsc --noEmit && npx vite build
```

`tools/` holds the scripts that draw, compose and test. `tools/build.sh` builds the site into `docs/` and keeps the online settings.

## Credits

Characters' skeleton and base animations: KayKit by Kay Lousberg (CC0). Code library: three.js, three-mesh-bvh, Firebase. Typefaces: Bangers, Barlow, Caveat, Old Standard (SIL Open Font License). Every building, texture, icon and sound effect is generated by the code in this repository.
