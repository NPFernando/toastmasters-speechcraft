# Speaking Club Companion

[Free community use · Source available · No resale or ads for covered releases](LICENSE)

Speaking Club Companion is an independent app from Fernando Family Labs. Prepare a speaking club meeting, time speeches and share feedback. The app is free, with no advertising, subscriptions or in-app purchases.

[Privacy and participant safety](privacy.html) · [Practise before a meeting](docs/DRY-RUN.md)

### Choose a meeting

- **Join** with a code or QR invitation. On Android or the laptop Wi-Fi launcher, **Find nearby meetings** lets you request access on a shared private network. Compare the approval numbers before accepting.
- **Host** in a new workspace by choosing a meeting type and format. In person, Online and Hybrid describe attendance. The host still chooses an online code or local Wi-Fi separately. For hybrid meetings, the coordinator controls online sharing.
- **Continue** an existing meeting and open **Coordinator → Setup → Meeting type, format & group** to change its description. The optional logo starts empty. Club meetings and workshops hide the course week. Switching back restores its display.
- **Practise** with sample data. To keep a real meeting on this device, choose **Work offline** instead.

Auto, Light and Dark keep the same controls. Use the appearance selector at the top of the join screen or **More → Display** during a meeting. The controls wrap and stack on narrow screens.

### Existing meetings

Updates retain the existing storage keys, meeting IDs and app package. Keep the same browser profile and site address, or update Android in place with the same package and signing key. Opening a local copy uses separate storage. Before changing devices, download a meeting record from **More**. Importing replaces the current meeting, so check which workspace is open first.

### Roles

| Role | What it does |
|---|---|
| 🗂 **Coordinator** | PIN-protected set-up: member list (remembered for every meeting), meeting details, role players and agenda; names fill in on every device; prints the agenda sheet |
| 🔔 **President** | Their agenda times; opening checklist (call to order, anthem, welcome, club mission, introduce the meeting host); announcements; guest list with "welcomed" ticks; closing checklist with the award winners |
| 🛎 **Sergeant at Arms** | Before / as people arrive / after checklists (room, lectern, timing lights, badges, greeting, seating, packing up); adds guests to the shared guest list |
| 🎩 **Meeting host** | Run-sheet with Now / Next, tap to move on, shows if the meeting is on time or behind; everyone sees a "Now:" line |
| 🌟 **Educational Presenter / Keynote** | Topic, objectives, introduction, materials and target duration; labelled presentation queue for the Timer |
| 🧭 **General Evaluator** | Live Timer / Filler counter / Grammarian results for the call for reports, evaluation status, meeting notes, opens and closes voting |
| ⏱ **Timer** | Plan speakers, live counter with green / amber / red signal flashes, Impromptu, Prepared Speech, Round Robin, Evaluations and Role reports (Timer and Filler counter 1 min, Grammarian 2 min), manual time entry, time totals |
| 🎤 **Impromptu host** | Prepare topics, random pick, full-screen topic display, record who took each topic, remaining vs used topics |
| 🔢 **Filler counter** | Tap counts of filler words (Um, Ah, Er, So, Like…) per speaker, editable word list |
| 📝 **Grammarian** | Word of the Day, uses per speaker, great phrases and slips |
| 🔁 **Round Robin Master** | One question, the same for everyone (Edit question if needed; shown full screen). Adds people to the Timer's queue one at a time: tap a name, or **🎲 Pick next at random** (each person once). Tap a ⏳ queued name again to take them off the queue (with Undo); typed-in guest names have ✕ to remove them from the list. "Only people here" limits the list to people checked in or connected. Follows the Timer live: ⏳ queued, 🎙 speaking, ✓ done with their time. The person speaking hears a bell on their own phone at 20 s (🔔 Sound on/off on their card); the Timer can also ring it on their device. |
| 🎙 **Speaker** | Prepared speakers add their speech title, objectives and time limits (used by the Timer), see their result and assigned evaluator, and open their private feedback |
| 🗣 **Speech Evaluator** / 💬 **Impromptu evaluator** | "Your speakers" first (assigned by the Coordinator or "Assign to me"), with speech titles and objectives; Commend · Recommend · Commend + ratings saved as a draft with optional encrypted sync until **Submit** |
| 🙋 **Participant** | Check in, vote, send notes without a sender name, open a printable personal feedback card |

