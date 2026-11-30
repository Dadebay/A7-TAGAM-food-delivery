# A7-tagam order acceptance preview

The customer taps the order button at home. The receipt folds into a paper plane and travels to A7-tagam. A panda catches the plane, opens the order and walks to the head chef. During a single continuous shot, the chef grips the top corner before the panda lets go of the lower corner. The chef reads the list and turns to the two cooks. One stirs a pot and the other places a garnish on the dish.

## Artwork and screen capture

Three.js animates four solid, articulated characters in the kitchen. The panda and cooks have sculpted, textured heads, jointed limbs and individual gestures. The arms aim at contact points on the flexible receipt, pot handle, spoon and plate. The handover and cooking take place in the same kitchen with a clear aisle alongside the worktop. Light, shadows and occlusion are rendered on the moving characters and props.

The chef's character design draws on cover frames from the creator's [original reference](https://www.tiktok.com/@alow_time/video/7594159677018066198), [fish preparation](https://www.tiktok.com/@alow_time/video/7704734135461448993), [marinade](https://www.tiktok.com/@alow_time/video/7711372670880779552) and [worktop](https://www.tiktok.com/@alow_time/video/7709431961659378966) clips.

`assets/android-cart.png` is the original 1080×2340 Android capture. The composition clips it to the handset aperture at its native proportions. Its Menemen, Towuk lüle and delivery fee match the animated receipt, including the 95 TMT total. The capture was taken before checkout.

## Sound

The original stereo score uses plucked strings, bass and mallets. During the plane's flight, only the score plays. A tap, folds and a handoff rustle are timed to contact. Padded steps, a low sizzle and utensil taps accompany the kitchen action. The MP4 includes the stereo mix as AAC. The live browser preview has a sound toggle and follows the audio clock during playback.

## Local render

Use Node, npm, FFmpeg and Chrome on macOS. Set `CHROME_PATH` to select another Chrome binary. Run these commands in this directory.

```sh
npm ci
npm run render -- --preview
npm run render
```

The preview checks the authentic handset capture dimensions, the paper grips, simultaneous hand contact and framing, clearance from the worktop throughout the kitchen sequence, and repeatable seeking. It compares stereo PCM samples during free flight with the score alone. The full export writes the 18.4-second 1920×1200, 30 fps H.264 film, a poster and the uncompressed stereo mix to `output/v7/`. Capture runs on loopback and closes the local server and browser when complete.
