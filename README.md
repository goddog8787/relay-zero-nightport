# FIRST LIGHT · Greyhaven Pier

[Play the landing](https://goddog8787.github.io/relay-zero-nightport/)

A short first-person chapter set during the Normandy landings. Greyhaven Pier, its garrison and the company’s assault are fictional. The player lands with a flotilla, takes the seawall, operates the harbour gate and holds the pierhead until the Allied flag goes up.

On a computer, use WASD to move, the mouse or arrow keys to turn, E to work the winch and Space to brace. Left click or F returns fire during the last push. On a phone, rotate to landscape, move with the joystick and swipe to look. The Use and Fire buttons also support dragging to turn the camera. A red arc indicates the direction a hit came from. Ground already secured remains yours after regrouping.

The chapter uses Three.js WebGL 2, instanced infantry with distance-based detail, and Rapier for boat buoyancy, cargo, player collision and the pier ramp and gate. Browsers without WebGL 2 use the Canvas renderer. Settings include graphics quality, language, gyroscope, sensitivity, joystick range and reduced camera shake.

The distributed files are ready to serve over HTTP. To play a downloaded copy on a computer with Python, extract the ZIP, open a terminal in the extracted folder and run `python -m http.server 8000`. Visit `http://localhost:8000`.

See `vendor/LICENSE` for Three.js, `vendor/rapier/LICENSE` for Rapier and `TRIPO.md` for the coastal scene and character assets.