One **Meeting report** combines every role and can be saved as a PDF.

### Real meetings change on the day

- **One person, several roles:** tap **＋ Role** to hold more than one role on a device and switch with one tap. If the agenda lists you in several roles, the page offers to add them. Small panels keep your other jobs at hand: Filler counter buttons and the Grammarian's Word of the Day +1 for whoever is speaking, and the Timer's live bar.
- **Learners, club members and guests** can take any role. A coordinator can change the participant type in the member list. Existing names starting with “TM ” still default to Club member. Progress focuses on learners unless you choose everyone. The **Club members can win awards** setting controls their eligibility.
- **One person across all your roles:** with several roles on one device (e.g. Filler counter + Impromptu evaluator), choosing a person in any role selects the same person in your other roles: the Filler counter and Grammarian switch to them and the evaluator tab opens their evaluation. When the Timer starts someone, every linked role follows. A **🔗 Following …** bar shows who is selected (✕ to stop). Two devices of the same person never create duplicate rows.
- **Impromptu evaluators with several speakers:** when the Impromptu host calls a speaker, they're shared out to the Impromptu evaluator with the fewest so far; the TTM can change it from the Used list, and evaluators can **Assign to me**. Each evaluator sees **⭐ Your impromptu speakers** with progress ("3 speakers · ✓ 1 submitted · ✏️ 1 writing · 1 to do"). The General Evaluator's table, the finish check and the printed agenda show who evaluates whom.
- **⏸ Pause / ▶ Resume** (Timer): stop the clock for a microphone or Zoom problem. The pause doesn't count toward the speaker's time, every screen shows "⏸ Paused", and the report notes it, e.g. "(paused 0:35)".
- **🎓 Practice meeting** (⋯ More, or "Try a practice meeting first" on the start screen): a sample meeting with ten example members, role players, speeches, topics and a Word of the Day, so new Learners can try every role. It's kept separately on the device (Coordinator PIN 1234) and never touches the real meeting; **Start over** or **Leave practice** at any time.
  - **Practising together:** one person opens the practice meeting and taps **Host meeting**; others scan its QR (or open the invite link) and tap a sample name — their sample roles are pre-ticked. If someone types a practice code into the normal app, their phone switches to practice mode by itself, so sample data never mixes with the real meeting; a practice phone that types a real code is told to tap **Leave practice** first.
