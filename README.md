<p align="center"><img src="docs/icon.png" width="120" alt=""></p>
<h1 align="center">Fisherman</h1>
<p align="center">A light Windows window for the WhatsApp Web page, made for people who send videos all day.<br><a href="README.ar.md">اقرأها بالعربي</a></p>

![The fisherman sits with his rod in the water, waiting](docs/fisherman.gif)

## Before you start

Fisherman is an independent program. It is not connected to WhatsApp or Meta. It opens the real `web.whatsapp.com` page and adds its own look and tools, using some of the page's own functions.

WhatsApp's terms do not allow unofficial apps, and it may restrict or ban an account that uses one ([its page about this](https://faq.whatsapp.com/1217634902127718)). The choice is yours.

## What we checked

You can check all of this yourself in the code.

- **It is the real page.** You sign in on `web.whatsapp.com` itself. Fisherman does not copy WhatsApp's connection or build its own.
- **It is not a modified WhatsApp app.** Programs like GB WhatsApp replace the app on your phone. Fisherman does not touch your phone. It is a window on your PC, linked the same way as WhatsApp Web, and you can unlink it from your phone at any time.
- **The encryption is WhatsApp's own.** WhatsApp's page locks and unlocks your messages, as it does in a browser. Fisherman does not change that.
- **It does not hide.** It does not change the browser's identity or pretend to be something else.
- **No automatic messages.** No bot, no bulk sending, no timed messages. Everything that is sent starts with something you did: a press, a paste or a drop.
- **No server of ours.** Our code contacts WhatsApp only: its page, and its picture server for profile pictures.
- **No MCP and no AI.** There is no MCP server, no API and no open network port. No AI tool or outside service is connected to it, so none can read your chats or send messages through it.
- **Nothing is loaded from outside.** Everything we add to the page comes from the program's own folder, which you can open and read (unless you add an extra of your own).
- **The look is only on your screen.** Colours, fonts and shapes are drawn on your PC. The people you talk to do not see them, and your messages reach them as normal WhatsApp messages.
- **Reactions use WhatsApp's own buttons**, and *Sign out* opens WhatsApp's own question. You press the last button.
- **Our errors stay on your PC.** We forced 54 errors in a test copy. All of them were caught and written to a local log, and none reached the page.
- **The code is open, and the idea is not new.** Anyone can read every line. Other open programs also show WhatsApp Web in their own window, such as [ZapZap](https://github.com/rafatosta/zapzap) for Linux, since 2022, with over a million installs. Each one works in its own way, and WhatsApp does not approve any of them that we know of.

## What it does

| | |
|---|---|
| **Sections** | Work, friends and family each in their own place. Drag anyone from one to another. |
| **Exports** | Choose your videos folder, or link Premiere Pro and After Effects. A video shows up once it is really finished, ready to send in its original quality. |
| **Client edits** | Mark the client's messages and put each one on the right video. A voice message is kept inside the edit and plays there. |
| **Bubbles** | Whoever writes while you work shows as a circle at the edge of the screen. |
| **Downloads** | Your newest downloads, one press from any chat, from as many folders as you like. |
| **Save as** | Choose the folder and the name before a file is saved. |
| **Yours** | Colours, fonts, sounds, notes, quick replies, a PIN lock. Full Arabic and full English. |

![Client edits](docs/edits.png)
![Newest exports](docs/exports.png)

*All pictures use made-up chats.*

## How light is it?

Seen on the same PC, with a real account:

| | Processor |
|---|---|
| WhatsApp's own Windows app | **31.5% to 34.5%** |
| Fisherman | **0.1% to 0.5%** |

![Task Manager: WhatsApp 34.5% processor and 1,341.5 MB, WhatsApp Light 0.5% and 128.8 MB](docs/task-manager.png)

One moment in Task Manager. *WhatsApp Light* is the author's own copy of this program, from before it was named Fisherman.

Memory goes up and down: 128.8 MB in this picture, and 535 MB when we measured all of its processes together. Most of it is the WhatsApp page itself.

These numbers are from one PC. Yours can be different, and Task Manager will show you.

## Install

1. Download `Fisherman.zip` from **Releases** and unpack it in a folder you will keep.
2. Open `Fisherman.exe`. Choose your language and follow the steps.
3. Scan the code with your phone: WhatsApp, Linked devices, Link a device.

It is made for Windows 10 (1809 or newer) and Windows 11, 64-bit. So far it has been tested on Windows 11 only. On Windows 10 the window is solid instead of see-through, because the glass needs Windows 11 (22H2 or newer). Windows 11 has everything it needs. If WebView2 is missing, the program tells you and opens Microsoft's page.

**Windows will warn you the first time.** The program has no paid signature, so SmartScreen says "Windows protected your PC". If you trust it: *More info*, then *Run anyway*. If you do not, read the code and build it yourself; it takes one step.

## Build it yourself

Nothing to install: it uses the C# compiler that comes with Windows.

```bat
app\build.cmd
```

## Your data

- There is no server of ours, no account, no ads and no statistics. The program talks to WhatsApp's own servers through WhatsApp's own page.
- It has no bot, no bulk sending and no AI connected to your chats.
- What you add (sections, notes, edits, settings) and the login stay in `%LOCALAPPDATA%\Fisherman`. They are not encrypted, so anyone who can use your Windows user can read them. The PIN hides the window; it does not encrypt anything.
- Sections, notes and edits belong to the account that made them. To change the account: *Settings*, then *Sign out* at the bottom. Another account starts empty, and yours comes back as you left it.

## The link with Premiere Pro and After Effects

Off until you press **Link**. It then:

- puts a small add-on with no window in Adobe's add-ons folder for your Windows user,
- allows Adobe programs to run add-ons that have no paid signature (`PlayerDebugMode`). This applies to every unsigned add-on, not only this one,
- reads two things: the name of the open project and the folder it exports to. It writes them to a file on your PC. It changes nothing in your projects.

**Remove the link** in the settings takes the add-on out and puts that setting back as it was.

## Remove it

1. Settings: remove the Adobe link, and turn off *Start with Windows* and *"Send to" in Explorer* if you turned them on.
2. On your phone: WhatsApp, Linked devices, and log this PC out.
3. Quit from the icon near the clock, then delete the program's folder and `%LOCALAPPDATA%\Fisherman`.

## Good to know

- WhatsApp changes its page often. When it does, something here may stop working until it is fixed.
- The Premiere and After Effects link needs CEP add-ons, which current versions support.

## Licence and thanks

[MIT](LICENSE). The look and several tools started from **Glasschat** (MIT); its licence is in `app/licenses`. Pages are shown by Microsoft WebView2; its licence is there too. The fisherman and all the sounds were made for this program.

WhatsApp is a trademark of its owner, and so are Premiere Pro and After Effects. They are named here only to say what the program works with.
