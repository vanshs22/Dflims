# Better humans: Humanoit (optional)

https://github.com/azakhary/humanoit: browser three.js character editor (body, face, strand hair, clothing). Exports a rigged GLB or an "Animation rig" GLB.

- Code is MIT. The realistic character data is **not**: it includes Epic MetaHuman data under Unreal Engine terms. The user must read and accept those terms and run `npm run setup:local` themselves. Never pass `--accept-terms` for them; never commit the files or exports.
- Export keeps standard glTF materials only. Live skin scattering and strand lighting do not come across.
- **Not wired in yet.** `hero.js` expects MPFB bone names (`upperarm01.R`, `finger3-1R`, ...). A Humanoit GLB needs a bone-name map and a check of pose, IK grip, expressions and x-ray fit before use. Do that only when the user supplies an export.
- Default stays the built-in MPFB man and scanned head.