- **📲 Install as an app** (⋯ More on Android / Chrome / Edge; on iPhone: Share → Add to Home Screen): home-screen icon, opens full screen, and loads even with weak or no signal. Connecting devices still needs internet.
- **📈 Course progress** (Coordinator): add each week's saved meeting record to see, for every member, the meetings attended, roles taken per week, prepared speeches with time and result, Impromptu, awards and the roles they haven't tried yet. **Print progress** for the graduation file. Kept on the Coordinator's device only.
- **📚 My feedback history** (Speaker / Member feedback card): every meeting where you spoke or got feedback is kept on your device — times, filler count, Word of the Day, phrases, awards, and your evaluations and notes. Evaluations stay encrypted in the history and are readable only after unlocking with your feedback PIN.
- **📘 Role guides** (⋯ More, or 📘 Full guide on a role's tips): one printable page per role — what it does before, during and after the meeting, and which buttons to use.
- **🔌 Connection check** (⋯ More): whether this device reaches the connection relays and the other devices (with round-trip time), and supports encryption, keeping the screen awake, vibration and saving. **Copy results** to include in a problem report.
- **💬 Report a problem or idea** (⋯ More): see [Issues and ideas](#issues-and-ideas).
- **⏭ "You're up next":** when the meeting host moves on, whoever's part is next gets a banner and a buzz ("⏭ You're up next: Prepared Speech Session (about 40 min)"), and again when it's their turn ("🎤 You're on now").
- **👋 Guest self check-in:** a QR on the projector's welcome screen (and **📱 Guest check-in QR** on the President's and Sergeant at Arms's guest lists). Guests scan it, type their name and how they heard about the group, and tap **Check in**: they join as a Participant, appear on the guest list and attendance, and can vote. No account or password is needed. A guest assigned a prepared speech enters **Speaker**; a guest assigned the keynote enters **Educational Presenter / Keynote**.
- **⏱ Agenda timing** (Coordinator): **▲▼** (or drag the ▲▼ handle on a laptop) moves an item and keeps how long it runs; each item shows its length in **min**, and changing it moves everything after it; **Start at** and **−5 / +5 min** move the whole agenda; **＋** inserts a 5-minute item below and **✕** removes one, with the items after it moving to suit. The header shows the start, end and total length.
- **🕰 Running late on the day** (meeting host): **+5 min / −5 min** moves the rest of the agenda, or **⟳ Next starts now** re-times it from the current time. The Now/Next cards, the run-sheet (with the printed time struck through) and the on-time status use the new times on every device; the printed agenda keeps the planned times. **Printed times** undoes it.
- **Nothing moves by itself:** the Now item only changes when someone taps Next. If an item runs long, the run-sheet says how far over it is and offers **Move the rest N min later**. The **President** and an unlocked **organiser** get the same **🎛 Live agenda controls** on the 📡 Now tab (Back, Next, ±5 min, Next starts now) as a back-up to the meeting host, and everyone sees who made the last change.
- **⏱ How the agenda ran:** once the meeting host has started the run-sheet, the organiser's End of meeting area (and the meeting host's screen after **Finish**) shows each item's planned and actual length, over/under, the biggest overruns, skipped items, and start/finish against the plan. **📋 Copy summary** gives it as text for planning next week.
- **↩ Undo for everyone:** removing something shows **Undo** for a few seconds: a timed speaker, topic, Filler counter/Grammarian row, guest, filler word, Grammarian note or progress entry. Organisers can undo any set-up change (moving, inserting or removing agenda items, shifting times, role players, members, loading a template).
- **📋 Agenda templates** (Coordinator, above the agenda): load the built-in standard speaking course meeting or your own saved agendas (e.g. Orientation, Graduation), and **💾 Save as template**. Templates are shared between organisers and kept across meetings.
- **📅 Your part at the next meeting:** speakers, evaluators and role players see a card with the date, time and venue and what they're doing (speech title, time limits, evaluator, agenda times); it's also on the start screen's Welcome back card. **📅 Add to calendar** downloads a calendar entry with reminders a day and an hour before.
- **Signals readable without colour:** every signal also has its own shape (● Green, ▲ Amber, ■ Red) on the Timer, the live bar, the speaker's card and the projector, and the Timer's time boxes change border (solid, dashed, double), so colour-blind role players and anyone far from the screen can tell them apart.
- **Accessibility:** every screen passes an automated WCAG 2.1 AA check (axe-core) in light and dark mode: labelled form fields, contrast, a visible keyboard focus ring, and reduced motion when the device asks for it.
- Use **More → Display** to choose the light or dark theme, follow the device setting or increase text size.
- **Sections:** **My role · Now · Agenda** (plus Report and More). On phones this is a bottom tab bar.
  - **📡 Now** — the meeting at a glance: Now / Next from the meeting host's run-sheet, progress through the agenda, timing so far, who's online, role players (● online), Word of the Day and voting.
  - **📋 Agenda** — the full agenda for everyone with the current item highlighted, done and skipped items marked, and **📄 Print / PDF**.
- **📺 Projector view** (Now, or ⋯ More): full screen for the room screen or a Zoom share. Shows the speaker's clock in green / amber / red while timing, the Table Topic, the award winners once revealed, otherwise Now / Next; Word of the Day along the bottom.
- **🎯 Focus** (Timer, Filler counter, Grammarian, meeting host, Impromptu host): hides everything except what the role needs right now — big Start buttons, a big filler-word grid with Undo, a big +1 Word of the Day, a big Now / Next with Next ▶, or the current topic with Call speaker.
- **💡 Tips:** three quick steps the first time each role is opened; 💡 Tips in the role bar shows them again.
- **Header:** 🏠 Home, connection status, **⋯ More** (Save meeting record, Import meeting record, New meeting, About & clean up) and Meeting report. **ℹ️ About** explains the app and has **Reset device** (deletes everything this browser saved and leaves the meeting) for after a practice run.
- **🆕 New meeting** clears this week's speakers, times, topics, counts and votes. It asks whether to **carry this week over as a draft**: role players and speaker/evaluator pairs stay for editing, and the date (to the Next meeting date, or a week later), week and meeting number move on.
- **🩺 Ready for the meeting?** (Coordinator → ⚙️ Set-up): meeting date, members, unfilled roles, speakers without an evaluator, agenda items with no activity or 0 min, hosting and relays, connected devices on an older copy of the app ("close and reopen"), and test mode, each with a **Fix** link to the right tab.
- **📋 Copy reminders for the group chat:** one tap copies the date, time and venue plus each role player's part (role and agenda time, speech title and time, evaluator) and any roles still needed, ready to paste.
- **🧪 Dry run:** **Start a dry run** shows a test banner on every device, keeps no feedback history and marks members added during the test. **✓ Finish dry run & clean up** clears the meeting data on every device, removes test members and today's test attendance, and keeps the date, role players and agenda for the real meeting.
- **🗄 Automatic copies** (Coordinator → 🏁 After): the organiser's device keeps the last 5 meeting records by itself (every 10 minutes during a meeting, on Finish meeting, before New meeting, and when the app closes), each with Download and Restore.
- **Coordinator sub-tabs:** **⚙️ Set-up** (meeting details, role players, who's coming) · **📋 Agenda** (templates and timing) · **👥 People** (members, co-organisers, attendance, feedback PINs) · **🏁 After** (finish, meeting record, how the agenda ran, 10-week progress, issues and ideas).
- **❓ How to use** (⋯ More): short tips for every part of the app, in a pop-up so they don't take space on the screen.
- **Updates:** when a newer version is published, open apps show **🆕 A new version is ready · Update now** within a few minutes (never reloads by itself).
- **Shorter role screens:** "Coming to this meeting?" folds away once answered or once the meeting starts, and the next-meeting card hides while the meeting is running.
- **Start screen (2 steps):** ① **Join the meeting**: scan the host's QR or type the code, host a new meeting, try the 🎓 practice meeting, or continue offline. Opening an invite link joins automatically. Returning devices get **👋 Welcome back** with one-tap **Continue** or **↻ Rejoin** the last meeting. ② **Who are you?**: tap your name from the member list (or type it); the roles the agenda gives you are starred and pre-ticked, and you can tick several roles at once. The **Start** button stays in view. The start screen also has **💬 Report a problem or idea**, **Open on GitHub** and **Known issues & ideas**.
- **Speaker sees their own time:** when the Timer starts someone, that person's device (Speaker, or Member called for Impromptu or an evaluation) shows a big live clock that turns green, amber and red with the signals, their status ("Keep going", "✓ You've qualified", "Start wrapping up", "Finish now") and the time to the next signal. **⛶ Full screen** fills the phone, e.g. on the lectern.
- **Timer phone:** the screen stays on while a speaker is timed and the phone vibrates at green, amber and red (no sound).
- **End of meeting:** the Coordinator taps **🏁 Finish meeting**. Every role player gets a prompt with a quick check of their role (e.g. a timer still running, evaluations not submitted, Word of the Day missing, votes not revealed) and taps **Yes, done**. The Coordinator sees each role live as waiting, in progress or complete, with any notes. Then **⤓ Save meeting record** downloads the final member list, role players, agenda, times, reports and votes (feedback stays encrypted). If a browser loses its data, **⤒ Import meeting record** brings it all back on every connected device; unlock with the same Coordinator PIN or recovery code.
- **Who's coming:** members reply In person / Online / Can't make it, with a note such as "leaving at 8 pm". The Coordinator sees clashes ("can't make it — reassign") and reassigns role players and evaluators.
- **Running order:** the meeting host can move an item to the end (e.g. a late keynote) or skip it; everyone's "Now" line follows. Under **Upcoming prepared speakers**, **Move up** advances a waiting speaker by one slot and **Speak next** puts them first among waiting prepared speakers. The Timer sees the updated queue and evaluator assignments stay with their speakers.
- **Hand-over:** role data is shared, so whoever takes over a role carries on. **📋 Copy report text** gives a text summary to paste anywhere for the Timer, Filler counter, Grammarian and General Evaluator.

### Voting

The General Evaluator opens voting. Each participant ID gets one ballot per award. Use the same ID on each device. The host can reveal the results on participants’ screens. Ballot data travels with the meeting and may identify a voter by inference. Use a separate voting system for confidential elections.

### Private feedback

Private feedback uses a personal feedback PIN. The app encrypts the text for delivery to the intended recipient. Names, times, delivery status and other labels may remain visible. Unlocking draft sync can distribute encrypted copies of supported drafts. Keep the PIN private and avoid sensitive details on a shared device.

### Issues and ideas

Use **More → Report abuse privately** for harm, harassment or safety concerns. Review the report and choose whether to send it using your email app. Check your sent mail or contact support if delivery is uncertain. **Block feedback** applies locally. Hosts can remove devices, although another host may need to repeat the action.

Use the separate problem and idea form for ordinary product feedback. Meeting members may receive it when you reconnect. Opening a GitHub issue sends the reviewed text in the URL. Posted issues are public. Never put names, access codes or private meeting records there.

### Co-organisers (more than one Coordinator)

The Coordinator can invite teammates to help, for example one person sets up next session's roles and another handles sudden changes on the day. In the Coordinator area, **👥 Co-organisers → type a name → + Invite** shows a QR code, an invite link and an 8-character invite code (shown once). The co-organiser scans the QR (or joins the meeting as 🗂 Coordinator and types the code) and the set-up unlocks on their device without the PIN. Co-organisers can edit the agenda, role players and members, but can't change the PIN or invite others. The Coordinator sees who is editing now and can **Remove access** at any time. Only a hash of each invite code is shared with the meeting.

Edits sync field by field: each agenda detail, role player, agenda item and member has its own change time, so two organisers editing different things at the same moment both keep their changes. If both change the same field, the later change wins.

### Coordinator PIN

The Coordinator area is locked with a 4–8 digit PIN. When it is first set, a one-time **recovery code** is shown: keep it with the coordinator handover notes. To hand over, share the PIN or unlock and use **Change PIN**. This is a lock against casual changes; because everything runs in the browser without a server, it isn't strong security.

> **Before the first real meeting:** run the [15-minute dry run](docs/DRY-RUN.md) with real phones. **To change the app:** see [CONTRIBUTING.md](CONTRIBUTING.md); every push runs the automated tests.

## Use it

Open **https://npfernando.github.io/toastmasters-speechcraft/** on any phone or laptop (or download `index.html` and open it offline in Chrome, Edge or Safari). No install or login.

## Getting started at a meeting

1. **Practise.** Select **Practise with sample data** or **Work offline** to explore the roles without sharing.
2. **Host or join.** Use a trusted meeting code or start a meeting. Review the sharing rules first. Keep the code private. Choose **Stay offline** to decline.
3. **Pick your role.** Choose a display name, select your roles and continue. Shared entries can reach other people as you type, or later when you reconnect.

Before adding another person, ask their permission. A private projector setting affects only what is displayed.

### QR codes

- **Others join:** after starting a meeting, a QR code appears. Others scan it with their phone camera; the page opens with the meeting code filled in and they pick their role.
- **Your role on your phone:** tap **📱 Open on phone** next to your role. Scan the QR code with your phone and it opens the same role in the same meeting, with all the data, without any setup. Keep the first device open until the phone shows ✓ Connected.

## How the live sync works

Once connected, devices sync live: when the Impromptu host calls a speaker, they appear in the Timer's list; the Filler counter and Grammarian see who is speaking now.

- Online participants use public [Nostr](https://nostr.com/) services through [Trystero](https://github.com/dmotz/trystero) to connect. Other people and service providers may see connection details including network addresses. Processing may occur outside your country.
- A room code lets others join and edit. Share it privately. Explain what will be shared before inviting remote participants to an existing local meeting.
- Connected devices exchange meeting data using WebRTC for online sessions. Local sessions use the host and the shared local network. Connectivity and host changes can affect who receives updates.
- A device can retain a copy and share changes when it reconnects. Keep the host available until everyone has checked their work. Before sharing a report, check for personal details, written observations and votes.

## Data and backups

Meetings and saved copies are held on participant devices. In **Privacy & backups**, review local copies and export a protected backup before clearing storage. Deleting a local record cannot recall copies on other devices, email services or exported files.

## Credits

- QR codes: [QR Code Generator](https://github.com/kazuhikoarase/qrcode-generator) 1.4.4 by Kazuhiko Arase, MIT License, embedded in the page. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- Connection library: [Trystero](https://github.com/dmotz/trystero) 0.26.0 (Nostr strategy, includes @noble/secp256k1), MIT License, embedded in the page.
- QR scanning uses [jsQR](https://github.com/cozmo/jsQR), Apache 2.0. The decoder licence is embedded in the app. See the [bundled library notes](src/vendor/README.md).

## Meeting workflow update (3.10.0)

Educational Presenter, agenda-linked GE observations, persistent follow-up actions, participant-ID voting across devices, per-field GE sync, explicit accepted handovers, and a downloadable offline role pack are described in [Meeting workflows](docs/MEETING-WORKFLOWS.md).

### Use your roles on another device

Join the same meeting and use the same participant name, or use **Open on another
device** to carry the name and open role across. Roles you select are shared for
that meeting, and connected devices can view and edit meeting data. General
Evaluator observation and follow-up drafts sync within the room. Unpublished
Word of the Day and evaluation drafts sync encrypted after you set up your
feedback PIN. Unlock with the same PIN on your other devices to read and edit
them. Reveal publishes the Word of the Day to the room. Submit sends the
evaluation encrypted to its speaker.

Supported role input drafts include Round Robin questions, Impromptu
preparation, Timer speaker names, counter and Grammarian inputs, roster and guest
inputs, and private audience notes. Report section choices, theme, text size and
the Round Robin attendance filter sync between unlocked devices during the
meeting. Pending private notes can resume delivery on an unlocked device if
the recipient sets a feedback PIN during that meeting.

## Community use and branding

Copyright © 2026 Naveen Fernando (Fernando Family Labs). From Phase 35 (build 64), new original work is [source-available under the Community Use Licence 1.0](LICENSE). Free personal, club, educational and internal business use is welcome. No resale, advertising, paid features, data monetisation, white-labelling or unauthorised redistribution of covered work. Share official links. GitHub forks remain available under GitHub’s terms.

[Build 63](https://github.com/NPFernando/toastmasters-speechcraft/tree/dec7fb7) and earlier MIT grants are preserved in [the legacy licence](licences/MIT-through-build-63.txt). The new restrictions do not override earlier rights. Third-party code keeps its own terms.

[Branding](BRANDING.md) · [Trademarks](TRADEMARKS.md) · [Library notices](THIRD-PARTY-NOTICES.md) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Contributions](CONTRIBUTING.md)
