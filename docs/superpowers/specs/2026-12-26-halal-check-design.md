# Halal Check: design

Approved in chat on 26 December 2026.

**Changed the same day, after the first try on a phone.** The app should need no
setup and should also work where Google and `vercel.app` cannot be reached. So
photos are now read by an AI on the phone itself (PaddleOCR), with no code and no
account. The two AI codes became optional and only help with ingredients the
list does not know. Where the text below says otherwise, this note wins.

## What it is for

A phone app for one person standing in a shop, holding a product they can't
read, who wants an answer they can trust: halal, doubtful or haram, and why.

## Goals

- Scan a barcode, or photograph an ingredient list in any language.
- Translate the ingredients and give a result for each one, with a reason.
- Use different free AIs for different jobs.
- Cost nothing to run.
- Install on iPhone and Android from a link.
- Look good: dark, animated scanner, full-screen colour result, scan history.

## What would make it a failure

- Showing green for something haram. When in doubt, it must say Doubtful.
- Guessing from a blurry or cut-off photo.
- Turning almost everything yellow, so the answer stops being useful.
- Any AI code (API key) ending up in this repo, which is public.

## Not included

- App Store or Play Store listing (Apple charges $99 a year).
- Sharing the AI codes with other people.
- Acting as a halal certificate. It only knows what the label says.

## Approaches considered

1. **Codes on the phone, no server (chosen).** The app is a static site. The
   two AI codes are pasted in once and stay on the phone. The owner gets the
   whole daily limit, and there is nothing to abuse. A friend would need their
   own codes.
2. **Codes on a small server.** Anyone with the link could use it, but everyone
   shares 50 checks a day, and Google does not allow its free plan in apps
   offered to people in the EEA, Switzerland or the UK.
3. **A native app.** Not free on iPhone.

## Who does what

| Job | Done by | Free limit |
|---|---|---|
| Barcode to product | Open Food Facts | no code needed |
| Read a label photo | PaddleOCR on the phone (Gemini if there is a Google code) | unlimited |
| Opinions on unknown ingredients | Gemini and GLM-5.3, only with codes | set by Google; 50 a day |
| Final say | Fixed ingredient list in the app | unlimited |

DeepSeek was asked for as an option. It has no free plan of its own, so GLM-5.3
takes that role.

## How a result is decided

1. Every ingredient is looked up in the fixed list first. The list is built from
   Singapore's official additive list (MUIS, 2016) plus clear haram items such
   as pork and alcoholic drinks. If the list knows it, the list decides.
2. An ingredient that is not on the list is judged by Gemini and by GLM, without
   seeing each other's answer. If they disagree, or only one could answer, it is
   Doubtful.
3. The product gets the worst result of its ingredients.

| Result | When |
|---|---|
| Halal | Every ingredient is known to be fine, or there is a halal logo and nothing haram is listed |
| Doubtful | An ingredient could be either, meat has no halal logo, scholars differ (for example E120), or the AIs disagree |
| Haram | It contains something like pork or wine |

- **Normal and Strict.** The official list marks about a third of additives as
  doubtful, even citric acid. Normal shows small doubts like that as a note.
  Strict turns them yellow.
- **Halal logo.** The AI may think it sees one, but only the person holding the
  pack can confirm it.
- **Blurry photo.** The app asks for another one.
- **Barcode data** is typed in by volunteers and can be wrong, so a barcode
  result always says so and offers the photo check.

## Left to the builder

File layout, libraries, exact wording, the app name (working title "Halal
Check") and the visual details.
