# Dry run before the first real meeting (15 minutes)

Do this once with **real phones on the real network** (the venue Wi-Fi if possible, and mobile data) a few days before the meeting. Everything so far was tested on simulated devices; this checks your actual phones and network.

**You need:** 4 people (or 4 devices), the app link **https://npfernando.github.io/toastmasters-speechcraft/**, and a laptop for the Coordinator.

| Who | Device | Role(s) to pick |
|---|---|---|
| A | Laptop | 🗂 Coordinator |
| B | Phone | ⏱ Timer |
| C | Phone | 🔢 Ah-Counter **+** 💬 Table Topics Evaluator (tick both) |
| D | Phone | 🎙 Speaker (and later 🎤 Table Topics Master) |

Tick each box as you go. If something fails, use **⋯ More → 💬 Report a problem or idea** on that device, and paste the **Connection check** results into it.

---

## 1. Open and install (3 min)

- [ ] Everyone opens the link. The start screen shows **① Join the meeting**.
- [ ] On each phone: **⋯ More → 📲 Install as an app** (Android/Chrome), or Safari **Share → Add to Home Screen** (iPhone). Open it from the home-screen icon.

## 2. Connect (3 min)

- [ ] **A** taps **Host meeting & get code**. A code and QR appear.
- [ ] **B, C, D** scan the QR with the phone camera (or type the code). Each phone moves on to **② Who are you?** by itself.
- [ ] Each person picks their role(s) and taps **Start**.
- [ ] On **A**, the connection button shows **4 online**, with everyone's name.
- [ ] On **every** device: **⋯ More → 🔌 Connection check** shows **✅ Ready**.
  - ❌ *Connection relays 0 reachable* → the network blocks them; try mobile data and tell the organisers which network.
  - ⚠️ *Round trip* over 1500 ms → updates will lag on that network.

## 3. Set up as the Coordinator (3 min)

- [ ] **A** goes to the Coordinator screen, sets a PIN (note the recovery code), taps **🩺 Ready for the meeting? → 🧪 Start a dry run** (every device shows a test banner), adds the 4 names as members on **👥 People**, and on **⚙️ Set-up** sets **B** as Timer, **C** as Ah-Counter and Table Topics Evaluator, **D** as a prepared speaker.
- [ ] On **C**: Home → **Change name or role** → tapping their name pre-ticks both roles.
- [ ] **A** taps **📄 Print agenda**: one page, correct names.

## 4. Run a mini meeting (4 min)

- [ ] **D** (Speaker) enters a speech title and sets a **feedback PIN**.
- [ ] **B** (Timer) starts **D**. **D**'s phone shows the big clock. **C**'s phone shows **🔗 Speaking now: D** on both roles.
- [ ] **B** taps **⏸ Pause** for 5 seconds, then **▶ Resume**. Everyone sees *Paused*.
- [ ] **C** taps a few filler words on the Ah-Counter tab.
- [ ] Let it reach **green** (set the Prepared Speech green to 0:20 on **B** for the test). **B**'s phone **vibrates** (Android); **D**'s screen turns green.
- [ ] Lock **B**'s phone for 20 seconds and unlock: the timer is still running and correct.
- [ ] **B** stops the timer.
- [ ] **D** adds 🎤 Table Topics Master (**＋ Role**), adds two topics and calls **A** as the speaker. On **C**, **A** appears under **⭐ Your Table Topics speakers** (C is the only Table Topics Evaluator, so every speaker is shared to C).
- [ ] **C** writes a short evaluation for **A** and taps **Submit**. **A** sets a feedback PIN (Participant role) and reads it.

## 5. Finish and keep the record (2 min)

- [ ] **A** opens **🏁 After** and taps **🏁 Finish meeting**. Each phone gets the finish prompt; everyone taps **Yes, done**. **A** sees every role as ✓ Complete.
- [ ] **A** taps **⤓ Save meeting record** and keeps the file.
- [ ] **D** opens **My feedback card**, unlocks with their PIN, and sees their time and Ah-Counter count. **A** (with ＋ Role → 🙋 Participant) unlocks theirs and reads C's Table Topics evaluation; nobody else can.
- [ ] **A**: ⚙️ Set-up → **✓ Finish dry run & clean up**. Every device drops the test data; role players and the agenda stay for the real meeting. (Phones used only for testing: **About → Reset device**.)
- [ ] **A**: check **🩺 Ready for the meeting?** shows the remaining items, and use **📋 Copy reminders** to post the role list in the group chat.

