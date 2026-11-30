# Living Room for LG webOS
An unofficial, remote-first TV launcher app. Free TV, Hubbl and streaming app shortcuts come first; an illustrated local watchlist and catalogue sit below. Australian internet TV is grouped under Free TV. There are no sponsored tiles in Living Room.

## Preview
Run `python3 -m http.server 8765 --directory app` at the repository root and open `http://localhost:8765`. Use arrows, Enter and Escape. Native TV actions require an LG TV. The public catalogue starts with three open films and no viewing history. To change the example catalogue, edit `app/catalog.js`.

## Package for LG
1. Install the [official LG CLI](https://webostv.developer.lge.com/develop/tools/cli-installation). Set up your TV using LG's [Developer Mode guide](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app).
2. Add the official library as described in [app/vendor](app/vendor/README.md).
3. From this repository, run:
   ```sh
   mkdir -p out
   ares-package --no-minify -o out app
   ares-install --device YOUR_TV out/io.github.livingroom.webos_0.7.7_all.ipk
   ares-launch --device YOUR_TV io.github.livingroom.webos
   ```
4. If you use Hubbl, select its HDMI input once using the Hubbl tile. The app stores that port and your light/dark and watchlist choices locally.

## What to expect
- Developed on a 2018 LG B8 running webOS 4.x. Other models and firmware are not certified.
- Free TV links through [Hubbl's internet TV guide and broadcaster apps](https://help.hubbl.com.au/hc/en-au/articles/33163077754781-Setting-up-free-to-air-apps-and-channels): ABC iview, SBS On Demand, 7plus, 9Now and 10 Play. The 9Now tile offers the LG Content Store for one-time native-app setup instead of switching HDMI. The other broadcaster tiles show instructions, not a direct app launch. Choose the separate Switch to HDMI button to leave Living Room; saving an input does not switch it. Switching HDMI may resume whatever Hubbl was last showing. To choose a broadcaster, press Home on the Hubbl remote and use Apps & Inputs. There is no broadcaster account sign-in or history integration in this app.
- **Where to watch** opens a chooser inside the app. The starter catalogue links to the publisher and Australian listings; it is not a live availability feed. **Apps → My subscriptions** stores your selections on the TV, never signs in to a provider, and never treats subscriptions as proof a particular title is playable.
- Select the appropriate HDMI input to reach Hubbl. HDMI-CEC may wake the box from standby; switching inputs does not guarantee wake. No private device data is required or shipped.
- Native shortcuts open installed apps. A successful launch does not verify playback; title availability, playback, ads and subscriptions are controlled by each provider.
- This is a normal Developer Mode app, not a replacement for LG Home. There is no boot override. Developer Mode must remain active to keep a sideloaded copy.
- No streaming history sync. No credential storage, tracking or purchase flows. External links open in your browser/TV service.
- Projectivy, Glass Launcher and TheBoringTV informed navigation and layout. No source or binaries from those projects are bundled.
- The MIT licence covers this project's original source and illustrations, not third-party services, logos, film titles or content.

## Checks
Run `node --check app/dock.js` and `node --test test/release.test.cjs`. Check focus, Back, the HDMI picker and each installed app on your TV before relying on them.

On LG remotes with Quick Access, hold 0 and assign Living Room to a spare number if it appears in the list. Holding that number is a shortcut, not automatic launch.
