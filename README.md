# Home Dashboard

Turn a spare monitor into a dashboard you can read from across the room.

![The dashboard, with made-up data](screenshot.png)

It shows:

- A big clock and the date
- Today and tomorrow from Google Calendar
- What's due soon
- The weather
- Emails that need your attention, picked out by Claude (optional)
- A new founder quote every day

It goes black while you sleep. Everything runs on your own Mac, and there's no account to make with us.

**Works on:** Mac. **Windows:** coming soon.

## What you need

- A Mac that can stay on, and a monitor
- [Google Chrome](https://www.google.com/chrome/)
- [Node.js](https://nodejs.org) 22 or newer (download the LTS version and open the installer)

## Install on a Mac

1. On this page, click the green **Code** button, then **Download ZIP**.
2. If your Downloads folder has a `.zip` file and no `home-dashboard-main` folder, double-click the `.zip`.
3. Open the **Terminal** app. Paste this and press Return. It moves the folder to a place where macOS lets it run in the background.

   ```bash
   mv ~/Downloads/home-dashboard-main ~/HomeDashboard
   ```

4. Paste this and press Return. It asks a few questions, like your city and when you sleep.

   ```bash
   bash ~/HomeDashboard/mac/setup.sh
   ```

The dashboard opens full screen, and opens again each time you log in. Press **Command-Q** to close it.

The clock, weather and quotes work right away. Connect your calendar next.

## Connect Google Calendar

1. On a computer, open [Google Calendar settings](https://calendar.google.com/calendar/r/settings).
2. On the left, click your calendar's name.
3. Scroll to **Secret address in iCal format** and copy it.
4. Paste this into Terminal and press Return:

   ```bash
   cd ~/HomeDashboard && npm run connect
   ```

It saves the link you copied without showing it. Your events appear in about a minute.

To add two more calendars, copy each one's secret address, then run `npm run connect family` or `npm run connect homework`. Everything on the homework calendar goes to **Due soon**.

**Tip:** put the word "due" or "deadline" in an event's title or description, and it shows up under **Due soon**.

## Connect email (optional)

Claude reads your recent email twice a day and shows only what matters. It also turns event descriptions into short notes, like "Bring racket".

You need a Claude API key, which costs money to use. In our test, one check of 16 emails cost about 2 cents, so two checks a day came to a little over $1 a month. Yours depends on how much email you get. You must be 18 or older to have a Claude API account.

### 1. Add your Claude key

1. Make a key at [platform.claude.com](https://platform.claude.com) and copy it.
2. Run:

   ```bash
   cd ~/HomeDashboard && npm run connect
   ```

### 2. Add Gmail

The dashboard can only read your email. It can't send, change or delete anything.

1. Open Google's [Personal mode page](https://console.cloud.google.com/auth/overview/personal) and follow the steps. It makes a new project that only your Google account can use. If it asks for an app type, choose **Desktop app**.
2. Copy the **client ID**, then run `npm run connect`.
3. Copy the **client secret**, then run `npm run connect` again.
4. Open the [Gmail API page](https://console.cloud.google.com/apis/library/gmail.googleapis.com). Check that your new project is picked at the top, then click **Enable**.
5. On the same Mac, open <http://localhost:4180/connect-gmail> in your browser and sign in.

School and work accounts may block this.

## Privacy

- Your keys and calendar link stay in a file called `.env` on your Mac. **Never upload or share that file.**
- The dashboard page only opens on the Mac it runs on.
- If you connect Claude, it sends recent emails and the details of today's and tomorrow's events to Anthropic's API. Emails that look like login codes or password resets are skipped, but the check isn't perfect.
- Your map location goes to [Open-Meteo](https://open-meteo.com) for the weather. Fonts load from Google Fonts.
- Anyone in the room can read the screen.

## Change things

| To do this | Paste this into Terminal |
|---|---|
| Answer the setup questions again | `bash ~/HomeDashboard/mac/setup.sh change` |
| Turn it off for good | `bash ~/HomeDashboard/mac/remove.sh` |
| Turn it back on | `bash ~/HomeDashboard/mac/setup.sh` |

For more control, edit `config.json`, then run `setup.sh` again. You can change when it switches to the dark evening look (`nightFrom`) and when it checks email (`emailChecks`). You can also add public Google calendars:

```json
"publicCalendars": [{ "name": "Band", "id": "the-calendar-id@group.calendar.google.com" }]
```

To see it with made-up data, open <http://localhost:4180/?demo>.

## If something's wrong

- **It didn't start:** open the `logs` folder inside `HomeDashboard`.
- **It didn't open after a restart:** log in to the Mac first. It starts at login.
- **It says Gmail needs to be reconnected:** open <http://localhost:4180/connect-gmail> again.
- **You use a MacBook with the lid closed:** keep it plugged in to power, with the monitor connected.

## Windows

Coming soon.

## Credits

- Quotes are from [Wikiquote](https://en.wikiquote.org), shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each quote's source is in `quotes.json`.
- Weather data is from [Open-Meteo](https://open-meteo.com), shared under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## License

The code is under the [MIT License](LICENSE), so you can use, change and share it. The quotes in `quotes.json` keep their own license, listed under Credits.