---

## Brief everyone on the day

- **Keep the app open** on the Timer's phone during the meeting. iPhones pause web pages in the background; the screen stays awake while a speaker is being timed.
- **Each device keeps its own copy.** The Coordinator saves the meeting record every week (🏁 End of meeting).
- **PINs are a lock against accidental changes, not strong security.** Speaker feedback *is* properly encrypted.
- If a phone drops off, reopen the app: it reconnects to the same meeting and catches up.
- New Speechcrafters: **🎓 Practice meeting** and **📘 Role guides** (⋯ More) before their first role.

## Two-device release check

Use a test meeting with a laptop and phone. Open its invite on a browser that
has an older meeting saved. Confirm that the role chooser opens after the shared
meeting loads and that both devices show the same meeting code.

1. Check the coordinator’s readiness list. Assign a replacement to an absent
   role player and confirm that the role and evaluator assignments update.
2. Reorder a prepared speaker and check the same queue on the Timer’s device.
   Double-tap Start, Call speaker, Random topic and Next. Check for duplicate
   rows or skipped agenda items.
3. Unlock a private draft on both devices. Edit separate fields and check that
   both edits arrive. Join from a different participant and check that the
   unpublished content is absent there.
4. Disconnect the phone from the network. Make a meeting change on the laptop.
   Reconnect the phone and confirm that it shows Synced and receives the change.

## Hybrid host recovery in the 3.22 preview

Use a practice meeting with three Wi-Fi devices and one remote guest. Keep
the coordinator PIN private. Only the coordinator should type it, and only
on a trusted device.

1. Start online sharing and have the guest join. Confirm that the local
   host shows a backup is ready before starting the speech.
2. Disconnect the host from Wi-Fi. Continue timing on the remaining
   devices. Edit a speech title locally and a different title on the
   disconnected guest. The original host pauses sharing when it detects
   isolation or steps down.
3. Open the connection panel on the new host. Wi-Fi continues without
   online approval. To reconnect guests, choose **Review online sharing**
   and have the coordinator approve the new invitation. Cancel to stay local.
   The replacement host needs internet access to reach remote guests.
4. Send the new online code privately. Returning guests can leave the old
   connection and join with the new code on the same device and profile.
   Keep the existing meeting data. Check both titles and one timer record
   after the original host reconnects.

## Live copy checks in the 3.23 preview

Use three devices on the same preview version. Start a practice meeting on
local Wi-Fi and join as coordinator, Timer and speaker. On the coordinator
device, open the connection button and look for **3 of 3 saved and matching**.
The check covers shared meeting data. Private drafts stay on their owners’ devices.

1. Start the timer, disconnect the speaker and edit the speech title there.
   Stop the timer on the Timer device. The coordinator should see the speaker
   marked **Disconnected**.
2. Return the speaker to the same Wi-Fi. Leave all three apps open. If copies
   differ, **Catching up** appears while the app requests the host’s copy
   and merges the changes. Check for one timing record and the edited title.
3. If **Save failed** appears, keep that app open, export a backup and check
   storage. **Waiting for confirmation** can also mean an older app version.
   Matching copies can still contain conflicting edits for coordinator review.

## Automatic save recovery in the 3.24 preview

Use an isolated practice session. Do not fill a personal device's storage to
test this. The automated three-device test simulates a failed write.

- When a save fails, keep the affected app open. Changes live in memory
  until saved. Export an emergency meeting backup before closing or reloading.
  Private device settings are excluded.
- After storage becomes available the app retries automatically, starting
  after three seconds and backing off to thirty seconds. **Retry saving**
  requests an immediate attempt. A live connection can send edits to peers
  even while this device still shows **Save failed**.
- Check that the warning clears and all copies match. If the saved copy
  changed elsewhere during the failure, the retry leaves it untouched.
  Keep the tab open, export the unsaved version and compare the copies.
